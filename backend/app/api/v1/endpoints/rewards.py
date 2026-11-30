from decimal import Decimal

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import get_current_user
from app.db.base import get_db
from app.models.banks import CardProduct, RewardProgramme
from app.models.payment_methods import PaymentMethod
from app.models.users import User

router = APIRouter(prefix="/rewards", tags=["Rewards & Annual Fee Intelligence"])


@router.get("/overview")
async def get_rewards_overview(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    pm_res = await db.execute(
        select(PaymentMethod)
        .options(
            selectinload(PaymentMethod.bank),
            selectinload(PaymentMethod.card_product).selectinload(CardProduct.bank),
        )
        .where(PaymentMethod.user_id == current_user.id, PaymentMethod.is_active == True)  # noqa: E712
    )
    methods = list(pm_res.scalars().all())

    prog_res = await db.execute(
        select(RewardProgramme).options(selectinload(RewardProgramme.valuations), selectinload(RewardProgramme.bank))
    )
    programmes = list(prog_res.scalars().all())

    cards_summary = []
    total_points = 0
    total_estimated_value = Decimal("0.00")
    total_annual_fees = Decimal("0.00")
    expiring_alerts = []

    for pm in methods:
        cp = pm.card_product
        pts = pm.reward_points_balance or 0
        pt_val = cp.reward_point_value if cp else Decimal("0.25")
        est_inr = (Decimal(pts) * pt_val * Decimal("0.85")).quantize(Decimal("0.01"))
        total_points += pts
        total_estimated_value += est_inr

        annual_fee = cp.annual_fee if cp else Decimal("0.00")
        waiver_spend = cp.annual_fee_waiver_spend if cp else None
        spend_ytd = pm.annual_spend_ytd or Decimal("0.00")
        total_annual_fees += annual_fee

        waiver_progress_pct = 100.0
        remaining_for_waiver = Decimal("0.00")
        if waiver_spend and waiver_spend > 0:
            waiver_progress_pct = min(100.0, float(spend_ytd / waiver_spend * 100))
            remaining_for_waiver = max(Decimal("0.00"), waiver_spend - spend_ytd)

        expiry_months = cp.reward_expiry_months if cp else 24
        if pts >= 1000 and expiry_months and expiry_months <= 24:
            expiring_alerts.append(
                {
                    "card_name": pm.nickname or (cp.name if cp else "Card"),
                    "points": pts,
                    "estimated_value_inr": float(est_inr),
                    "note": f"Points expire after {expiry_months} months of earning — redeem via statement/flights before cycle close.",
                }
            )

        cards_summary.append(
            {
                "payment_method_id": str(pm.id),
                "name": pm.nickname or (cp.name if cp else pm.type.value),
                "bank_name": pm.bank.name if pm.bank else "UPI / Wallet",
                "reward_type": cp.reward_type.value if cp else "CASHBACK",
                "points_balance": pts,
                "point_value_inr": float(pt_val),
                "realisable_value_inr": float(est_inr),
                "expiry_months": expiry_months,
                "redemption_restrictions": (
                    cp.redemption_restrictions if cp else "Direct cashback / instant statement credit"
                ),
                "annual_fee": float(annual_fee),
                "annual_fee_waiver_spend": float(waiver_spend) if waiver_spend else None,
                "annual_spend_ytd": float(spend_ytd),
                "waiver_progress_pct": round(waiver_progress_pct, 1),
                "remaining_for_waiver": float(remaining_for_waiver),
                "net_annual_value_inr": float(est_inr - annual_fee),
            }
        )

    valuations = []
    for prog in programmes:
        valuations.append(
            {
                "bank": prog.bank.short_name if prog.bank else "",
                "programme": prog.name,
                "currency_name": prog.point_currency_name,
                "expiry_months": prog.expiry_months,
                "min_redemption_points": prog.min_redemption_points,
                "redemption_fee_inr": float(prog.redemption_fee_inr),
                "modes": [
                    {
                        "mode": v.redemption_mode,
                        "inr_per_point": float(v.inr_per_point),
                        "realisability_factor": float(v.realisability_factor),
                        "limitations": v.limitations,
                    }
                    for v in prog.valuations
                ],
            }
        )

    return {
        "total_points": total_points,
        "total_realisable_value_inr": float(total_estimated_value),
        "total_annual_fees_inr": float(total_annual_fees),
        "net_annual_portfolio_value_inr": float(total_estimated_value - total_annual_fees),
        "cards": cards_summary,
        "expiring_alerts": expiring_alerts,
        "reward_valuations": valuations,
    }
