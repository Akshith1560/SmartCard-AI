from collections import defaultdict
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import get_current_user, is_user_minor
from app.db.base import get_db
from app.models.analytics import SavingsRecord, UserTransaction
from app.models.banks import CardProduct
from app.models.merchants import Merchant, MerchantCategory
from app.models.payment_methods import PaymentMethod
from app.models.users import User
from app.schemas.schemas import DashboardResponse, TransactionLogRequest, TransactionResponse
from app.services.recommendation.engine import RecommendationEngine

router = APIRouter(prefix="/analytics", tags=["Analytics & Missed Savings"])


@router.get("/dashboard", response_model=DashboardResponse)
async def get_dashboard(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    tx_res = await db.execute(
        select(UserTransaction)
        .options(selectinload(UserTransaction.payment_method))
        .where(UserTransaction.user_id == current_user.id)
    )
    txns = list(tx_res.scalars().all())
    month_txns = [
        t for t in txns
        if (t.transaction_at.replace(tzinfo=timezone.utc) if t.transaction_at.tzinfo is None else t.transaction_at)
        >= month_start
    ]
    target_txns = month_txns or txns

    total_spent = sum((t.amount for t in target_txns), Decimal("0.00"))
    total_cb = sum((t.cashback_earned for t in target_txns), Decimal("0.00"))
    total_disc = sum((t.discount_received for t in target_txns), Decimal("0.00"))
    total_pts = sum(t.reward_points_earned for t in target_txns)
    total_rewards_val = (Decimal(total_pts) * Decimal("0.25") * Decimal("0.85")).quantize(Decimal("0.01"))
    total_savings = (total_cb + total_disc + total_rewards_val).quantize(Decimal("0.01"))

    sr_res = await db.execute(select(SavingsRecord).where(SavingsRecord.user_id == current_user.id))
    missed_est = sum((s.missed_savings_estimate for s in sr_res.scalars().all()), Decimal("0.00"))

    pm_counts: dict[str, int] = defaultdict(int)
    for t in target_txns:
        label = t.payment_method.nickname if t.payment_method and t.payment_method.nickname else "UPI"
        pm_counts[label] += 1
    top_method = max(pm_counts, key=pm_counts.get) if pm_counts else None

    savings_rate = (
        (total_savings / total_spent * Decimal("100")).quantize(Decimal("0.01"))
        if total_spent > 0
        else Decimal("0.00")
    )

    return DashboardResponse(
        total_spent_this_month=total_spent,
        total_savings_this_month=total_savings,
        total_cashback_this_month=total_cb,
        total_rewards_value_this_month=total_rewards_val,
        total_discounts_this_month=total_disc,
        missed_savings_estimate=missed_est,
        top_payment_method=top_method,
        total_transactions=len(target_txns),
        savings_rate_pct=savings_rate,
    )


@router.get("/spending-by-category")
async def spending_by_category(
    months: int = Query(default=6, ge=1, le=24),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    cutoff = datetime.now(timezone.utc) - timedelta(days=months * 30)
    tx_res = await db.execute(
        select(UserTransaction).where(UserTransaction.user_id == current_user.id)
    )
    cat_res = await db.execute(select(MerchantCategory))
    cats = {c.id: c.name for c in cat_res.scalars().all()}

    buckets: dict[str, dict] = defaultdict(lambda: {"category": "Other", "spent": 0.0, "saved": 0.0, "count": 0})
    for t in tx_res.scalars().all():
        t_dt = t.transaction_at.replace(tzinfo=timezone.utc) if t.transaction_at.tzinfo is None else t.transaction_at
        if t_dt < cutoff:
            continue
        cname = cats.get(t.category_id, "Other") if t.category_id else "Other"
        buckets[cname]["category"] = cname
        buckets[cname]["spent"] += float(t.amount)
        buckets[cname]["saved"] += float(t.cashback_earned + t.discount_received) + t.reward_points_earned * 0.21
        buckets[cname]["count"] += 1

    return {"items": sorted(buckets.values(), key=lambda x: x["spent"], reverse=True)}


@router.get("/payment-method-breakdown")
async def payment_method_breakdown(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    tx_res = await db.execute(
        select(UserTransaction)
        .options(selectinload(UserTransaction.payment_method))
        .where(UserTransaction.user_id == current_user.id)
    )
    by_method: dict[str, dict] = defaultdict(lambda: {"method": "UPI", "spent": 0.0, "saved": 0.0, "count": 0})
    by_month: dict[str, dict] = defaultdict(lambda: {"month": "", "spent": 0.0, "saved": 0.0})
    by_merchant: dict[str, dict] = defaultdict(lambda: {"merchant": "Other", "spent": 0.0, "saved": 0.0, "count": 0})

    for t in tx_res.scalars().all():
        m_label = (
            t.payment_method.nickname if t.payment_method and t.payment_method.nickname else "UPI / Direct"
        )
        saved = float(t.cashback_earned + t.discount_received) + round(t.reward_points_earned * 0.2125, 2)
        by_method[m_label]["method"] = m_label
        by_method[m_label]["spent"] += float(t.amount)
        by_method[m_label]["saved"] += saved
        by_method[m_label]["count"] += 1

        month_key = t.transaction_at.strftime("%b %Y")
        by_month[month_key]["month"] = month_key
        by_month[month_key]["spent"] += float(t.amount)
        by_month[month_key]["saved"] += saved

        merch = t.merchant_name_raw or "General Merchant"
        by_merchant[merch]["merchant"] = merch
        by_merchant[merch]["spent"] += float(t.amount)
        by_merchant[merch]["saved"] += saved
        by_merchant[merch]["count"] += 1

    return {
        "by_method": sorted(by_method.values(), key=lambda x: x["spent"], reverse=True),
        "monthly_trend": list(by_month.values()),
        "top_merchants": sorted(by_merchant.values(), key=lambda x: x["spent"], reverse=True)[:10],
    }


@router.get("/missed-savings")
async def get_missed_savings(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Re-evaluate past user transactions against eligible offers & owned payment methods
    to detect genuine potential missed savings (distinguishing historical estimates).
    """
    tx_res = await db.execute(
        select(UserTransaction)
        .options(selectinload(UserTransaction.payment_method))
        .where(UserTransaction.user_id == current_user.id)
        .order_by(UserTransaction.transaction_at.desc())
        .limit(20)
    )
    txns = list(tx_res.scalars().all())

    pm_res = await db.execute(
        select(PaymentMethod)
        .options(selectinload(PaymentMethod.bank), selectinload(PaymentMethod.card_product).selectinload(CardProduct.bank))
        .where(PaymentMethod.user_id == current_user.id, PaymentMethod.is_active == True)  # noqa: E712
    )
    pms = list(pm_res.scalars().all())

    engine = RecommendationEngine(db)
    minor_mode = is_user_minor(current_user.date_of_birth)
    findings = []
    total_missed = Decimal("0.00")

    for t in txns:
        actual_benefit = (
            t.cashback_earned
            + t.discount_received
            + (Decimal(t.reward_points_earned) * Decimal("0.25") * Decimal("0.85"))
        ).quantize(Decimal("0.01"))

        recs = await engine.calculate_for_purchase(
            amount=t.amount,
            merchant_id=t.merchant_id,
            category_id=t.category_id,
            user_payment_methods=pms,
            purchase_date=None,  # compare against current active offers as historical benchmark
            is_minor=minor_mode,
            merchant_name_raw=t.merchant_name_raw,
        )
        if not recs:
            continue
        best = recs[0]
        if best.net_benefit > actual_benefit + Decimal("10.00"):
            missed = (best.net_benefit - actual_benefit).quantize(Decimal("0.01"))
            total_missed += missed
            used_label = t.payment_method.nickname if t.payment_method else "UPI / Cash"
            findings.append(
                {
                    "transaction_id": str(t.id),
                    "transaction_at": t.transaction_at.isoformat(),
                    "merchant": t.merchant_name_raw or "Merchant",
                    "amount": float(t.amount),
                    "used_method": used_label,
                    "actual_benefit": float(actual_benefit),
                    "better_method": best.rail_label,
                    "relevant_offer": best.offer.title if best.offer else "Higher Base Card Yield",
                    "potential_best_benefit": float(best.net_benefit),
                    "potential_missed_savings": float(missed),
                    "classification": "Historical Estimate (based on currently verified offer rules)",
                    "reason": (
                        f"Paid with {used_label} (earned ₹{actual_benefit:,.2f}); "
                        f"{best.rail_label} could have saved ₹{best.net_benefit:,.2f}."
                    ),
                }
            )

    return {
        "total_potential_missed_savings_inr": float(total_missed),
        "transactions_analysed": len(txns),
        "opportunities_found": len(findings),
        "disclaimer": (
            "Distinguishes historical estimates from verified actual losses because bank promo availability "
            "at exact purchase timestamp depends on historical offer logs."
        ),
        "items": findings,
    }


@router.post("/transactions", response_model=TransactionResponse, status_code=201)
async def log_transaction(
    payload: TransactionLogRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    merchant_id = payload.merchant_id
    if not merchant_id and payload.merchant_name:
        m_res = await db.execute(select(Merchant))
        for m in m_res.scalars().all():
            if m.name.lower() == payload.merchant_name.strip().lower():
                merchant_id = m.id
                break

    tx = UserTransaction(
        user_id=current_user.id,
        amount=payload.amount,
        merchant_id=merchant_id,
        merchant_name_raw=payload.merchant_name,
        payment_method_id=payload.payment_method_id,
        category_id=payload.category_id,
        cashback_earned=payload.cashback_earned,
        reward_points_earned=payload.reward_points_earned,
        discount_received=payload.discount_received,
        transaction_at=payload.transaction_at,
    )
    db.add(tx)
    await db.flush()
    return TransactionResponse.model_validate(tx)
