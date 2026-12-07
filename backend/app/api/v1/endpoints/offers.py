import math
from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.security import get_current_user, get_optional_current_user
from app.db.base import get_db
from app.models.merchants import Merchant
from app.models.offers import DiscountType, Offer, OfferType, VerificationStatus
from app.models.payment_methods import PaymentMethod
from app.models.users import User
from app.schemas.schemas import OfferResponse, OfferSubmitRequest, PaginatedResponse

router = APIRouter(prefix="/offers", tags=["Offers"])


@router.get("", response_model=PaginatedResponse)
async def list_offers(
    bank_id: Optional[UUID] = Query(default=None),
    merchant_id: Optional[UUID] = Query(default=None),
    category: Optional[str] = Query(default=None),
    offer_type: Optional[str] = Query(default=None),
    payment_method_type: Optional[str] = Query(default=None),
    min_amount_lte: Optional[Decimal] = Query(default=None),
    verification_status: Optional[str] = Query(default=None),
    verified_only: bool = Query(default=False),
    search: Optional[str] = Query(default=None),
    personalised: bool = Query(default=False),
    sort_by: str = Query(default="newest"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    stmt = (
        select(Offer)
        .options(selectinload(Offer.bank), selectinload(Offer.merchant).selectinload(Merchant.category))
        .where(
            Offer.is_active == True,  # noqa: E712
            Offer.valid_until >= now,
            Offer.verification_status != VerificationStatus.EXPIRED,
        )
    )
    if settings.ENVIRONMENT == "production":
        stmt = stmt.where(~Offer.title.startswith("[Demo]"))
    if verified_only:
        stmt = stmt.where(Offer.verification_status == VerificationStatus.VERIFIED)
    elif verification_status and verification_status.upper() != "ALL":
        try:
            stmt = stmt.where(Offer.verification_status == VerificationStatus(verification_status.upper()))
        except ValueError:
            pass
    if bank_id:
        stmt = stmt.where(Offer.bank_id == bank_id)
    if merchant_id:
        stmt = stmt.where(Offer.merchant_id == merchant_id)
    if offer_type:
        try:
            stmt = stmt.where(Offer.offer_type == OfferType(offer_type.upper()))
        except ValueError:
            pass
    if min_amount_lte is not None:
        stmt = stmt.where(
            (Offer.min_transaction_amount.is_(None)) | (Offer.min_transaction_amount <= min_amount_lte)
        )

    res = await db.execute(stmt)
    items = list(res.scalars().all())

    if category:
        cat_upper = category.upper()
        items = [
            o for o in items
            if not o.applicable_categories
            or cat_upper in [str(c).upper() for c in o.applicable_categories]
        ]

    if payment_method_type:
        pmt_upper = payment_method_type.upper()
        items = [
            o for o in items
            if not o.payment_method_types or pmt_upper in o.payment_method_types
        ]

    if search:
        s = search.lower()
        items = [
            o for o in items
            if s in o.title.lower()
            or s in o.description.lower()
            or (o.merchant and s in o.merchant.name.lower())
            or (o.bank and s in o.bank.name.lower())
        ]

    if personalised and current_user:
        pm_res = await db.execute(
            select(PaymentMethod).where(PaymentMethod.user_id == current_user.id, PaymentMethod.is_active == True)  # noqa: E712
        )
        pms = list(pm_res.scalars().all())
        owned_bank_ids = {pm.bank_id for pm in pms if pm.bank_id}
        owned_types = {pm.type.value for pm in pms}
        items = [
            o for o in items
            if (o.bank_id is None or o.bank_id in owned_bank_ids)
            and (not o.payment_method_types or any(t in owned_types for t in o.payment_method_types))
        ]

    if sort_by == "highest_discount":
        items.sort(key=lambda o: float(o.max_discount_amount or o.discount_value), reverse=True)
    elif sort_by == "expiring_soon":
        items.sort(key=lambda o: o.valid_until)
    else:
        items.sort(key=lambda o: o.created_at, reverse=True)

    total = len(items)
    pages = max(1, math.ceil(total / limit))
    start = (page - 1) * limit
    sliced = items[start : start + limit]

    return PaginatedResponse(
        items=[OfferResponse.model_validate(o) for o in sliced],
        total=total,
        page=page,
        limit=limit,
        pages=pages,
    )


@router.get("/for-merchant/{merchant_id}", response_model=list[OfferResponse])
async def offers_for_merchant(merchant_id: UUID, db: AsyncSession = Depends(get_db)):
    now = datetime.now(timezone.utc)
    stmt = (
        select(Offer)
        .options(selectinload(Offer.bank), selectinload(Offer.merchant).selectinload(Merchant.category))
        .where(
            Offer.is_active == True,  # noqa: E712
            Offer.valid_until >= now,
            (Offer.merchant_id == merchant_id) | (Offer.merchant_id.is_(None)),
        )
    )
    if settings.ENVIRONMENT == "production":
        stmt = stmt.where(~Offer.title.startswith("[Demo]"))
    res = await db.execute(stmt)
    return [OfferResponse.model_validate(o) for o in res.scalars().all()]


@router.get("/{offer_id}", response_model=OfferResponse)
async def get_offer_detail(offer_id: UUID, db: AsyncSession = Depends(get_db)):
    res = await db.execute(
        select(Offer)
        .options(selectinload(Offer.bank), selectinload(Offer.merchant).selectinload(Merchant.category))
        .where(Offer.id == offer_id)
    )
    offer = res.scalar_one_or_none()
    if not offer or (settings.ENVIRONMENT == "production" and offer.title.startswith("[Demo]")):
        raise HTTPException(status_code=404, detail="Offer not found.")
    return OfferResponse.model_validate(offer)


@router.post("/submit", response_model=OfferResponse, status_code=status.HTTP_201_CREATED)
async def submit_offer(
    payload: OfferSubmitRequest,
    current_user: User = Depends(get_current_user),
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
        verification_status=VerificationStatus.UNVERIFIED,
        is_user_submitted=True,
        submitted_by_user_id=current_user.id,
        is_active=True,
    )
    db.add(offer)
    await db.flush()
    res = await db.execute(
        select(Offer)
        .options(selectinload(Offer.bank), selectinload(Offer.merchant).selectinload(Merchant.category))
        .where(Offer.id == offer.id)
    )
    return OfferResponse.model_validate(res.scalar_one())
