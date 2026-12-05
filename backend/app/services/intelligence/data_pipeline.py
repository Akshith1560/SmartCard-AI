"""
SmartCard AI — Financial Data Engineering & Source Provenance Pipeline
======================================================================
Implements Section 7 source hierarchy, completeness auditing, and human-in-the-loop
review workflows so uncertain or secondary financial rules never silently enter production.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Optional
from urllib.parse import urlparse
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.ai_ecosystem import FinancialDataReviewItem
from app.models.banks import CardProduct
from app.models.offers import Offer, VerificationStatus

SOURCE_TIER_HIERARCHY = [
    ("TIER_1_OFFICIAL_BANK", 1, "Official Bank / Issuer Website"),
    ("TIER_2_OFFICIAL_TC", 2, "Official Card Terms & Conditions PDF"),
    ("TIER_3_BANK_ANNOUNCEMENT", 3, "Official Bank Press / Circular Announcement"),
    ("TIER_4_AUTHORIZED_PROVIDER", 4, "Authorized Financial Data Provider"),
    ("TIER_5_SECONDARY", 5, "Secondary / Community Source (Requires Human Review)"),
]


OFFICIAL_BANK_DOMAINS = (
    "hdfcbank.com",
    "sbicard.com",
    "sbi.co.in",
    "icicibank.com",
    "axisbank.com",
    "kotak.com",
    "yesbank.in",
    "indusind.com",
    "rblbank.com",
    "idfcfirstbank.com",
    "federalbank.co.in",
    "aubank.in",
    "sc.com",
    "citibank.co.in",
    "americanexpress.com",
    "hsbc.co.in",
    "npci.org.in",
    "rbi.org.in",
)

AUTHORIZED_PROVIDER_DOMAINS = (
    "amazon.in",
    "flipkart.com",
    "swiggy.com",
    "zomato.com",
    "croma.com",
)


def _matches_domain(hostname: str, allowlist: tuple[str, ...]) -> bool:
    """Match an exact domain or any subdomain of an allowlisted domain."""
    return any(hostname == dom or hostname.endswith(f".{dom}") for dom in allowlist)


class FinancialDataPipeline:
    """Validates source provenance and manages human review escalation."""

    def __init__(self, db: AsyncSession):
        self.db = db

    @staticmethod
    def classify_source_tier(source_url: Optional[str]) -> str:
        if not source_url or not isinstance(source_url, str):
            return "TIER_5_SECONDARY"
        raw = source_url.strip()
        if not raw:
            return "TIER_5_SECONDARY"

        try:
            parsed = urlparse(raw)
        except ValueError:
            return "TIER_5_SECONDARY"

        if parsed.scheme.lower() != "https":
            return "TIER_5_SECONDARY"

        hostname = (parsed.hostname or "").lower().rstrip(".")
        if not hostname:
            return "TIER_5_SECONDARY"

        if _matches_domain(hostname, OFFICIAL_BANK_DOMAINS):
            path_low = (parsed.path or "").lower()
            if path_low.endswith(".pdf") or "/terms" in path_low or "/mitc" in path_low:
                return "TIER_2_OFFICIAL_TC"
            return "TIER_1_OFFICIAL_BANK"

        if _matches_domain(hostname, AUTHORIZED_PROVIDER_DOMAINS):
            return "TIER_4_AUTHORIZED_PROVIDER"

        return "TIER_5_SECONDARY"

    async def list_cards_with_provenance(self, limit: int = 50) -> list[dict[str, Any]]:
        res = await self.db.execute(
            select(CardProduct).options(selectinload(CardProduct.bank)).order_by(CardProduct.name).limit(limit)
        )
        cards = res.scalars().all()
        return [
            {
                "id": str(c.id),
                "name": c.name,
                "bank_name": c.bank.name if c.bank else None,
                "network": c.network.value,
                "annual_fee": float(c.annual_fee),
                "joining_fee": float(c.joining_fee),
                "reward_type": c.reward_type.value,
                "reward_rate": float(c.reward_rate),
                "reward_point_value": float(c.reward_point_value),
                "reward_cap_monthly": float(c.reward_cap_monthly) if c.reward_cap_monthly is not None else None,
                "fx_markup_pct": float(c.fx_markup_pct),
                "source_tier": c.source_tier,
                "source_url": c.source_url,
                "effective_from": c.effective_from.isoformat() if c.effective_from else None,
                "effective_until": c.effective_until.isoformat() if c.effective_until else None,
                "verified_at": c.verified_at.isoformat() if c.verified_at else None,
                "data_confidence_status": c.data_confidence_status,
            }
            for c in cards
        ]

    async def audit_catalog_quality(self) -> dict[str, Any]:
        cards = (await self.db.execute(select(CardProduct))).scalars().all()
        offers = (await self.db.execute(select(Offer))).scalars().all()
        pending_reviews = (
            await self.db.execute(
                select(func.count(FinancialDataReviewItem.id)).where(FinancialDataReviewItem.status == "PENDING")
            )
        ).scalar() or 0

        missing_source_cards = [c.name for c in cards if not c.source_url]
        missing_cap_cards = [c.name for c in cards if c.reward_cap_monthly is None]
        unverified_offers = [o.title for o in offers if o.verification_status == VerificationStatus.UNVERIFIED]

        total_checks = max(len(cards) + len(offers), 1)
        issues = len(missing_source_cards) + len(unverified_offers)
        health_pct = round(max(0.0, 100.0 * (1.0 - (issues / (total_checks * 1.0)))), 1)

        return {
            "total_cards": len(cards),
            "total_offers": len(offers),
            "cards_missing_source_url": len(missing_source_cards),
            "cards_without_monthly_cap": len(missing_cap_cards),
            "unverified_offers_count": len(unverified_offers),
            "pending_review_items": pending_reviews,
            "sample_missing_source_cards": missing_source_cards[:8],
            "sample_unverified_offers": unverified_offers[:8],
            "health_score_pct": health_pct,
        }

    async def enqueue_review(
        self,
        entity_type: str,
        entity_label: str,
        source_tier: str,
        conflict_reason: str,
        candidate_payload: dict[str, Any],
        entity_id: Optional[UUID] = None,
        source_url: Optional[str] = None,
    ) -> FinancialDataReviewItem:
        item = FinancialDataReviewItem(
            entity_type=entity_type,
            entity_id=entity_id,
            entity_label=entity_label,
            source_tier=source_tier,
            source_url=source_url,
            candidate_payload=candidate_payload,
            conflict_reason=conflict_reason,
            confidence_status="NEEDS_HUMAN_REVIEW",
            status="PENDING",
        )
        self.db.add(item)
        await self.db.flush()
        return item

    async def list_review_items(self, status_filter: Optional[str] = None) -> list[FinancialDataReviewItem]:
        stmt = select(FinancialDataReviewItem).order_by(FinancialDataReviewItem.created_at.desc())
        if status_filter:
            stmt = stmt.where(FinancialDataReviewItem.status == status_filter.upper())
        res = await self.db.execute(stmt)
        return list(res.scalars().all())

    async def resolve_review(
        self,
        item_id: UUID,
        decision: str,
        reviewer_id: UUID,
        notes: Optional[str] = None,
    ) -> Optional[FinancialDataReviewItem]:
        res = await self.db.execute(select(FinancialDataReviewItem).where(FinancialDataReviewItem.id == item_id))
        item = res.scalar_one_or_none()
        if not item:
            return None

        now = datetime.now(timezone.utc)
        item.status = decision.upper()
        item.reviewer_id = reviewer_id
        item.reviewer_notes = notes
        item.reviewed_at = now
        if item.status == "APPROVED":
            item.confidence_status = "VERIFIED"
            if item.entity_type == "CARD_PRODUCT" and item.entity_id:
                card_res = await self.db.execute(select(CardProduct).where(CardProduct.id == item.entity_id))
                card = card_res.scalar_one_or_none()
                if card:
                    card.data_confidence_status = "VERIFIED"
                    card.verified_at = now
                    if item.source_url:
                        card.source_url = item.source_url
                        card.source_tier = item.source_tier
        await self.db.flush()
        return item
