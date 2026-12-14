"""
SmartCard AI — Modular Offer Ingestion, Freshness & Duplicate Detection Service
===============================================================================
Supports official bank/merchant feeds, partner APIs, admin-verified entries,
and user-submitted offers while enforcing data freshness & duplicate detection.
"""
from __future__ import annotations

import re
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.offers import Offer, VerificationStatus

_TOKEN_RE = re.compile(r"[a-z0-9]+")


def _as_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


class OfferFreshnessService:
    """Detects expired, stale, and potentially duplicate offers."""

    STALE_AFTER_DAYS = 14

    def __init__(self, db: AsyncSession):
        self.db = db

    @classmethod
    def is_offer_stale(cls, offer: Offer, now: Optional[datetime] = None) -> bool:
        """Return True if an offer has never been verified or is older than STALE_AFTER_DAYS."""
        ref = _as_utc(now) or datetime.now(timezone.utc)
        verified_at = _as_utc(offer.verified_at)
        if verified_at is None:
            return True
        return (ref - verified_at) > timedelta(days=cls.STALE_AFTER_DAYS)

    async def mark_expired_offers(self, now: Optional[datetime] = None) -> int:
        """Flag any offers whose valid_until has passed as EXPIRED and inactive."""
        ref = _as_utc(now) or datetime.now(timezone.utc)
        res = await self.db.execute(
            select(Offer).where(
                and_(
                    Offer.valid_until.is_not(None),
                    Offer.valid_until < ref,
                    Offer.verification_status != VerificationStatus.EXPIRED,
                )
            )
        )
        offers = res.scalars().all()
        for o in offers:
            o.verification_status = VerificationStatus.EXPIRED
            o.is_active = False
        return len(offers)

    async def get_stale_offers(self, now: Optional[datetime] = None) -> list[Offer]:
        """Return active offers whose verification is strictly older than STALE_AFTER_DAYS or unverified."""
        ref = _as_utc(now) or datetime.now(timezone.utc)
        res = await self.db.execute(select(Offer).where(Offer.is_active == True))  # noqa: E712
        return [o for o in res.scalars().all() if self.is_offer_stale(o, now=ref)]

    async def downgrade_stale_verified_offers(self, now: Optional[datetime] = None) -> int:
        """Downgrade active VERIFIED offers older than STALE_AFTER_DAYS to UNVERIFIED."""
        ref = _as_utc(now) or datetime.now(timezone.utc)
        res = await self.db.execute(
            select(Offer).where(
                and_(
                    Offer.is_active == True,  # noqa: E712
                    Offer.verification_status == VerificationStatus.VERIFIED,
                )
            )
        )
        downgraded = 0
        for offer in res.scalars().all():
            if self.is_offer_stale(offer, now=ref):
                offer.verification_status = VerificationStatus.UNVERIFIED
                downgraded += 1
        return downgraded

    async def run_freshness_sweep(self, now: Optional[datetime] = None) -> dict[str, Any]:
        """Run full expiration + stale-downgrade audit sweep."""
        ref = _as_utc(now) or datetime.now(timezone.utc)
        expired_count = await self.mark_expired_offers(now=ref)
        downgraded_stale_count = await self.downgrade_stale_verified_offers(now=ref)
        stale_active = await self.get_stale_offers(now=ref)
        cutoff = ref - timedelta(days=self.STALE_AFTER_DAYS)
        return {
            "expired_count": expired_count,
            "downgraded_stale_count": downgraded_stale_count,
            "stale_active_count": len(stale_active),
            "cutoff_iso": cutoff.isoformat(),
        }

    async def find_potential_duplicates(
        self,
        title: str,
        bank_id: Optional[object] = None,
        merchant_id: Optional[object] = None,
    ) -> list[Offer]:
        """Detect existing active offers with matching bank/merchant and similar normalized title."""
        stmt = select(Offer).where(Offer.is_active == True)  # noqa: E712
        if bank_id:
            stmt = stmt.where(Offer.bank_id == bank_id)
        if merchant_id:
            stmt = stmt.where(Offer.merchant_id == merchant_id)

        res = await self.db.execute(stmt)
        candidates = res.scalars().all()
        needle_tokens = set(_TOKEN_RE.findall(title.lower()))
        duplicates: list[Offer] = []
        for c in candidates:
            cand_tokens = set(_TOKEN_RE.findall((c.title or "").lower()))
            if not needle_tokens or not cand_tokens:
                continue
            overlap = len(needle_tokens & cand_tokens) / max(len(needle_tokens | cand_tokens), 1)
            if overlap >= 0.6:
                duplicates.append(c)
        return duplicates
