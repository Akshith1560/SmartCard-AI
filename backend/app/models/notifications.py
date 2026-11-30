import enum
import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import Boolean, DateTime, Enum as SAEnum, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.types import GUID


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class NotificationType(str, enum.Enum):
    OFFER_EXPIRY = "OFFER_EXPIRY"
    REWARD_EXPIRY = "REWARD_EXPIRY"
    ANNUAL_FEE_DUE = "ANNUAL_FEE_DUE"
    FEE_WAIVER_MILESTONE = "FEE_WAIVER_MILESTONE"
    PAYMENT_DUE = "PAYMENT_DUE"
    MISSED_SAVINGS = "MISSED_SAVINGS"
    SYSTEM = "SYSTEM"


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(GUID, ForeignKey("users.id"), nullable=False, index=True)
    type: Mapped[NotificationType] = mapped_column(
        SAEnum(NotificationType, name="notification_type"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(500), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    offer_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("offers.id"), nullable=True
    )
    payment_method_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("payment_methods.id"), nullable=True
    )
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    scheduled_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    user: Mapped["User"] = relationship("User", back_populates="notifications")  # type: ignore[name-defined]  # noqa: F821
    offer: Mapped[Optional["Offer"]] = relationship("Offer")  # type: ignore[name-defined]  # noqa: F821

    def __repr__(self) -> str:
        return f"<Notification type={self.type} user={self.user_id}>"
