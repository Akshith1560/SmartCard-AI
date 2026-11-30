"""API endpoints for Features 86–91 (Shopping and Merchant Intelligence)."""
from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import get_optional_current_user
from app.db.base import get_db
from app.models.banks import CardProduct
from app.models.ecosystem import ShoppingPassport
from app.models.payment_methods import PaymentMethod
from app.models.users import User
from app.services.intelligence.shopping_intel import ShoppingIntelligenceService

router = APIRouter(prefix="/intelligence/shopping", tags=["Shopping Intelligence (86–91)"])


class CheckoutSimRequest(BaseModel):
    merchant_name: str = Field(min_length=1, max_length=255)
    cart_subtotal: Decimal = Field(gt=Decimal("0"))
    category: Optional[str] = None
    has_merchant_membership: bool = False
    coupon_code: Optional[str] = None


class ReceiptReconcileRequest(BaseModel):
    merchant_name: str = Field(min_length=1, max_length=255)
    payment_method_label: str = Field(min_length=1, max_length=255)
    purchase_amount: Decimal = Field(gt=Decimal("0"))
    actual_discount_or_cashback: Decimal = Field(ge=Decimal("0"), default=Decimal("0"))
    raw_receipt_text: Optional[str] = None


class RefundImpactRequest(BaseModel):
    original_amount: Decimal = Field(gt=Decimal("0"))
    refund_amount: Decimal = Field(gt=Decimal("0"))
    original_discount_received: Decimal = Field(ge=Decimal("0"), default=Decimal("0"))
    original_cashback_earned: Decimal = Field(ge=Decimal("0"), default=Decimal("0"))
    original_points_earned: int = Field(ge=0, default=0)
    point_value_inr: Decimal = Field(ge=Decimal("0"), default=Decimal("0.25"))
    min_offer_threshold: Optional[Decimal] = Field(default=None, gt=Decimal("0"))
    non_refundable_fee: Decimal = Field(ge=Decimal("0"), default=Decimal("0"))


async def _load_methods(db: AsyncSession, user: Optional[User]) -> list[PaymentMethod]:
    if not user:
        return []
    res = await db.execute(
        select(PaymentMethod)
        .options(selectinload(PaymentMethod.bank), selectinload(PaymentMethod.card_product).selectinload(CardProduct.bank))
        .where(PaymentMethod.user_id == user.id, PaymentMethod.is_active == True)  # noqa: E712
    )
    return list(res.scalars().all())


@router.post("/checkout-simulate")
async def simulate_checkout(
    payload: CheckoutSimRequest,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db),
):
    methods = await _load_methods(db, current_user)
    return await ShoppingIntelligenceService(db).simulate_checkout(
        merchant_name=payload.merchant_name,
        cart_subtotal=payload.cart_subtotal,
        category=payload.category,
        user_methods=methods,
        has_merchant_membership=payload.has_merchant_membership,
        coupon_code=payload.coupon_code,
    )


@router.post("/receipt-reconcile")
async def reconcile_receipt(
    payload: ReceiptReconcileRequest,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db),
):
    methods = await _load_methods(db, current_user)
    return await ShoppingIntelligenceService(db).reconcile_receipt(
        user_id=current_user.id if current_user else None,
        merchant_name=payload.merchant_name,
        payment_method_label=payload.payment_method_label,
        purchase_amount=payload.purchase_amount,
        actual_discount_or_cashback=payload.actual_discount_or_cashback,
        raw_receipt_text=payload.raw_receipt_text,
        user_methods=methods,
    )


@router.post("/refund-impact")
async def refund_impact(payload: RefundImpactRequest, db: AsyncSession = Depends(get_db)):
    return ShoppingIntelligenceService(db).calculate_refund_impact(**payload.model_dump())


@router.get("/loyalty-overlaps")
async def loyalty_overlaps(
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db),
):
    memberships: list[str] = []
    if current_user:
        p_res = await db.execute(select(ShoppingPassport).where(ShoppingPassport.user_id == current_user.id))
        passport = p_res.scalar_one_or_none()
        if passport:
            memberships = list(passport.loyalty_memberships or [])
    return await ShoppingIntelligenceService(db).detect_loyalty_overlaps(memberships)
