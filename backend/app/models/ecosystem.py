"""
SmartCard AI — Database Models for Features 71–104
===================================================
Covers merchant payment acceptance, benefit change history, promo calendar,
loyalty programmes, universal shopping passport, scoped API grants,
receipt reconciliation / disputes, and recommendation bias audit logs.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.types import GUID, JSONType


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class MerchantPaymentAcceptance(Base):
    """Verified acceptance rules per merchant across payment rails (Features 71, 72, 86, 87)."""
    __tablename__ = "merchant_payment_acceptance"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    merchant_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("merchants.id"), nullable=True, index=True
    )
    merchant_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    accepts_upi: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    accepts_rupay_upi: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    accepts_visa: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    accepts_mastercard: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    accepts_amex: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    accepts_diners: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    accepts_net_banking: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    accepts_wallets: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    accepts_emi: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    supports_split_tender: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    intl_dcc_risk: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    standard_delivery_fee: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0.00"), nullable=False)
    free_delivery_threshold: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 2), nullable=True)
    platform_fee: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0.00"), nullable=False)
    card_convenience_fee_pct: Mapped[Decimal] = mapped_column(Numeric(6, 3), default=Decimal("0.000"), nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    source_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    verified_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class BenefitChangeLog(Base):
    """Historical log of reward devaluations, fee changes & offer shifts (Features 77, 84)."""
    __tablename__ = "benefit_change_logs"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    bank_id: Mapped[Optional[uuid.UUID]] = mapped_column(GUID, ForeignKey("banks.id"), nullable=True, index=True)
    card_product_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("card_products.id"), nullable=True, index=True
    )
    entity_name: Mapped[str] = mapped_column(String(255), nullable=False)
    change_type: Mapped[str] = mapped_column(String(80), nullable=False)  # DEVALUATION, CAP_REDUCTION, FEE_CHANGE, BENEFIT_ADD
    severity: Mapped[str] = mapped_column(String(30), default="MEDIUM", nullable=False)  # LOW, MEDIUM, HIGH
    previous_value: Mapped[str] = mapped_column(String(255), nullable=False)
    new_value: Mapped[str] = mapped_column(String(255), nullable=False)
    impact_summary: Mapped[str] = mapped_column(Text, nullable=False)
    effective_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    source_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class PromoCalendarEvent(Base):
    """Verified promotional periods, bank sale windows & cap resets (Feature 80)."""
    __tablename__ = "promo_calendar_events"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    event_type: Mapped[str] = mapped_column(String(60), nullable=False)  # BANK_SALE, CAP_RESET, OFFER_EXPIRY, DINING_WEEKEND
    merchant_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    bank_short_name: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    estimated_benefit_hint: Mapped[str] = mapped_column(String(255), nullable=False)
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    source_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class LoyaltyProgramme(Base):
    """Merchant & cross-brand loyalty schemes (Features 91, 99, 101)."""
    __tablename__ = "loyalty_programmes"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    merchant_name: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(80), nullable=False)
    annual_cost_inr: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0.00"), nullable=False)
    key_perks: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    delivery_waiver: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    earn_rate_pct: Mapped[Decimal] = mapped_column(Numeric(6, 2), default=Decimal("0.00"), nullable=False)
    compatible_with_bank_offers: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    overlap_notes: Mapped[str] = mapped_column(Text, nullable=False)
    source_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class ShoppingPassport(Base):
    """User-controlled Universal Shopping Passport (Feature 99)."""
    __tablename__ = "shopping_passports"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(GUID, ForeignKey("users.id"), unique=True, nullable=False)
    preferred_rails: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    loyalty_memberships: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    preferred_currency: Mapped[str] = mapped_column(String(10), default="INR", nullable=False)
    share_payment_preferences: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    share_loyalty_status: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    share_eligible_offer_tags: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    passport_handle: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class ApiAccessGrant(Base):
    """Permission-controlled tokens for Merchant & Personal Intelligence APIs (Features 100, 103)."""
    __tablename__ = "api_access_grants"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(GUID, ForeignKey("users.id"), nullable=True, index=True)
    grant_type: Mapped[str] = mapped_column(String(30), nullable=False)  # PERSONAL | MERCHANT
    app_name: Mapped[str] = mapped_column(String(255), nullable=False)
    allowed_domain: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    scopes: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    token_prefix: Mapped[str] = mapped_column(String(16), nullable=False)
    token_hash: Mapped[str] = mapped_column(String(128), unique=True, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    last_used_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class ReceiptReconciliation(Base):
    """Receipt reconciliation & benefit dispute records (Features 88, 95)."""
    __tablename__ = "receipt_reconciliations"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(GUID, ForeignKey("users.id"), nullable=True, index=True)
    merchant_name: Mapped[str] = mapped_column(String(255), nullable=False)
    payment_method_label: Mapped[str] = mapped_column(String(255), nullable=False)
    purchase_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    expected_benefit: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    actual_benefit_applied: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    discrepancy_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False)  # MATCHED, SHORTFALL, REVIEW_NEEDED
    raw_receipt_excerpt: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    findings: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    dispute_draft: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class RecommendationBiasAudit(Base):
    """Immutable audit verifying affiliate/commercial rules never bias rankings (Feature 97)."""
    __tablename__ = "recommendation_bias_audits"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    query_id: Mapped[Optional[uuid.UUID]] = mapped_column(GUID, ForeignKey("purchase_queries.id"), nullable=True)
    top_option_label: Mapped[str] = mapped_column(String(255), nullable=False)
    top_net_benefit: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    runner_up_net_benefit: Mapped[Optional[Decimal]] = mapped_column(Numeric(14, 2), nullable=True)
    strictly_benefit_ordered: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    commercial_override_detected: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    audit_note: Mapped[str] = mapped_column(Text, nullable=False)
    audited_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
