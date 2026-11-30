import enum
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional

from sqlalchemy import Boolean, DateTime, Enum as SAEnum, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.types import GUID


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class PaymentMethodType(str, enum.Enum):
    CREDIT_CARD = "CREDIT_CARD"
    DEBIT_CARD = "DEBIT_CARD"
    UPI = "UPI"
    NET_BANKING = "NET_BANKING"
    WALLET = "WALLET"


class CardNetwork(str, enum.Enum):
    VISA = "VISA"
    MASTERCARD = "MASTERCARD"
    RUPAY = "RUPAY"
    AMEX = "AMEX"
    DINERS = "DINERS"
    OTHER = "OTHER"


class PaymentMethod(Base):
    """
    Stores user payment method metadata.
    NEVER stores: CVV, PIN, full card number, OTP.
    Only last 4 digits are stored (masked).
    """
    __tablename__ = "payment_methods"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(GUID, ForeignKey("users.id"), nullable=False, index=True)
    type: Mapped[PaymentMethodType] = mapped_column(
        SAEnum(PaymentMethodType, name="payment_method_type"), nullable=False
    )
    nickname: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    bank_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("banks.id"), nullable=True, index=True
    )
    card_product_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("card_products.id"), nullable=True, index=True
    )
    last4: Mapped[Optional[str]] = mapped_column(String(4), nullable=True)
    network: Mapped[Optional[CardNetwork]] = mapped_column(
        SAEnum(CardNetwork, name="payment_card_network"), nullable=True
    )
    annual_spend_ytd: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"), nullable=False)
    reward_points_balance: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    billing_cycle_day: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    renewal_date: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    user: Mapped["User"] = relationship("User", back_populates="payment_methods")  # type: ignore[name-defined]  # noqa: F821
    bank: Mapped[Optional["Bank"]] = relationship("Bank", back_populates="payment_methods")  # type: ignore[name-defined]  # noqa: F821
    card_product: Mapped[Optional["CardProduct"]] = relationship(  # type: ignore[name-defined]  # noqa: F821
        "CardProduct", back_populates="payment_methods"
    )

    def __repr__(self) -> str:
        return f"<PaymentMethod type={self.type} last4={self.last4}>"
