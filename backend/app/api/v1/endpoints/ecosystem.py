"""API endpoints for Features 99–104 (Ecosystem-Level Innovations)."""
from decimal import Decimal
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import get_current_user, get_optional_current_user
from app.db.base import get_db
from app.models.banks import CardProduct
from app.models.ecosystem import ApiAccessGrant
from app.models.payment_methods import PaymentMethod
from app.models.users import User
from app.services.intelligence.ecosystem_intel import EcosystemIntelligenceService
from app.services.recommendation.engine import RecommendationEngine

router = APIRouter(prefix="/ecosystem", tags=["Ecosystem Innovations (99–104)"])


class PassportUpdateRequest(BaseModel):
    preferred_rails: list[str] = ["UPI", "CREDIT_CARD"]
    loyalty_memberships: list[str] = []
    preferred_currency: str = "INR"
    share_payment_preferences: bool = False
    share_loyalty_status: bool = False
    share_eligible_offer_tags: bool = True


class CreateApiGrantRequest(BaseModel):
    grant_type: str = Field(pattern=r"^(PERSONAL|MERCHANT)$")
    app_name: str = Field(min_length=2, max_length=120)
    allowed_domain: Optional[str] = None
    scopes: list[str] = ["recommendations:read"]


class MerchantEvalRequest(BaseModel):
    amount: Decimal = Field(gt=Decimal("0"))
    merchant_name: str = Field(min_length=1, max_length=255)
    category: Optional[str] = None


async def _load_methods(db: AsyncSession, user: Optional[User]) -> list[PaymentMethod]:
    if not user:
        return []
    res = await db.execute(
        select(PaymentMethod)
        .options(selectinload(PaymentMethod.bank), selectinload(PaymentMethod.card_product).selectinload(CardProduct.bank))
        .where(PaymentMethod.user_id == user.id, PaymentMethod.is_active == True)  # noqa: E712
    )
    return list(res.scalars().all())


@router.get("/passport")
async def get_passport(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    p = await EcosystemIntelligenceService(db).get_or_create_passport(current_user)
    return {
        "id": str(p.id),
        "passport_handle": p.passport_handle,
        "preferred_rails": p.preferred_rails,
        "loyalty_memberships": p.loyalty_memberships,
        "preferred_currency": p.preferred_currency,
        "share_payment_preferences": p.share_payment_preferences,
        "share_loyalty_status": p.share_loyalty_status,
        "share_eligible_offer_tags": p.share_eligible_offer_tags,
    }


@router.put("/passport")
async def update_passport(
    payload: PassportUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    p = await EcosystemIntelligenceService(db).get_or_create_passport(current_user)
    p.preferred_rails = payload.preferred_rails
    p.loyalty_memberships = payload.loyalty_memberships
    p.preferred_currency = payload.preferred_currency
    p.share_payment_preferences = payload.share_payment_preferences
    p.share_loyalty_status = payload.share_loyalty_status
    p.share_eligible_offer_tags = payload.share_eligible_offer_tags
    await db.flush()
    return {
        "id": str(p.id),
        "passport_handle": p.passport_handle,
        "preferred_rails": p.preferred_rails,
        "loyalty_memberships": p.loyalty_memberships,
        "preferred_currency": p.preferred_currency,
        "share_payment_preferences": p.share_payment_preferences,
        "share_loyalty_status": p.share_loyalty_status,
        "share_eligible_offer_tags": p.share_eligible_offer_tags,
    }


@router.get("/marketplace")
async def benefits_marketplace(
    category: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    return await EcosystemIntelligenceService(db).get_benefits_marketplace(category=category)


@router.get("/payment-graph")
async def universal_payment_graph(
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db),
):
    methods = await _load_methods(db, current_user)
    return await EcosystemIntelligenceService(db).build_payment_graph(methods)


@router.get("/api-grants")
async def list_api_grants(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(ApiAccessGrant)
        .where(ApiAccessGrant.user_id == current_user.id, ApiAccessGrant.is_active == True)  # noqa: E712
        .order_by(ApiAccessGrant.created_at.desc())
    )
    return [
        {
            "id": str(g.id),
            "grant_type": g.grant_type,
            "app_name": g.app_name,
            "allowed_domain": g.allowed_domain,
            "scopes": g.scopes,
            "token_prefix": g.token_prefix,
            "created_at": g.created_at.isoformat(),
        }
        for g in res.scalars().all()
    ]


@router.post("/api-grants", status_code=status.HTTP_201_CREATED)
async def create_api_grant(
    payload: CreateApiGrantRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    grant, raw_token = await EcosystemIntelligenceService(db).create_api_grant(
        user_id=current_user.id,
        grant_type=payload.grant_type,
        app_name=payload.app_name,
        scopes=payload.scopes,
        allowed_domain=payload.allowed_domain,
    )
    return {
        "id": str(grant.id),
        "grant_type": grant.grant_type,
        "app_name": grant.app_name,
        "scopes": grant.scopes,
        "token_prefix": grant.token_prefix,
        "api_token_once": raw_token,
    }


@router.delete("/api-grants/{grant_id}", status_code=status.HTTP_204_NO_CONTENT)
async def revoke_api_grant(
    grant_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(ApiAccessGrant).where(ApiAccessGrant.id == grant_id, ApiAccessGrant.user_id == current_user.id)
    )
    grant = res.scalar_one_or_none()
    if not grant:
        raise HTTPException(status_code=404, detail="API grant not found.")
    grant.is_active = False
    return None


@router.post("/merchant-intelligence/evaluate")
async def merchant_intelligence_api(
    payload: MerchantEvalRequest,
    x_smartcard_key: str = Header(..., alias="X-SmartCard-Key"),
    db: AsyncSession = Depends(get_db),
):
    """Feature 100: Authorised Merchant Intelligence API (zero user PII exposed)."""
    svc = EcosystemIntelligenceService(db)
    grant = await svc.verify_api_grant(x_smartcard_key, "MERCHANT")
    if not grant:
        raise HTTPException(status_code=401, detail="Invalid or revoked Merchant Intelligence API key.")

    engine = RecommendationEngine(db)
    recs = await engine.calculate_for_purchase(
        amount=payload.amount,
        category_code=payload.category,
        merchant_name_raw=payload.merchant_name,
        user_payment_methods=[],
    )
    return {
        "authorized_merchant_app": grant.app_name,
        "merchant_name": payload.merchant_name,
        "amount": float(payload.amount),
        "verified_public_options": [
            {
                "rail_label": r.rail_label,
                "offer_title": r.offer.title if r.offer else None,
                "net_benefit": float(r.net_benefit),
                "final_payable": float(r.final_payable_amount),
                "confidence": r.confidence_level.value,
            }
            for r in recs[:5]
        ],
    }


@router.post("/personal-intelligence/calculate")
async def personal_intelligence_api(
    payload: MerchantEvalRequest,
    x_smartcard_key: str = Header(..., alias="X-SmartCard-Key"),
    db: AsyncSession = Depends(get_db),
):
    """Feature 103: Scoped Personal Intelligence API (returns savings only, zero card PAN/CVV)."""
    svc = EcosystemIntelligenceService(db)
    grant = await svc.verify_api_grant(x_smartcard_key, "PERSONAL")
    if not grant or "recommendations:read" not in (grant.scopes or []):
        raise HTTPException(status_code=401, detail="Invalid or insufficient scope on Personal Intelligence key.")

    pms: list[PaymentMethod] = []
    if grant.user_id:
        res = await db.execute(
            select(PaymentMethod)
            .options(selectinload(PaymentMethod.bank), selectinload(PaymentMethod.card_product))
            .where(PaymentMethod.user_id == grant.user_id, PaymentMethod.is_active == True)  # noqa: E712
        )
        pms = list(res.scalars().all())

    engine = RecommendationEngine(db)
    recs = await engine.calculate_for_purchase(
        amount=payload.amount,
        category_code=payload.category,
        merchant_name_raw=payload.merchant_name,
        user_payment_methods=pms,
    )
    best = recs[0] if recs else None
    return {
        "authorized_app": grant.app_name,
        "privacy_scope": grant.scopes,
        "best_option_label": best.rail_label if best else "UPI",
        "net_benefit_inr": float(best.net_benefit) if best else 0.0,
        "final_payable_inr": float(best.final_payable_amount) if best else float(payload.amount),
        "confidence": best.confidence_level.value if best else "LOW",
    }


@router.get("/global-translator")
async def global_payment_translator(
    query: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    return EcosystemIntelligenceService(db).get_global_payment_guide(query=query)
