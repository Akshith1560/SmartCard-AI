import enum
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional

from sqlalchemy import (
    Boolean, DateTime, Enum as SAEnum, ForeignKey,
    Integer, Numeric, String, Text
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.types import GUID, JSONType


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class CardCategory(str, enum.Enum):
    BASIC = "BASIC"
    STANDARD = "STANDARD"
    PREMIUM = "PREMIUM"
    SUPER_PREMIUM = "SUPER_PREMIUM"
    BUSINESS = "BUSINESS"


class CardNetwork(str, enum.Enum):
    VISA = "VISA"
    MASTERCARD = "MASTERCARD"
    RUPAY = "RUPAY"
    AMEX = "AMEX"
    DINERS = "DINERS"
    OTHER = "OTHER"


class RewardType(str, enum.Enum):
    POINTS = "POINTS"
    CASHBACK = "CASHBACK"
    MILES = "MILES"


class Bank(Base):
    __tablename__ = "banks"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    short_name: Mapped[str] = mapped_column(String(50), nullable=False)
    logo_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    website_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    card_products: Mapped[list["CardProduct"]] = relationship(
        "CardProduct", back_populates="bank", lazy="select"
    )
    payment_methods: Mapped[list["PaymentMethod"]] = relationship(  # type: ignore[name-defined]  # noqa: F821
        "PaymentMethod", back_populates="bank", lazy="select"
    )
    reward_programmes: Mapped[list["RewardProgramme"]] = relationship(
        "RewardProgramme", back_populates="bank", lazy="select"
    )

    def __repr__(self) -> str:
        return f"<Bank name={self.name}>"


class CardProduct(Base):
    __tablename__ = "card_products"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    bank_id: Mapped[uuid.UUID] = mapped_column(GUID, ForeignKey("banks.id"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[CardCategory] = mapped_column(SAEnum(CardCategory, name="card_category"), nullable=False)
    network: Mapped[CardNetwork] = mapped_column(SAEnum(CardNetwork, name="card_network"), nullable=False)

    annual_fee: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0"), nullable=False)
    joining_fee: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0"), nullable=False)
    annual_fee_waiver_spend: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2), nullable=True)

    reward_type: Mapped[RewardType] = mapped_column(
        SAEnum(RewardType, name="reward_type"), nullable=False, default=RewardType.POINTS
    )
    reward_rate: Mapped[Decimal] = mapped_column(
        Numeric(8, 4), default=Decimal("1.0"), nullable=False,
        comment="Points per 100 INR, or cashback percentage"
    )
    reward_cap_monthly: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2), nullable=True)
    reward_point_value: Mapped[Decimal] = mapped_column(
        Numeric(8, 4), default=Decimal("0.25"), nullable=False
    )
    reward_expiry_months: Mapped[Optional[int]] = mapped_column(Integer, default=24, nullable=True)
    redemption_restrictions: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    fuel_surcharge_waiver: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    min_income_required: Mapped[Optional[Decimal]] = mapped_column(Numeric(14, 2), nullable=True)
    age_min: Mapped[Optional[int]] = mapped_column(Integer, default=21, nullable=True)
    age_max: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    is_lifetime_free: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    # Section 7 Financial Data Provenance & International Fields
    effective_from: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    effective_until: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    source_tier: Mapped[str] = mapped_column(
        String(40), default="TIER_1_OFFICIAL_BANK", server_default="TIER_1_OFFICIAL_BANK", nullable=False
    )
    source_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    verified_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    data_confidence_status: Mapped[str] = mapped_column(
        String(30), default="VERIFIED", server_default="VERIFIED", nullable=False
    )
    fx_markup_pct: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), default=Decimal("3.50"), server_default="3.50", nullable=False
    )
    foreign_txn_fee_note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    bank: Mapped["Bank"] = relationship("Bank", back_populates="card_products")
    benefits: Mapped[list["CardBenefit"]] = relationship(
        "CardBenefit", back_populates="card_product", lazy="select"
    )
    payment_methods: Mapped[list["PaymentMethod"]] = relationship(  # type: ignore[name-defined]  # noqa: F821
        "PaymentMethod", back_populates="card_product", lazy="select"
    )

    def __repr__(self) -> str:
        return f"<CardProduct name={self.name} bank={self.bank_id}>"


class CardBenefit(Base):
    __tablename__ = "card_benefits"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    card_product_id: Mapped[uuid.UUID] = mapped_column(
        GUID, ForeignKey("card_products.id"), nullable=False, index=True
    )
    benefit_type: Mapped[str] = mapped_column(String(80), nullable=False)
    category_code: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    multiplier: Mapped[Decimal] = mapped_column(Numeric(6, 2), default=Decimal("1.0"), nullable=False)
    monthly_cap: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2), nullable=True)

    card_product: Mapped["CardProduct"] = relationship("CardProduct", back_populates="benefits")


class RewardProgramme(Base):
    __tablename__ = "reward_programmes"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    bank_id: Mapped[uuid.UUID] = mapped_column(GUID, ForeignKey("banks.id"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    point_currency_name: Mapped[str] = mapped_column(String(100), default="Reward Points", nullable=False)
    expiry_months: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    min_redemption_points: Mapped[int] = mapped_column(Integer, default=500, nullable=False)
    redemption_fee_inr: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("99"), nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    bank: Mapped["Bank"] = relationship("Bank", back_populates="reward_programmes")
    valuations: Mapped[list["RewardValuation"]] = relationship(
        "RewardValuation", back_populates="programme", lazy="select"
    )


class RewardValuation(Base):
    __tablename__ = "reward_valuations"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    programme_id: Mapped[uuid.UUID] = mapped_column(
        GUID, ForeignKey("reward_programmes.id"), nullable=False, index=True
    )
    redemption_mode: Mapped[str] = mapped_column(String(100), nullable=False)
    inr_per_point: Mapped[Decimal] = mapped_column(Numeric(8, 4), nullable=False)
    realisability_factor: Mapped[Decimal] = mapped_column(
        Numeric(4, 2), default=Decimal("0.85"), nullable=False
    )
    limitations: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    verified_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    programme: Mapped["RewardProgramme"] = relationship("RewardProgramme", back_populates="valuations")
