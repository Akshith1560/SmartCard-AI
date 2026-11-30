"""API endpoints for Features 76–85 (Advanced Savings & Financial Intelligence)."""
from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import get_current_user, get_optional_current_user
from app.db.base import get_db
from app.models.banks import CardProduct
from app.models.payment_methods import PaymentMethod
from app.models.users import User
from app.services.intelligence.financial_intel import FinancialIntelligenceService

router = APIRouter(prefix="/intelligence/financial", tags=["Financial Intelligence (76–85)"])


class BreakEvenRequest(BaseModel):
    additional_fee_or_spend: Decimal = Field(gt=Decimal("0"))
    expected_reward_rate_pct: Decimal = Field(ge=Decimal("0"), le=Decimal("50"))
    unlocked_benefit_inr: Decimal = Field(default=Decimal("0"), ge=Decimal("0"))
    gst_applies_to_fee: bool = True


class CostTimelineRequest(BaseModel):
    amount: Decimal = Field(gt=Decimal("0"))
    method_type: str = "CREDIT_CARD"
    instant_discount: Decimal = Field(default=Decimal("0"), ge=Decimal("0"))
    cashback_inr: Decimal = Field(default=Decimal("0"), ge=Decimal("0"))
    annual_fee: Decimal = Field(default=Decimal("0"), ge=Decimal("0"))
    emi_months: int = Field(default=0, ge=0, le=60)
    processing_fee: Decimal = Field(default=Decimal("0"), ge=Decimal("0"))
    annual_interest_rate: Decimal = Field(default=Decimal("0"), ge=Decimal("0"))


class SmallPurchaseRequest(BaseModel):
    amount: Decimal = Field(gt=Decimal("0"))
    gateway_fee_inr: Decimal = Field(default=Decimal("0"), ge=Decimal("0"))
    card_earn_rate_per_100: Decimal = Field(default=Decimal("1.0"), ge=Decimal("0"))
    point_value_inr: Decimal = Field(default=Decimal("0.25"), ge=Decimal("0"))


class ForecastRequest(BaseModel):
    monthly_ecommerce: Decimal = Field(default=Decimal("8000"), ge=Decimal("0"))
    monthly_food_grocery: Decimal = Field(default=Decimal("6000"), ge=Decimal("0"))
    monthly_travel: Decimal = Field(default=Decimal("5000"), ge=Decimal("0"))
    monthly_utilities: Decimal = Field(default=Decimal("3000"), ge=Decimal("0"))
    months_horizon: int = Field(default=12, ge=1, le=36)


async def _load_methods(db: AsyncSession, user: Optional[User]) -> list[PaymentMethod]:
    if not user:
        return []
    res = await db.execute(
        select(PaymentMethod)
        .options(selectinload(PaymentMethod.bank), selectinload(PaymentMethod.card_product).selectinload(CardProduct.bank))
        .where(PaymentMethod.user_id == user.id, PaymentMethod.is_active == True)  # noqa: E712
    )
    return list(res.scalars().all())


@router.post("/break-even")
async def break_even_calc(payload: BreakEvenRequest, db: AsyncSession = Depends(get_db)):
    return FinancialIntelligenceService(db).calculate_break_even(
        additional_fee_or_spend=payload.additional_fee_or_spend,
        expected_reward_rate_pct=payload.expected_reward_rate_pct,
        unlocked_benefit_inr=payload.unlocked_benefit_inr,
        gst_applies_to_fee=payload.gst_applies_to_fee,
    )


@router.get("/devaluation-and-changes")
async def devaluation_and_changes(
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db),
):
    methods = await _load_methods(db, current_user)
    return await FinancialIntelligenceService(db).get_devaluation_and_change_history(methods)


@router.get("/compatibility-matrix")
async def compatibility_matrix(db: AsyncSession = Depends(get_db)):
    return FinancialIntelligenceService(db).get_compatibility_matrix()


@router.post("/cost-timeline")
async def cost_timeline(payload: CostTimelineRequest, db: AsyncSession = Depends(get_db)):
    return FinancialIntelligenceService(db).build_cost_timeline(**payload.model_dump())


@router.get("/opportunity-calendar")
async def opportunity_calendar(db: AsyncSession = Depends(get_db)):
    return await FinancialIntelligenceService(db).get_opportunity_calendar()


@router.post("/small-purchase")
async def small_purchase_check(payload: SmallPurchaseRequest, db: AsyncSession = Depends(get_db)):
    return FinancialIntelligenceService(db).evaluate_small_purchase(**payload.model_dump())


@router.get("/hidden-costs")
async def hidden_costs(db: AsyncSession = Depends(get_db)):
    return await FinancialIntelligenceService(db).get_hidden_cost_benchmarks()


@router.post("/forecast")
async def forecast_scenarios(payload: ForecastRequest, db: AsyncSession = Depends(get_db)):
    return FinancialIntelligenceService(db).generate_forecast_scenarios(**payload.model_dump())


@router.get("/efficiency-report")
async def efficiency_report(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    methods = await _load_methods(db, current_user)
    return await FinancialIntelligenceService(db).generate_efficiency_report(current_user.id, methods)
