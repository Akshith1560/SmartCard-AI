"""API endpoints for Features 92–98 (Trust, Transparency & Consumer Protection)."""
from decimal import Decimal
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import get_current_user, get_optional_current_user
from app.db.base import get_db
from app.models.offers import Offer
from app.models.users import User
from app.services.intelligence.trust_intel import TrustIntelligenceService

router = APIRouter(prefix="/trust", tags=["Trust & Consumer Protection (92–98)"])


class TermsTranslateRequest(BaseModel):
    raw_terms: str = Field(min_length=5, max_length=5000)
    offer_title: Optional[str] = None
    source_url: Optional[str] = None


class DisputePackRequest(BaseModel):
    merchant_name: str = Field(min_length=1, max_length=255)
    transaction_date: str = Field(min_length=4, max_length=60)
    transaction_ref: str = Field(min_length=2, max_length=100)
    payment_method_used: str = Field(min_length=2, max_length=120)
    purchase_amount: Decimal = Field(gt=Decimal("0"))
    expected_benefit: Decimal = Field(ge=Decimal("0"))
    actual_benefit: Decimal = Field(ge=Decimal("0"))
    offer_title: str = Field(min_length=2, max_length=300)


@router.get("/offer-authenticity")
async def offer_authenticity_monitor(
    limit: int = Query(default=20, ge=1, le=60),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Offer).where(Offer.is_active == True)  # noqa: E712
    if settings.ENVIRONMENT == "production":
        stmt = stmt.where(~Offer.title.startswith("[Demo]"))
    res = await db.execute(stmt.order_by(Offer.created_at.desc()).limit(limit))
    svc = TrustIntelligenceService(db)
    classified = [svc.verify_offer_authenticity(o) for o in res.scalars().all()]
    summary = {}
    for c in classified:
        summary[c["classification"]] = summary.get(c["classification"], 0) + 1
    return {"summary": summary, "items": classified}


@router.get("/offer-authenticity/{offer_id}")
async def verify_single_offer(offer_id: UUID, db: AsyncSession = Depends(get_db)):
    res = await db.execute(select(Offer).where(Offer.id == offer_id))
    offer = res.scalar_one_or_none()
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found.")
    return TrustIntelligenceService(db).verify_offer_authenticity(offer)


@router.post("/terms-translate")
async def translate_terms(payload: TermsTranslateRequest, db: AsyncSession = Depends(get_db)):
    return TrustIntelligenceService(db).translate_terms_plain_english(
        raw_terms=payload.raw_terms,
        offer_title=payload.offer_title,
        source_url=payload.source_url,
    )


@router.get("/savings-proof")
async def savings_proof_report(
    query_id: Optional[UUID] = Query(default=None),
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await TrustIntelligenceService(db).build_savings_proof_report(query_id=query_id, user=current_user)


@router.post("/dispute-prepare")
async def prepare_dispute(payload: DisputePackRequest, db: AsyncSession = Depends(get_db)):
    return TrustIntelligenceService(db).prepare_dispute_pack(**payload.model_dump())


@router.get("/privacy-footprint")
async def privacy_footprint(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await TrustIntelligenceService(db).get_privacy_footprint(current_user)


@router.get("/bias-audit")
async def bias_audit(db: AsyncSession = Depends(get_db)):
    return await TrustIntelligenceService(db).get_bias_audit_summary()
