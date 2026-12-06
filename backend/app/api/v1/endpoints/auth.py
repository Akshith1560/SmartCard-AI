from datetime import datetime, timezone
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.v1.endpoints import passkeys
from app.core.config import settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    get_current_user,
    get_password_hash,
    is_user_minor,
    verify_password,
)
from app.db.base import get_db
from app.models.analytics import SavingsRecord, UserTransaction
from app.models.audit import AuditLog
from app.models.nextgen import (
    CashExpenseRecord,
    HouseholdGroup,
    HouseholdMember,
    HouseholdPlannedPurchase,
    PaymentMandate,
    PaymentRecordVaultItem,
)
from app.models.notifications import Notification
from app.models.payment_methods import PaymentMethod
from app.models.recommendations import PurchaseQuery
from app.models.users import User, UserPreferences
from app.schemas.schemas import (
    RefreshTokenRequest,
    TokenResponse,
    UserLoginRequest,
    UserPreferencesSchema,
    UserRegisterRequest,
    UserResponse,
    UserUpdateRequest,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])
router.include_router(passkeys.router)


def _serialize_user(user: User) -> UserResponse:
    return UserResponse(
        id=user.id,
        email=user.email,
        phone=user.phone,
        full_name=user.full_name,
        date_of_birth=user.date_of_birth,
        is_active=user.is_active,
        is_verified=user.is_verified,
        is_admin=user.is_admin,
        is_minor=is_user_minor(user.date_of_birth),
        consent_data_processing=user.consent_data_processing,
        consent_marketing=user.consent_marketing,
        created_at=user.created_at,
        updated_at=user.updated_at,
        last_login_at=user.last_login_at,
        preferences=UserPreferencesSchema.model_validate(user.preferences) if user.preferences else None,
    )


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(
    payload: UserRegisterRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    existing = await db.execute(select(User).where(User.email == payload.email.lower()))
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    dob_dt = (
        datetime(payload.date_of_birth.year, payload.date_of_birth.month, payload.date_of_birth.day, tzinfo=timezone.utc)
        if payload.date_of_birth
        else None
    )

    user = User(
        email=payload.email.lower(),
        phone=payload.phone,
        hashed_password=get_password_hash(payload.password),
        full_name=payload.full_name.strip(),
        date_of_birth=dob_dt,
        consent_data_processing=payload.consent_data_processing,
        consent_marketing=payload.consent_marketing,
        is_verified=True,
    )
    db.add(user)
    await db.flush()

    prefs = UserPreferences(
        user_id=user.id,
        upi_only_mode=is_user_minor(dob_dt),
    )
    db.add(prefs)
    db.add(
        AuditLog(
            user_id=user.id,
            action="user.registered",
            resource_type="user",
            resource_id=str(user.id),
            ip_address=request.client.host if request.client else None,
        )
    )
    await db.flush()

    token_data = {"sub": str(user.id), "email": user.email}
    return TokenResponse(
        access_token=create_access_token(token_data),
        refresh_token=create_refresh_token(token_data),
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


@router.post("/login", response_model=TokenResponse)
async def login(
    payload: UserLoginRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(User).where(User.email == payload.email.lower()))
    user = res.scalar_one_or_none()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated.",
        )

    user.last_login_at = datetime.now(timezone.utc)
    db.add(
        AuditLog(
            user_id=user.id,
            action="user.login",
            resource_type="user",
            resource_id=str(user.id),
            ip_address=request.client.host if request.client else None,
        )
    )
    token_data = {"sub": str(user.id), "email": user.email}
    return TokenResponse(
        access_token=create_access_token(token_data),
        refresh_token=create_refresh_token(token_data),
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(payload: RefreshTokenRequest, db: AsyncSession = Depends(get_db)):
    try:
        decoded = decode_token(payload.refresh_token)
        if decoded.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid refresh token.")
        user_id = decoded.get("sub")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid refresh token.")
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token.")

    res = await db.execute(select(User).where(User.id == UUID(user_id)))
    user = res.scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="Account not found or inactive.")

    token_data = {"sub": str(user.id), "email": user.email}
    return TokenResponse(
        access_token=create_access_token(token_data),
        refresh_token=create_refresh_token(token_data),
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="user.logout",
            resource_type="user",
            resource_id=str(current_user.id),
        )
    )
    return None


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    res = await db.execute(
        select(User).options(selectinload(User.preferences)).where(User.id == current_user.id)
    )
    user = res.scalar_one()
    return _serialize_user(user)


@router.put("/me", response_model=UserResponse)
async def update_me(
    payload: UserUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(User).options(selectinload(User.preferences)).where(User.id == current_user.id)
    )
    user = res.scalar_one()

    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.phone is not None:
        user.phone = payload.phone
    if payload.date_of_birth is not None:
        user.date_of_birth = datetime(
            payload.date_of_birth.year, payload.date_of_birth.month, payload.date_of_birth.day, tzinfo=timezone.utc
        )
    if payload.consent_data_processing is not None:
        user.consent_data_processing = payload.consent_data_processing
    if payload.consent_marketing is not None:
        user.consent_marketing = payload.consent_marketing

    if payload.preferences is not None:
        if user.preferences is None:
            user.preferences = UserPreferences(user_id=user.id)
            db.add(user.preferences)
        user.preferences.theme = payload.preferences.theme
        user.preferences.employment_type = payload.preferences.employment_type
        user.preferences.preferred_categories = payload.preferences.preferred_categories
        user.preferences.notify_offer_expiry = payload.preferences.notify_offer_expiry
        user.preferences.notify_reward_expiry = payload.preferences.notify_reward_expiry
        user.preferences.notify_annual_fee = payload.preferences.notify_annual_fee
        user.preferences.notify_missed_savings = payload.preferences.notify_missed_savings
        user.preferences.upi_only_mode = payload.preferences.upi_only_mode
        user.preferences.student_mode = payload.preferences.student_mode
        user.preferences.preferred_language = payload.preferences.preferred_language
        user.preferences.voice_guide_enabled = payload.preferences.voice_guide_enabled
        user.preferences.high_contrast_mode = payload.preferences.high_contrast_mode
        user.preferences.recommendation_priority = payload.preferences.recommendation_priority
        user.preferences.dashboard_widgets = payload.preferences.dashboard_widgets

    await db.flush()
    return _serialize_user(user)


class AppearanceUpdate(BaseModel):
    theme: Literal["light", "dark", "system"]


@router.patch("/me/appearance", response_model=AppearanceUpdate)
async def update_appearance(
    payload: AppearanceUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.email == "demo@smartcard.ai":
        raise HTTPException(status_code=403, detail="Demo appearance is stored on this device.")
    # Serialize first-time creation with other appearance updates for this user.
    user = await db.scalar(select(User).where(User.id == current_user.id).with_for_update())
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="Account not found or inactive.")
    prefs = await db.scalar(select(UserPreferences).where(UserPreferences.user_id == user.id))
    if prefs is None:
        prefs = UserPreferences(user_id=user.id, upi_only_mode=is_user_minor(user.date_of_birth))
        db.add(prefs)
    prefs.theme = payload.theme
    await db.flush()
    return payload


@router.get("/me/export")
async def export_my_data(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """DPDP Act right-to-access / portability JSON export."""
    pms = (await db.execute(select(PaymentMethod).where(PaymentMethod.user_id == current_user.id))).scalars().all()
    txns = (await db.execute(select(UserTransaction).where(UserTransaction.user_id == current_user.id))).scalars().all()
    queries = (await db.execute(select(PurchaseQuery).where(PurchaseQuery.user_id == current_user.id))).scalars().all()
    vault_items = (await db.execute(select(PaymentRecordVaultItem).where(PaymentRecordVaultItem.user_id == current_user.id))).scalars().all()
    cash_items = (await db.execute(select(CashExpenseRecord).where(CashExpenseRecord.user_id == current_user.id))).scalars().all()
    mandates = (await db.execute(select(PaymentMandate).where(PaymentMandate.user_id == current_user.id))).scalars().all()

    db.add(
        AuditLog(
            user_id=current_user.id,
            action="user.data_export",
            resource_type="user",
            resource_id=str(current_user.id),
        )
    )
    return {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "user": {
            "id": str(current_user.id),
            "email": current_user.email,
            "full_name": current_user.full_name,
            "phone": current_user.phone,
            "consent_data_processing": current_user.consent_data_processing,
            "consent_marketing": current_user.consent_marketing,
        },
        "payment_methods": [
            {
                "id": str(pm.id),
                "type": pm.type.value,
                "nickname": pm.nickname,
                "last4": pm.last4,
                "network": pm.network.value if pm.network else None,
            }
            for pm in pms
        ],
        "transactions_count": len(txns),
        "recommendation_queries_count": len(queries),
        "vault_records_count": len(vault_items),
        "cash_expenses_count": len(cash_items),
        "mandates_count": len(mandates),
    }


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
async def delete_me(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """DPDP Act right-to-erasure account deletion."""
    uid = current_user.id
    owned_hhs = (await db.execute(select(HouseholdGroup).where(HouseholdGroup.owner_user_id == uid))).scalars().all()
    for hh in owned_hhs:
        await db.execute(delete(HouseholdPlannedPurchase).where(HouseholdPlannedPurchase.household_id == hh.id))
        await db.execute(delete(HouseholdMember).where(HouseholdMember.household_id == hh.id))
        await db.execute(delete(HouseholdGroup).where(HouseholdGroup.id == hh.id))
    await db.execute(delete(HouseholdMember).where(HouseholdMember.user_id == uid))
    await db.execute(delete(CashExpenseRecord).where(CashExpenseRecord.user_id == uid))
    await db.execute(delete(PaymentMandate).where(PaymentMandate.user_id == uid))
    await db.execute(delete(PaymentRecordVaultItem).where(PaymentRecordVaultItem.user_id == uid))
    await db.execute(delete(Notification).where(Notification.user_id == uid))
    await db.execute(delete(UserTransaction).where(UserTransaction.user_id == uid))
    await db.execute(delete(SavingsRecord).where(SavingsRecord.user_id == uid))
    await db.execute(delete(PaymentMethod).where(PaymentMethod.user_id == uid))
    await db.execute(delete(UserPreferences).where(UserPreferences.user_id == uid))

    current_user.is_active = False
    current_user.email = f"deleted_{uid}@erased.smartcard.invalid"
    current_user.phone = None
    current_user.full_name = "Deleted User"
    db.add(
        AuditLog(
            user_id=uid,
            action="user.deleted",
            resource_type="user",
            resource_id=str(uid),
        )
    )
    return None
