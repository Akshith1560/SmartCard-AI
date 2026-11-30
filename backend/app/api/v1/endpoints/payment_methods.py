from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import get_current_user, is_user_minor
from app.db.base import get_db
from app.models.banks import Bank, CardProduct
from app.models.merchants import Merchant, MerchantCategory
from app.models.payment_methods import CardNetwork, PaymentMethod, PaymentMethodType
from app.models.users import User
from app.schemas.schemas import (
    BankResponse,
    CardProductResponse,
    MerchantCategoryResponse,
    MerchantResponse,
    PaymentMethodCreateRequest,
    PaymentMethodResponse,
    PaymentMethodUpdateRequest,
)

router = APIRouter(tags=["Wallet & Catalog"])


@router.get("/payment-methods", response_model=list[PaymentMethodResponse])
async def list_payment_methods(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(PaymentMethod)
        .options(
            selectinload(PaymentMethod.bank),
            selectinload(PaymentMethod.card_product).selectinload(CardProduct.bank),
        )
        .where(PaymentMethod.user_id == current_user.id, PaymentMethod.is_active == True)  # noqa: E712
        .order_by(PaymentMethod.created_at.desc())
    )
    return list(res.scalars().all())


@router.post("/payment-methods", response_model=PaymentMethodResponse, status_code=status.HTTP_201_CREATED)
async def add_payment_method(
    payload: PaymentMethodCreateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        pm_type = PaymentMethodType(payload.type.upper())
    except ValueError:
        raise HTTPException(status_code=422, detail=f"Invalid payment method type: {payload.type}")

    if pm_type == PaymentMethodType.CREDIT_CARD and is_user_minor(current_user.date_of_birth):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Credit card products are restricted for users under 18. You can use UPI, Debit Card, or Wallets.",
        )

    net_enum: Optional[CardNetwork] = None
    if payload.network:
        try:
            net_enum = CardNetwork(payload.network.upper())
        except ValueError:
            net_enum = CardNetwork.OTHER

    pm = PaymentMethod(
        user_id=current_user.id,
        type=pm_type,
        nickname=payload.nickname,
        bank_id=payload.bank_id,
        card_product_id=payload.card_product_id,
        last4=payload.last4,
        network=net_enum,
        annual_spend_ytd=payload.annual_spend_ytd,
        reward_points_balance=payload.reward_points_balance,
        billing_cycle_day=payload.billing_cycle_day,
        notes=payload.notes,
    )
    db.add(pm)
    await db.flush()

    res = await db.execute(
        select(PaymentMethod)
        .options(
            selectinload(PaymentMethod.bank),
            selectinload(PaymentMethod.card_product).selectinload(CardProduct.bank),
        )
        .where(PaymentMethod.id == pm.id)
    )
    return res.scalar_one()


@router.put("/payment-methods/{method_id}", response_model=PaymentMethodResponse)
async def update_payment_method(
    method_id: UUID,
    payload: PaymentMethodUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(PaymentMethod)
        .options(
            selectinload(PaymentMethod.bank),
            selectinload(PaymentMethod.card_product).selectinload(CardProduct.bank),
        )
        .where(PaymentMethod.id == method_id, PaymentMethod.user_id == current_user.id)
    )
    pm = res.scalar_one_or_none()
    if not pm:
        raise HTTPException(status_code=404, detail="Payment method not found.")

    if payload.nickname is not None:
        pm.nickname = payload.nickname
    if payload.annual_spend_ytd is not None:
        pm.annual_spend_ytd = payload.annual_spend_ytd
    if payload.reward_points_balance is not None:
        pm.reward_points_balance = payload.reward_points_balance
    if payload.billing_cycle_day is not None:
        pm.billing_cycle_day = payload.billing_cycle_day
    if payload.notes is not None:
        pm.notes = payload.notes
    if payload.is_active is not None:
        pm.is_active = payload.is_active

    await db.flush()
    return pm


@router.delete("/payment-methods/{method_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_payment_method(
    method_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(PaymentMethod).where(PaymentMethod.id == method_id, PaymentMethod.user_id == current_user.id)
    )
    pm = res.scalar_one_or_none()
    if not pm:
        raise HTTPException(status_code=404, detail="Payment method not found.")
    pm.is_active = False
    await db.flush()
    return None


@router.get("/banks", response_model=list[BankResponse])
async def list_banks(db: AsyncSession = Depends(get_db)):
    res = await db.execute(select(Bank).where(Bank.is_active == True).order_by(Bank.name))  # noqa: E712
    return list(res.scalars().all())


@router.get("/card-products", response_model=list[CardProductResponse])
async def list_card_products(
    bank_id: Optional[UUID] = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(CardProduct)
        .options(selectinload(CardProduct.bank))
        .where(CardProduct.is_active == True)  # noqa: E712
        .order_by(CardProduct.name)
    )
    if bank_id:
        stmt = stmt.where(CardProduct.bank_id == bank_id)
    res = await db.execute(stmt)
    return list(res.scalars().all())


@router.get("/merchants", response_model=list[MerchantResponse])
async def list_merchants(
    search: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(Merchant).options(selectinload(Merchant.category)).order_by(Merchant.name)
    )
    items = list(res.scalars().all())
    if search:
        s = search.lower()
        items = [
            m for m in items
            if s in m.name.lower() or any(s in str(a).lower() for a in (m.aliases or []))
        ]
    return items


@router.get("/merchant-categories", response_model=list[MerchantCategoryResponse])
async def list_merchant_categories(db: AsyncSession = Depends(get_db)):
    res = await db.execute(select(MerchantCategory).order_by(MerchantCategory.name))
    return list(res.scalars().all())
