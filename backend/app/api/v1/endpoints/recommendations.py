from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import get_current_user, get_optional_current_user, is_user_minor
from app.db.base import get_db
from app.models.banks import CardProduct
from app.models.ecosystem import RecommendationBiasAudit
from app.models.merchants import Merchant, MerchantCategory
from app.models.offers import Offer
from app.models.payment_methods import PaymentMethod
from app.models.recommendations import PurchaseQuery, Recommendation, RecommendationCalculation
from app.models.users import User
from app.schemas.schemas import (
    CalculationStepSchema,
    EMIComparisonRequest,
    EMIComparisonResponse,
    ExcludedOfferSchema,
    OfferResponse,
    PaymentMethodResponse,
    RecommendationQueryRequest,
    RecommendationQueryResponse,
    RecommendationResultSchema,
)
from app.services.recommendation.engine import RecommendationEngine

router = APIRouter(prefix="/recommendations", tags=["Recommendations"])


def _serialize_recommendation(
    rec: Recommendation,
    extra: Optional[dict] = None,
) -> RecommendationResultSchema:
    extra = extra or {}
    return RecommendationResultSchema(
        id=rec.id,
        rank=rec.rank,
        rail_label=extra.get("rail_label") or (
            rec.payment_method.nickname if rec.payment_method else "UPI / Standard Rail"
        ),
        payment_method_id=rec.payment_method_id,
        offer_id=rec.offer_id,
        instant_discount=rec.instant_discount,
        cashback_amount=rec.cashback_amount,
        reward_points_earned=rec.reward_points_earned,
        reward_monetary_value=rec.reward_monetary_value,
        processing_fee=rec.processing_fee,
        convenience_fee=rec.convenience_fee,
        fuel_surcharge=extra.get("fuel_surcharge", Decimal("0.00")),
        gst_on_charges=rec.gst_on_charges,
        emi_interest=rec.emi_interest,
        immediate_savings=extra.get("immediate_savings", rec.instant_discount),
        estimated_long_term_benefit=extra.get(
            "estimated_long_term_benefit", rec.cashback_amount + rec.reward_monetary_value
        ),
        net_benefit=rec.net_benefit,
        final_payable_amount=rec.final_payable_amount,
        effective_benefit_pct=rec.effective_benefit_pct,
        confidence_level=rec.confidence_level.value,
        explanation=rec.explanation,
        conditions=rec.conditions or [],
        is_recommended=rec.is_recommended,
        is_conditional=extra.get("is_conditional", False),
        data_source=extra.get("data_source", "SmartCard Verified Database"),
        last_verified_at=extra.get("last_verified_at"),
        offer_valid_until=extra.get("offer_valid_until"),
        calculations=[
            CalculationStepSchema.model_validate(c) for c in (rec.calculations or [])
        ],
        payment_method=(
            PaymentMethodResponse.model_validate(rec.payment_method) if rec.payment_method else None
        ),
        offer=OfferResponse.model_validate(rec.offer) if rec.offer else None,
    )


@router.post("/query", response_model=RecommendationQueryResponse)
async def query_recommendations(
    payload: RecommendationQueryRequest,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db),
):
    minor_mode = is_user_minor(current_user.date_of_birth) if current_user else False

    user_pms: list[PaymentMethod] = []
    if current_user:
        pm_res = await db.execute(
            select(PaymentMethod)
            .options(
                selectinload(PaymentMethod.bank),
                selectinload(PaymentMethod.card_product).selectinload(CardProduct.bank),
            )
            .where(PaymentMethod.user_id == current_user.id, PaymentMethod.is_active == True)  # noqa: E712
        )
        user_pms = list(pm_res.scalars().all())

    category_id: Optional[UUID] = None
    category_code: Optional[str] = None
    if payload.category:
        cat_res = await db.execute(select(MerchantCategory))
        for cat in cat_res.scalars().all():
            if payload.category.strip().lower() in (cat.code.lower(), cat.name.lower()):
                category_id = cat.id
                category_code = cat.code
                break
        if not category_code:
            category_code = payload.category.strip().upper()

    engine = RecommendationEngine(db)
    computed = await engine.calculate_for_purchase(
        amount=payload.amount,
        merchant_id=payload.merchant_id,
        category_id=category_id,
        category_code=category_code,
        user_payment_methods=user_pms,
        coupon_code=payload.coupon_code,
        purchase_date=payload.purchase_date,
        is_minor=minor_mode,
        merchant_name_raw=payload.merchant_name,
    )

    query_row = PurchaseQuery(
        user_id=current_user.id if current_user else None,
        amount=payload.amount,
        merchant_id=payload.merchant_id,
        merchant_name_raw=payload.merchant_name,
        category_id=category_id,
        category_name_raw=payload.category,
        product_url=payload.product_url,
        coupon_code_provided=payload.coupon_code,
        query_at=payload.purchase_date or datetime.now(timezone.utc),
    )
    db.add(query_row)
    await db.flush()

    serialized: list[RecommendationResultSchema] = []
    for item in computed:
        rec_row = Recommendation(
            query_id=query_row.id,
            payment_method_id=item.payment_method.id if item.payment_method else None,
            offer_id=item.offer.id if item.offer else None,
            rank=item.rank,
            instant_discount=item.instant_discount,
            cashback_amount=item.cashback_amount,
            reward_points_earned=item.reward_points_earned,
            reward_monetary_value=item.reward_monetary_value,
            processing_fee=item.processing_fee,
            convenience_fee=item.convenience_fee + item.fuel_surcharge,
            gst_on_charges=item.gst_on_charges,
            emi_interest=item.emi_interest,
            net_benefit=item.net_benefit,
            final_payable_amount=item.final_payable_amount,
            effective_benefit_pct=item.effective_benefit_pct,
            confidence_level=item.confidence_level,
            explanation=item.explanation,
            conditions=item.conditions,
            is_recommended=item.is_recommended,
        )
        db.add(rec_row)
        await db.flush()

        for step in item.calculation_steps:
            db.add(
                RecommendationCalculation(
                    recommendation_id=rec_row.id,
                    step_order=step.step_order,
                    step_name=step.step_name,
                    amount_inr=step.amount_inr,
                    formula_note=step.formula_note,
                )
            )
        await db.flush()

        # Reload with relationships
        loaded_res = await db.execute(
            select(Recommendation)
            .options(
                selectinload(Recommendation.payment_method).selectinload(PaymentMethod.bank),
                selectinload(Recommendation.payment_method)
                .selectinload(PaymentMethod.card_product)
                .selectinload(CardProduct.bank),
                selectinload(Recommendation.offer).selectinload(Offer.bank),
                selectinload(Recommendation.offer).selectinload(Offer.merchant).selectinload(Merchant.category),
                selectinload(Recommendation.calculations),
            )
            .where(Recommendation.id == rec_row.id)
        )
        loaded_rec = loaded_res.scalar_one()
        serialized.append(
            _serialize_recommendation(
                loaded_rec,
                extra={
                    "rail_label": item.rail_label,
                    "fuel_surcharge": item.fuel_surcharge,
                    "immediate_savings": item.immediate_savings,
                    "estimated_long_term_benefit": item.estimated_long_term_benefit,
                    "is_conditional": item.is_conditional,
                    "data_source": item.data_source,
                    "last_verified_at": item.last_verified_at,
                    "offer_valid_until": item.offer_valid_until,
                },
            )
        )

    best = serialized[0] if serialized else None
    if best:
        runner_net = serialized[1].net_benefit if len(serialized) > 1 else None
        db.add(
            RecommendationBiasAudit(
                query_id=query_row.id,
                top_option_label=best.rail_label or "UPI",
                top_net_benefit=best.net_benefit,
                runner_up_net_benefit=runner_net,
                strictly_benefit_ordered=(
                    runner_net is None or best.net_benefit >= runner_net
                ),
                commercial_override_detected=False,
                audit_note="Auto-audited recommendation ranking against deterministic net_benefit ordering.",
            )
        )
    excluded = [
        ExcludedOfferSchema(
            offer_id=e.offer_id,
            offer_title=e.offer_title,
            reason=e.reason,
        )
        for e in engine.last_excluded_offers
    ]

    summary = {
        "options_evaluated": len(serialized),
        "excluded_offers_count": len(excluded),
        "best_net_benefit": float(best.net_benefit) if best else 0.0,
        "best_final_payable": float(best.final_payable_amount) if best else float(payload.amount),
        "has_owned_methods": len(user_pms) > 0,
        "data_completeness": (
            "COMPLETE" if (user_pms and best and best.offer)
            else "PARTIAL_NO_WALLET_OR_OFFER"
        ),
    }

    return RecommendationQueryResponse(
        query_id=query_row.id,
        amount=payload.amount,
        merchant_name=payload.merchant_name,
        is_minor_safe_mode=minor_mode,
        recommendations=serialized,
        best_recommendation=best,
        excluded_offers=excluded,
        calculation_summary=summary,
    )


@router.post("/emi-compare", response_model=EMIComparisonResponse)
async def compare_emi(
    payload: EMIComparisonRequest,
    db: AsyncSession = Depends(get_db),
):
    engine = RecommendationEngine(db)
    res = engine.calculate_emi_comparison(
        purchase_amount=payload.purchase_amount,
        emi_months=payload.emi_months,
        annual_interest_rate=payload.annual_interest_rate,
        processing_fee=payload.processing_fee,
        foregone_cashback=payload.foregone_cashback,
        foregone_reward_value=payload.foregone_reward_value,
    )
    return EMIComparisonResponse(
        purchase_amount=res.purchase_amount,
        emi_months=res.emi_months,
        monthly_emi=res.monthly_emi,
        total_payment=res.total_payment,
        total_interest=res.total_interest,
        processing_fee=res.processing_fee,
        gst_on_processing_fee=res.gst_on_processing_fee,
        total_emi_cost=res.total_emi_cost,
        full_payment_net_cost=res.full_payment_net_cost,
        emi_additional_cost=res.emi_additional_cost,
        is_emi_beneficial=res.is_emi_beneficial,
        recommendation_summary=res.recommendation_summary,
        break_even_months=res.break_even_months,
    )


@router.get("/history")
async def get_recommendation_history(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(PurchaseQuery)
        .options(
            selectinload(PurchaseQuery.recommendations)
            .selectinload(Recommendation.payment_method)
            .selectinload(PaymentMethod.bank),
            selectinload(PurchaseQuery.recommendations).selectinload(Recommendation.offer),
        )
        .where(PurchaseQuery.user_id == current_user.id)
        .order_by(PurchaseQuery.query_at.desc())
        .limit(25)
    )
    queries = res.scalars().all()
    history = []
    for q in queries:
        best = next((r for r in q.recommendations if r.is_recommended), None)
        history.append(
            {
                "query_id": str(q.id),
                "amount": float(q.amount),
                "merchant_name": q.merchant_name_raw or "General Spend",
                "category": q.category_name_raw,
                "query_at": q.query_at.isoformat(),
                "best_net_benefit": float(best.net_benefit) if best else 0.0,
                "best_method": (
                    best.payment_method.nickname if best and best.payment_method else "UPI / Standard"
                ),
                "confidence_level": best.confidence_level.value if best else "LOW",
            }
        )
    return {"items": history, "total": len(history)}


@router.get("/{query_id}", response_model=RecommendationQueryResponse)
async def get_recommendation_by_id(
    query_id: UUID,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(PurchaseQuery)
        .options(
            selectinload(PurchaseQuery.recommendations)
            .selectinload(Recommendation.payment_method)
            .selectinload(PaymentMethod.bank),
            selectinload(PurchaseQuery.recommendations)
            .selectinload(Recommendation.payment_method)
            .selectinload(PaymentMethod.card_product)
            .selectinload(CardProduct.bank),
            selectinload(PurchaseQuery.recommendations)
            .selectinload(Recommendation.offer)
            .selectinload(Offer.bank),
            selectinload(PurchaseQuery.recommendations)
            .selectinload(Recommendation.offer)
            .selectinload(Offer.merchant)
            .selectinload(Merchant.category),
            selectinload(PurchaseQuery.recommendations).selectinload(Recommendation.calculations),
        )
        .where(PurchaseQuery.id == query_id)
    )
    query_row = res.scalar_one_or_none()
    if not query_row:
        raise HTTPException(status_code=404, detail="Recommendation query not found.")
    if query_row.user_id and current_user and query_row.user_id != current_user.id and not current_user.is_admin:
        raise HTTPException(status_code=403, detail="Not authorised to view this recommendation.")

    recs = sorted(query_row.recommendations, key=lambda r: r.rank)
    serialized = [_serialize_recommendation(r) for r in recs]
    best = serialized[0] if serialized else None
    return RecommendationQueryResponse(
        query_id=query_row.id,
        amount=query_row.amount,
        merchant_name=query_row.merchant_name_raw,
        is_minor_safe_mode=is_user_minor(current_user.date_of_birth) if current_user else False,
        recommendations=serialized,
        best_recommendation=best,
        excluded_offers=[],
        calculation_summary={
            "options_evaluated": len(serialized),
            "best_net_benefit": float(best.net_benefit) if best else 0.0,
        },
    )
