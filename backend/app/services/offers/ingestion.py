"""
SmartCard AI — Modular Offer Ingestion, Freshness & Duplicate Detection Service
===============================================================================
Supports official bank/merchant feeds, partner APIs, admin-verified entries,
and user-submitted offers while enforcing data freshness & duplicate detection.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Optional

from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.offers import Offer, VerificationStatus


class OfferFreshnessService:
    """Detects expired, stale, and potentially duplicate offers."""

    STALE_AFTER_DAYS = 14

    def __init__(self, db: AsyncSession):
        self.db = db

    async def mark_expired_offers(self) -> int:
        """Flag any offers whose valid_until has passed as EXPIRED and inactive."""
        now = datetime.now(timezone.utc)
        res = await self.db.execute(
            select(Offer).where(
                and_(
                    Offer.valid_until < now,
                    Offer.verification_status != VerificationStatus.EXPIRED,
                )
            )
        )
        offers = res.scalars().all()
        for o in offers:
            o.verification_status = VerificationStatus.EXPIRED
            o.is_active = False
        return len(offers)

    async def get_stale_offers(self) -> list[Offer]:
        """Return active offers whose verification is older than STALE_AFTER_DAYS or unverified."""
        cutoff = datetime.now(timezone.utc) - timedelta(days=self.STALE_AFTER_DAYS)
        res = await self.db.execute(
            select(Offer).where(
                and_(
                    Offer.is_active == True,  # noqa: E712
                    (Offer.verified_at.is_(None)) | (Offer.verified_at < cutoff),
                )
            )
        )
        return list(res.scalars().all())

    async def find_potential_duplicates(
        self,
        title: str,
        bank_id: Optional[object] = None,
        merchant_id: Optional[object] = None,
    ) -> list[Offer]:
        """Detect existing active offers with matching bank/merchant and similar title."""
        stmt = select(Offer).where(Offer.is_active == True)  # noqa: E712
        if bank_id:
            stmt = stmt.where(Offer.bank_id == bank_id)
        if merchant_id:
            stmt = stmt.where(Offer.merchant_id == merchant_id)

        res = await self.db.execute(stmt)
        candidates = res.scalars().all()
        needle_tokens = set(title.lower().split())
        duplicates: list[Offer] = []
        for c in candidates:
            cand_tokens = set(c.title.lower().split())
            if not needle_tokens or not cand_tokens:
                continue
            overlap = len(needle_tokens & cand_tokens) / max(len(needle_tokens | cand_tokens), 1)
            if overlap >= 0.6:
                duplicates.append(c)
        return duplicates
