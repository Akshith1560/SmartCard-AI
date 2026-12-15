"""API endpoints for Features 71–75 (Next-Generation Payment Intelligence)."""
from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import get_optional_current_user, is_user_minor
from app.db.base import get_db
from app.models.banks import CardProduct
from app.models.payment_methods import PaymentMethod
from app.models.users import User
from app.services.intelligence.payment_intel import PaymentIntelligenceService

router = APIRouter(prefix="/intelligence/payment", tags=["Next-Gen Payment Intelligence (71–75)"])


class CheckoutIntelRequest(BaseModel):
    amount: Decimal = Field(gt=Decimal("0"))
    merchant_name: str = Field(min_length=1, max_length=255)
    category: Optional[str] = None
    coupon_code: Optional[str] = None


class AcceptanceRequest(BaseModel):
    merchant_name: str = Field(min_length=1, max_length=255)


class FailureRecoveryRequest(BaseModel):
    failure_reason: str = Field(min_length=2, max_length=80)
    failed_method_label: str = Field(min_length=1, max_length=120)
    merchant_name: str = Field(min_length=1, max_length=255)
    amount: Decimal = Field(gt=Decimal("0"))
    amount_debited: bool = False

    @field_validator("merchant_name", "failed_method_label", "failure_reason", mode="before")
    @classmethod
    def trim_recovery_text(cls, value):
        return value.strip() if isinstance(value, str) else value


class CurrencyTrapRequest(BaseModel):
    foreign_amount: Decimal = Field(gt=Decimal("0"))
    foreign_currency: str = Field(default="USD", min_length=3, max_length=5)
    card_fx_markup_pct: Decimal = Field(default=Decimal("3.5"), ge=Decimal("0"), le=Decimal("10"))
    merchant_offered_inr: Optional[Decimal] = Field(default=None, gt=Decimal("0"))


async def _load_methods(db: AsyncSession, user: Optional[User]) -> list[PaymentMethod]:
    if not user:
        return []
    res = await db.execute(
        select(PaymentMethod)
        .options(selectinload(PaymentMethod.bank), selectinload(PaymentMethod.card_product).selectinload(CardProduct.bank))
        .where(PaymentMethod.user_id == user.id, PaymentMethod.is_active == True)  # noqa: E712
    )
    return list(res.scalars().all())


@router.post("/checkout-analyze")
async def analyze_checkout(
    payload: CheckoutIntelRequest,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db),
):
    methods = await _load_methods(db, current_user)
    minor_mode = is_user_minor(current_user.date_of_birth) if current_user else False
    svc = PaymentIntelligenceService(db)
    return await svc.analyze_checkout_and_stacking(
        amount=payload.amount,
        merchant_name=payload.merchant_name,
        category=payload.category,
        user_methods=methods,
        coupon_code=payload.coupon_code,
        is_minor=minor_mode,
    )


@router.post("/acceptance-predict")
async def predict_acceptance(
    payload: AcceptanceRequest,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db),
):
    methods = await _load_methods(db, current_user)
    return await PaymentIntelligenceService(db).predict_acceptance(payload.merchant_name, methods)


@router.post("/failure-recovery")
async def recover_failure(
    payload: FailureRecoveryRequest,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db),
):
    methods = await _load_methods(db, current_user)
    return await PaymentIntelligenceService(db).diagnose_and_recover(
        failure_reason=payload.failure_reason,
        failed_method_label=payload.failed_method_label,
        merchant_name=payload.merchant_name,
        amount=payload.amount,
        user_methods=methods,
        amount_debited=payload.amount_debited,
        is_minor=is_user_minor(current_user.date_of_birth) if current_user else False,
    )


@router.post("/currency-trap")
async def detect_currency_trap(
    payload: CurrencyTrapRequest,
    db: AsyncSession = Depends(get_db),
):
    return PaymentIntelligenceService(db).detect_fx_and_dcc_traps(
        foreign_amount=payload.foreign_amount,
        foreign_currency=payload.foreign_currency,
        card_fx_markup_pct=payload.card_fx_markup_pct,
        merchant_offered_inr=payload.merchant_offered_inr,
    )
