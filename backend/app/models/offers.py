import enum
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional

from sqlalchemy import Boolean, DateTime, Enum as SAEnum, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.types import GUID, JSONType


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class OfferType(str, enum.Enum):
    INSTANT_DISCOUNT = "INSTANT_DISCOUNT"
    CASHBACK = "CASHBACK"
    REWARD_MULTIPLIER = "REWARD_MULTIPLIER"
    NO_COST_EMI = "NO_COST_EMI"
    REGULAR_EMI = "REGULAR_EMI"
    GIFT_CARD = "GIFT_CARD"
    COUPON_CODE = "COUPON_CODE"


class DiscountType(str, enum.Enum):
    PERCENTAGE = "PERCENTAGE"
    FLAT_AMOUNT = "FLAT_AMOUNT"


class VerificationStatus(str, enum.Enum):
    UNVERIFIED = "UNVERIFIED"
    VERIFIED = "VERIFIED"
    EXPIRED = "EXPIRED"
    FLAGGED = "FLAGGED"


class Offer(Base):
    __tablename__ = "offers"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    title: Mapped[str] = mapped_column(String(500), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)

    bank_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("banks.id"), nullable=True, index=True
    )
    merchant_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("merchants.id"), nullable=True, index=True
    )

    payment_method_types: Mapped[list] = mapped_column(
        JSONType, default=list, nullable=False,
        comment="List of PaymentMethodType enum values"
    )
    eligible_card_product_ids: Mapped[list] = mapped_column(
        JSONType, default=list, nullable=False,
        comment="List of card_product UUIDs (empty = all)"
    )

    offer_type: Mapped[OfferType] = mapped_column(
        SAEnum(OfferType, name="offer_type"), nullable=False, index=True
    )
    discount_type: Mapped[DiscountType] = mapped_column(
        SAEnum(DiscountType, name="discount_type"), nullable=False
    )
    discount_value: Mapped[Decimal] = mapped_column(Numeric(8, 4), nullable=False)
    max_discount_amount: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2), nullable=True)
    min_transaction_amount: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2), nullable=True)

    applicable_categories: Mapped[list] = mapped_column(
        JSONType, default=list, nullable=False,
        comment="List of merchant_category codes (empty = all)"
    )
    exclusions: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    valid_from: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    valid_until: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)

    coupon_code: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    redemption_limit_per_user: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    terms_and_conditions: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    source_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_conditional: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    verification_status: Mapped[VerificationStatus] = mapped_column(
        SAEnum(VerificationStatus, name="offer_verification_status"),
        default=VerificationStatus.UNVERIFIED,
        nullable=False,
        index=True,
    )
    verified_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    verified_by_admin_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("users.id"), nullable=True
    )

    is_user_submitted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    submitted_by_user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("users.id"), nullable=True
    )

    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    bank: Mapped[Optional["Bank"]] = relationship("Bank", foreign_keys=[bank_id])  # type: ignore[name-defined]  # noqa: F821
    merchant: Mapped[Optional["Merchant"]] = relationship("Merchant", foreign_keys=[merchant_id])  # type: ignore[name-defined]  # noqa: F821
    eligibility_rules: Mapped[list["OfferEligibility"]] = relationship(
        "OfferEligibility", back_populates="offer", lazy="select"
    )
    condition_items: Mapped[list["OfferCondition"]] = relationship(
        "OfferCondition", back_populates="offer", lazy="select"
    )
    verification_records: Mapped[list["VerificationRecord"]] = relationship(
        "VerificationRecord", back_populates="offer", lazy="select"
    )

    def __repr__(self) -> str:
        return f"<Offer title={self.title!r} type={self.offer_type}>"


class OfferEligibility(Base):
    __tablename__ = "offer_eligibility"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    offer_id: Mapped[uuid.UUID] = mapped_column(GUID, ForeignKey("offers.id"), nullable=False, index=True)
    card_product_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("card_products.id"), nullable=True
    )
    payment_method_type: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    network: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    min_age: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    offer: Mapped["Offer"] = relationship("Offer", back_populates="eligibility_rules")


class OfferCondition(Base):
    __tablename__ = "offer_conditions"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    offer_id: Mapped[uuid.UUID] = mapped_column(GUID, ForeignKey("offers.id"), nullable=False, index=True)
    condition_type: Mapped[str] = mapped_column(String(80), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    is_exclusion: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    offer: Mapped["Offer"] = relationship("Offer", back_populates="condition_items")


class VerificationRecord(Base):
    __tablename__ = "verification_records"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    offer_id: Mapped[uuid.UUID] = mapped_column(GUID, ForeignKey("offers.id"), nullable=False, index=True)
    admin_user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("users.id"), nullable=True
    )
    status: Mapped[VerificationStatus] = mapped_column(
        SAEnum(VerificationStatus, name="verification_record_status"), nullable=False
    )
    source_checked_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    checked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    offer: Mapped["Offer"] = relationship("Offer", back_populates="verification_records")
