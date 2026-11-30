import uuid
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Optional

from sqlalchemy import Date, DateTime, ForeignKey, Integer, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.types import GUID


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class UserTransaction(Base):
    __tablename__ = "user_transactions"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(GUID, ForeignKey("users.id"), nullable=False, index=True)
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    merchant_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("merchants.id"), nullable=True
    )
    merchant_name_raw: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    payment_method_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("payment_methods.id"), nullable=True
    )
    category_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("merchant_categories.id"), nullable=True
    )
    cashback_earned: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"), nullable=False)
    reward_points_earned: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    discount_received: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"), nullable=False)
    transaction_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    user: Mapped["User"] = relationship("User", back_populates="transactions")  # type: ignore[name-defined]  # noqa: F821
    merchant: Mapped[Optional["Merchant"]] = relationship("Merchant")  # type: ignore[name-defined]  # noqa: F821
    payment_method: Mapped[Optional["PaymentMethod"]] = relationship("PaymentMethod")  # type: ignore[name-defined]  # noqa: F821

    def __repr__(self) -> str:
        return f"<UserTransaction amount={self.amount} at={self.transaction_at}>"


class SavingsRecord(Base):
    __tablename__ = "savings_records"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(GUID, ForeignKey("users.id"), nullable=False, index=True)
    period_month: Mapped[date] = mapped_column(Date, nullable=False)
    total_spent: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"), nullable=False)
    total_cashback: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"), nullable=False)
    total_rewards_value: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"), nullable=False)
    total_discounts: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"), nullable=False)
    missed_savings_estimate: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), default=Decimal("0"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    user: Mapped["User"] = relationship("User")  # type: ignore[name-defined]  # noqa: F821

    def __repr__(self) -> str:
        return f"<SavingsRecord user={self.user_id} period={self.period_month}>"
