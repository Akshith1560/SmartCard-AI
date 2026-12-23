"""
SmartCard AI — Database Models for Features 105–134
===================================================
Covers Unified Payment Records Vault, Mandate Transparency, Provider & Integration Health,
Product Catalog & Regional Price History, Cash & Digital Spending Bridge,
Shared Household Purchase Planner, and Offer Conflict Resolution.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, Numeric, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.types import GUID, JSONType


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class PaymentRecordVaultItem(Base):
    """Searchable archive for receipts, GST invoices, payment confirmations & promo evidence (106, 109)."""
    __tablename__ = "payment_records_vault"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(GUID, ForeignKey("users.id"), nullable=False, index=True)
    record_type: Mapped[str] = mapped_column(String(40), default="RECEIPT", nullable=False)  # INVOICE, RECEIPT, CONFIRMATION, PROMO_EVIDENCE
    merchant_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    transaction_ref: Mapped[Optional[str]] = mapped_column(String(120), nullable=True, index=True)
    payment_rail: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    subtotal_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0.00"), nullable=False)
    tax_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0.00"), nullable=False)
    discount_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0.00"), nullable=False)
    extra_fees: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0.00"), nullable=False)
    total_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    extracted_items: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    tags: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    raw_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class PaymentMandate(Base):
    """Recurring payment mandate registry & cancellation transparency (Feature 115)."""
    __tablename__ = "payment_mandates"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(GUID, ForeignKey("users.id"), nullable=False, index=True)
    merchant_name: Mapped[str] = mapped_column(String(255), nullable=False)
    mandate_ref: Mapped[str] = mapped_column(String(120), nullable=False)
    rail: Mapped[str] = mapped_column(String(60), nullable=False)  # UPI_AUTOPAY, ENACH, CARD_SI
    amount_limit: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    frequency: Mapped[str] = mapped_column(String(40), default="MONTHLY", nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="ACTIVE", nullable=False)  # ACTIVE, PAUSED, CANCELLED
    next_debit_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    auto_renew: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    conditions: Mapped[str] = mapped_column(Text, nullable=False)
    cancellation_steps: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    source_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class ProviderHealthStatus(Base):
    """Payment provider network health & platform integration telemetry (Features 113, 133)."""
    __tablename__ = "provider_health_statuses"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    provider_name: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    provider_type: Mapped[str] = mapped_column(String(50), nullable=False)  # PAYMENT_RAIL, ISSUING_BANK, AGGREGATOR, INTERNAL_SERVICE
    status: Mapped[str] = mapped_column(String(30), default="OPERATIONAL", nullable=False)  # OPERATIONAL, DEGRADED, OUTAGE
    latency_ms: Mapped[int] = mapped_column(Integer, default=120, nullable=False)
    success_rate_pct: Mapped[Decimal] = mapped_column(Numeric(5, 2), default=Decimal("99.90"), nullable=False)
    incident_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    stale_data_flag: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    error_count_24h: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    last_checked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class ProductCatalogItem(Base):
    """Canonical product identities & unit specifications (Features 117, 118, 121, 122)."""
    __tablename__ = "product_catalog_items"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    sku: Mapped[str] = mapped_column(String(120), nullable=False, unique=True, index=True)
    product_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    brand: Mapped[str] = mapped_column(String(120), nullable=False)
    category: Mapped[str] = mapped_column(String(80), nullable=False)
    specs: Mapped[dict] = mapped_column(JSONType, default=dict, nullable=False)
    unit_quantity: Mapped[Decimal] = mapped_column(Numeric(12, 3), default=Decimal("1.000"), nullable=False)
    unit_type: Mapped[str] = mapped_column(String(30), default="unit", nullable=False)  # g, kg, ml, l, unit, pack
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class PriceHistoryRecord(Base):
    """Merchant/regional product listings & historical price points (Features 118, 121, 122)."""
    __tablename__ = "price_history_records"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    product_id: Mapped[uuid.UUID] = mapped_column(GUID, ForeignKey("product_catalog_items.id"), nullable=False, index=True)
    merchant_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    region: Mapped[str] = mapped_column(String(80), default="PAN_INDIA", nullable=False)
    listed_price: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    mrp: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    delivery_fee: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0.00"), nullable=False)
    avg_30d_price: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    low_90d_price: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    is_verified_listing: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    product_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class CashExpenseRecord(Base):
    """Manual cash purchases tracked alongside digital transactions (Feature 124)."""
    __tablename__ = "cash_expense_records"
    __table_args__ = (
        UniqueConstraint("user_id", "idempotency_key", name="uq_cash_expense_user_idempotency"),
    )

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(GUID, ForeignKey("users.id"), nullable=False, index=True)
    merchant_name: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(80), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    idempotency_key: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    missed_digital_benefit_hint: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    spent_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class HouseholdGroup(Base):
    """Consent-explicit shared household workspace (Feature 125)."""
    __tablename__ = "household_groups"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    owner_user_id: Mapped[uuid.UUID] = mapped_column(GUID, ForeignKey("users.id"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    invite_code: Mapped[str] = mapped_column(String(40), nullable=False, unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class HouseholdMember(Base):
    """Consenting member inside a shared household planner (Feature 125)."""
    __tablename__ = "household_members"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    household_id: Mapped[uuid.UUID] = mapped_column(GUID, ForeignKey("household_groups.id"), nullable=False, index=True)
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(GUID, ForeignKey("users.id"), nullable=True)
    display_name: Mapped[str] = mapped_column(String(120), nullable=False)
    role: Mapped[str] = mapped_column(String(40), default="MEMBER", nullable=False)
    preferred_payment_summary: Mapped[str] = mapped_column(String(255), default="UPI / Debit Card", nullable=False)
    consent_share_plans: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class HouseholdPlannedPurchase(Base):
    """Planned shared household purchase & optimal member payer assignment (Feature 125)."""
    __tablename__ = "household_planned_purchases"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    household_id: Mapped[uuid.UUID] = mapped_column(GUID, ForeignKey("household_groups.id"), nullable=False, index=True)
    item_name: Mapped[str] = mapped_column(String(255), nullable=False)
    target_merchant: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(80), default="ECOMMERCE", nullable=False)
    estimated_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    assigned_member_name: Mapped[str] = mapped_column(String(120), nullable=False)
    recommended_rail: Mapped[str] = mapped_column(String(255), nullable=False)
    estimated_savings: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="PLANNED", nullable=False)  # PLANNED, COMPLETED
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class OfferConflictRecord(Base):
    """Conflicting offer claims detected across sources & routed for verification (Feature 131)."""
    __tablename__ = "offer_conflicts"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    offer_id: Mapped[Optional[uuid.UUID]] = mapped_column(GUID, ForeignKey("offers.id"), nullable=True, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    source_a_name: Mapped[str] = mapped_column(String(120), nullable=False)
    source_a_claim: Mapped[str] = mapped_column(Text, nullable=False)
    source_b_name: Mapped[str] = mapped_column(String(120), nullable=False)
    source_b_claim: Mapped[str] = mapped_column(Text, nullable=False)
    severity: Mapped[str] = mapped_column(String(20), default="MEDIUM", nullable=False)  # LOW, MEDIUM, HIGH
    status: Mapped[str] = mapped_column(String(30), default="UNRESOLVED", nullable=False)  # UNRESOLVED, ROUTED_FOR_REVIEW, RESOLVED
    resolution_note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    resolved_by: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
