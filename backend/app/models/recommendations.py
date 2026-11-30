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


class ConfidenceLevel(str, enum.Enum):
    HIGH = "HIGH"
    MEDIUM = "MEDIUM"
    LOW = "LOW"
    INSUFFICIENT_DATA = "INSUFFICIENT_DATA"


class PurchaseQuery(Base):
    __tablename__ = "purchase_queries"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("users.id"), nullable=True, index=True
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    merchant_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("merchants.id"), nullable=True, index=True
    )
    merchant_name_raw: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    category_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("merchant_categories.id"), nullable=True
    )
    category_name_raw: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    product_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    coupon_code_provided: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    query_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    user: Mapped[Optional["User"]] = relationship("User", foreign_keys=[user_id])  # type: ignore[name-defined]  # noqa: F821
    merchant: Mapped[Optional["Merchant"]] = relationship("Merchant", foreign_keys=[merchant_id])  # type: ignore[name-defined]  # noqa: F821
    recommendations: Mapped[list["Recommendation"]] = relationship(
        "Recommendation", back_populates="query", lazy="select"
    )

    def __repr__(self) -> str:
        return f"<PurchaseQuery amount={self.amount} at={self.query_at}>"


class Recommendation(Base):
    __tablename__ = "recommendations"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    query_id: Mapped[uuid.UUID] = mapped_column(
        GUID, ForeignKey("purchase_queries.id"), nullable=False, index=True
    )
    payment_method_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("payment_methods.id"), nullable=True
    )
    offer_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("offers.id"), nullable=True
    )
    rank: Mapped[int] = mapped_column(Integer, nullable=False, default=1)

    instant_discount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"), nullable=False)
    cashback_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"), nullable=False)
    reward_points_earned: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    reward_monetary_value: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"), nullable=False)
    processing_fee: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"), nullable=False)
    convenience_fee: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"), nullable=False)
    gst_on_charges: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"), nullable=False)
    emi_interest: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"), nullable=False)

    net_benefit: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    final_payable_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    effective_benefit_pct: Mapped[Decimal] = mapped_column(Numeric(8, 4), nullable=False)

    confidence_level: Mapped[ConfidenceLevel] = mapped_column(
        SAEnum(ConfidenceLevel, name="confidence_level"),
        default=ConfidenceLevel.MEDIUM,
        nullable=False,
    )
    explanation: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    conditions: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    is_recommended: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    query: Mapped["PurchaseQuery"] = relationship("PurchaseQuery", back_populates="recommendations")
    payment_method: Mapped[Optional["PaymentMethod"]] = relationship(  # type: ignore[name-defined]  # noqa: F821
        "PaymentMethod", foreign_keys=[payment_method_id]
    )
    offer: Mapped[Optional["Offer"]] = relationship("Offer", foreign_keys=[offer_id])  # type: ignore[name-defined]  # noqa: F821
    calculations: Mapped[list["RecommendationCalculation"]] = relationship(
        "RecommendationCalculation", back_populates="recommendation", lazy="select"
    )

    def __repr__(self) -> str:
        return f"<Recommendation rank={self.rank} net_benefit={self.net_benefit}>"


class RecommendationCalculation(Base):
    __tablename__ = "recommendation_calculations"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    recommendation_id: Mapped[uuid.UUID] = mapped_column(
        GUID, ForeignKey("recommendations.id"), nullable=False, index=True
    )
    step_order: Mapped[int] = mapped_column(Integer, nullable=False)
    step_name: Mapped[str] = mapped_column(String(120), nullable=False)
    amount_inr: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    formula_note: Mapped[str] = mapped_column(Text, nullable=False)

    recommendation: Mapped["Recommendation"] = relationship("Recommendation", back_populates="calculations")
