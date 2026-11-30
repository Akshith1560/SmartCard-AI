from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import get_current_admin_user
from app.db.base import get_db
from app.models.audit import AuditLog
from app.models.banks import Bank
from app.models.merchants import Merchant
from app.models.offers import DiscountType, Offer, OfferType, VerificationRecord, VerificationStatus
from app.models.recommendations import PurchaseQuery
from app.models.users import User
from app.schemas.schemas import (
    AdminOfferVerifyRequest,
    AdminStatsResponse,
    AuditLogResponse,
    BankCreateRequest,
    BankResponse,
    MerchantCreateRequest,
    MerchantResponse,
    OfferCreateRequest,
    OfferResponse,
)
from app.services.offers.ingestion import OfferFreshnessService

router = APIRouter(prefix="/admin", tags=["Admin Dashboard"])


@router.get("/analytics", response_model=AdminStatsResponse)
async def get_admin_stats(
    admin_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    day_start = now.replace(hour=0, minute=0, second=0, microsecond=0)

    total_users = (await db.execute(select(func.count(User.id)))).scalar() or 0
    total_offers = (await db.execute(select(func.count(Offer.id)))).scalar() or 0
    verified_offers = (
        await db.execute(
            select(func.count(Offer.id)).where(Offer.verification_status == VerificationStatus.VERIFIED)
        )
    ).scalar() or 0
    unverified_offers = (
        await db.execute(
            select(func.count(Offer.id)).where(Offer.verification_status == VerificationStatus.UNVERIFIED)
        )
    ).scalar() or 0
    expired_offers = (
        await db.execute(
            select(func.count(Offer.id)).where(
                (Offer.verification_status == VerificationStatus.EXPIRED) | (Offer.valid_until < now)
            )
        )
    ).scalar() or 0
    stale_list = await OfferFreshnessService(db).get_stale_offers()
    total_queries_all_time = (await db.execute(select(func.count(PurchaseQuery.id)))).scalar() or 0
    total_queries_today = (
        await db.execute(select(func.count(PurchaseQuery.id)).where(PurchaseQuery.query_at >= day_start))
    ).scalar() or 0

    return AdminStatsResponse(
        total_users=total_users,
        total_offers=total_offers,
        verified_offers=verified_offers,
        unverified_offers=unverified_offers,
        expired_offers=expired_offers,
        stale_offers=len(stale_list),
        total_queries_today=total_queries_today,
        total_queries_all_time=total_queries_all_time,
    )


@router.get("/offers", response_model=list[OfferResponse])
async def admin_list_offers(
    admin_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(Offer)
        .options(selectinload(Offer.bank), selectinload(Offer.merchant).selectinload(Merchant.category))
        .order_by(Offer.created_at.desc())
    )
    return [OfferResponse.model_validate(o) for o in res.scalars().all()]


@router.post("/offers", response_model=OfferResponse, status_code=status.HTTP_201_CREATED)
async def admin_create_offer(
    payload: OfferCreateRequest,
    request: Request,
    admin_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    offer = Offer(
        title=payload.title,
        description=payload.description,
        bank_id=payload.bank_id,
        merchant_id=payload.merchant_id,
        payment_method_types=payload.payment_method_types,
        eligible_card_product_ids=payload.eligible_card_product_ids,
        offer_type=OfferType(payload.offer_type.upper()),
        discount_type=DiscountType(payload.discount_type.upper()),
        discount_value=payload.discount_value,
        max_discount_amount=payload.max_discount_amount,
        min_transaction_amount=payload.min_transaction_amount,
        applicable_categories=payload.applicable_categories,
        exclusions=payload.exclusions,
        valid_from=payload.valid_from,
        valid_until=payload.valid_until,
        coupon_code=payload.coupon_code,
        redemption_limit_per_user=payload.redemption_limit_per_user,
        terms_and_conditions=payload.terms_and_conditions,
        source_url=payload.source_url,
        is_conditional=payload.is_conditional,
        verification_status=VerificationStatus.VERIFIED,
        verified_at=datetime.now(timezone.utc),
        verified_by_admin_id=admin_user.id,
        is_active=True,
    )
    db.add(offer)
    await db.flush()
    db.add(
        AuditLog(
            admin_id=admin_user.id,
            action="admin.offer.created",
            resource_type="offer",
            resource_id=str(offer.id),
            ip_address=request.client.host if request.client else None,
            details={"title": offer.title},
        )
    )
    res = await db.execute(
        select(Offer).options(selectinload(Offer.bank), selectinload(Offer.merchant).selectinload(Merchant.category)).where(Offer.id == offer.id)
    )
    return OfferResponse.model_validate(res.scalar_one())


@router.put("/offers/{offer_id}", response_model=OfferResponse)
async def admin_update_offer(
    offer_id: UUID,
    payload: OfferCreateRequest,
    admin_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(Offer).where(Offer.id == offer_id))
    offer = res.scalar_one_or_none()
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found.")

    offer.title = payload.title
    offer.description = payload.description
    offer.bank_id = payload.bank_id
    offer.merchant_id = payload.merchant_id
    offer.payment_method_types = payload.payment_method_types
    offer.offer_type = OfferType(payload.offer_type.upper())
    offer.discount_type = DiscountType(payload.discount_type.upper())
    offer.discount_value = payload.discount_value
    offer.max_discount_amount = payload.max_discount_amount
    offer.min_transaction_amount = payload.min_transaction_amount
    offer.valid_from = payload.valid_from
    offer.valid_until = payload.valid_until
    offer.terms_and_conditions = payload.terms_and_conditions
    offer.source_url = payload.source_url
    offer.exclusions = payload.exclusions

    db.add(
        AuditLog(
            admin_id=admin_user.id,
            action="admin.offer.updated",
            resource_type="offer",
            resource_id=str(offer.id),
        )
    )
    await db.flush()
    res = await db.execute(
        select(Offer).options(selectinload(Offer.bank), selectinload(Offer.merchant).selectinload(Merchant.category)).where(Offer.id == offer.id)
    )
    return OfferResponse.model_validate(res.scalar_one())


@router.delete("/offers/{offer_id}", status_code=status.HTTP_204_NO_CONTENT)
async def admin_delete_offer(
    offer_id: UUID,
    admin_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(Offer).where(Offer.id == offer_id))
    offer = res.scalar_one_or_none()
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found.")
    offer.is_active = False
    db.add(
        AuditLog(
            admin_id=admin_user.id,
            action="admin.offer.deactivated",
            resource_type="offer",
            resource_id=str(offer.id),
        )
    )
    return None


@router.post("/offers/{offer_id}/verify", response_model=OfferResponse)
async def admin_verify_offer(
    offer_id: UUID,
    payload: AdminOfferVerifyRequest,
    admin_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(Offer).options(selectinload(Offer.bank), selectinload(Offer.merchant).selectinload(Merchant.category)).where(Offer.id == offer_id)
    )
    offer = res.scalar_one_or_none()
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found.")

    new_status = VerificationStatus(payload.verification_status.upper())
    offer.verification_status = new_status
    offer.verified_at = datetime.now(timezone.utc)
    offer.verified_by_admin_id = admin_user.id
    offer.is_active = new_status in (VerificationStatus.VERIFIED, VerificationStatus.UNVERIFIED)

    db.add(
        VerificationRecord(
            offer_id=offer.id,
            admin_user_id=admin_user.id,
            status=new_status,
            source_checked_url=offer.source_url,
            notes=payload.notes,
        )
    )
    db.add(
        AuditLog(
            admin_id=admin_user.id,
            action="admin.offer.verified",
            resource_type="offer",
            resource_id=str(offer.id),
            details={"status": new_status.value},
        )
    )
    await db.flush()
    return OfferResponse.model_validate(offer)


@router.post("/offers/expire-sweep")
async def admin_expire_sweep(
    admin_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    count = await OfferFreshnessService(db).mark_expired_offers()
    db.add(
        AuditLog(
            admin_id=admin_user.id,
            action="admin.offers.expire_sweep",
            resource_type="offer",
            details={"expired_count": count},
        )
    )
    return {"expired_marked": count}


@router.post("/banks", response_model=BankResponse, status_code=status.HTTP_201_CREATED)
async def admin_create_bank(
    payload: BankCreateRequest,
    admin_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    bank = Bank(**payload.model_dump())
    db.add(bank)
    await db.flush()
    return BankResponse.model_validate(bank)


@router.post("/merchants", response_model=MerchantResponse, status_code=status.HTTP_201_CREATED)
async def admin_create_merchant(
    payload: MerchantCreateRequest,
    admin_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    merchant = Merchant(**payload.model_dump())
    db.add(merchant)
    await db.flush()
    res = await db.execute(
        select(Merchant).options(selectinload(Merchant.category)).where(Merchant.id == merchant.id)
    )
    return MerchantResponse.model_validate(res.scalar_one())


@router.get("/audit-logs", response_model=list[AuditLogResponse])
async def admin_audit_logs(
    admin_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(100))
    return [AuditLogResponse.model_validate(log) for log in res.scalars().all()]
