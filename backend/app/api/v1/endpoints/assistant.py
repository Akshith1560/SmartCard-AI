from typing import Optional

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import get_optional_current_user, is_user_minor
from app.db.base import get_db
from app.models.banks import CardProduct
from app.models.payment_methods import PaymentMethod
from app.models.users import User
from app.schemas.schemas import AssistantChatRequest, AssistantChatResponse
from app.services.ai.assistant import SmartPaymentAssistant
from app.services.ai.identity import assistant_capabilities
from app.api.v1.endpoints.recommendations import _serialize_recommendation
from app.models.merchants import Merchant
from app.models.offers import Offer
from app.models.recommendations import PurchaseQuery, Recommendation

router = APIRouter(prefix="/assistant", tags=["AI Payment Assistant"])


@router.get("/capabilities")
async def get_assistant_capabilities():
    # Non-sensitive readiness flags only; do not probe providers or reveal keys.
    return assistant_capabilities()


@router.post("/chat", response_model=AssistantChatResponse)
async def chat_with_assistant(
    payload: AssistantChatRequest,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db),
):
    user_pms: list[PaymentMethod] = []
    if current_user:
        res = await db.execute(
            select(PaymentMethod)
            .options(
                selectinload(PaymentMethod.bank),
                selectinload(PaymentMethod.card_product).selectinload(CardProduct.bank),
            )
            .where(PaymentMethod.user_id == current_user.id, PaymentMethod.is_active == True)  # noqa: E712
        )
        user_pms = list(res.scalars().all())

    assistant = SmartPaymentAssistant(db)
    minor_mode = is_user_minor(current_user.date_of_birth) if current_user else False
    reply, intent, recs, knowledge = await assistant.respond(
        message=payload.message,
        user_payment_methods=user_pms,
        is_minor=minor_mode,
        conversation_history=[turn.model_dump() for turn in payload.conversation_history],
        allow_public_lookup=payload.allow_public_lookup,
        use_connected_ai=payload.use_connected_ai,
    )

    serialized_recs = None
    query_id = None
    if recs:
        pq = PurchaseQuery(
            user_id=current_user.id if current_user else None,
            amount=recs[0].final_payable_amount + recs[0].instant_discount,
            merchant_name_raw="Assistant Query",
        )
        db.add(pq)
        await db.flush()
        query_id = pq.id

        serialized_recs = []
        for item in recs[:5]:
            rec_row = Recommendation(
                query_id=pq.id,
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
            serialized_recs.append(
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

    return AssistantChatResponse(
        reply=reply,
        intent=intent,
        recommendation_query_id=query_id,
        recommendations=serialized_recs,
        knowledge=knowledge,
    )
