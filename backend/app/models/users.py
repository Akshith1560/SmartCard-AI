import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.types import GUID, JSONType


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    phone: Mapped[Optional[str]] = mapped_column(String(20), unique=True, nullable=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    session_version: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    date_of_birth: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_admin: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    consent_data_processing: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    consent_marketing: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )
    last_login_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # Relationships
    preferences: Mapped[Optional["UserPreferences"]] = relationship(
        "UserPreferences", back_populates="user", uselist=False, lazy="select"
    )
    payment_methods: Mapped[list["PaymentMethod"]] = relationship(  # type: ignore[name-defined]  # noqa: F821
        "PaymentMethod", back_populates="user", lazy="select"
    )
    notifications: Mapped[list["Notification"]] = relationship(  # type: ignore[name-defined]  # noqa: F821
        "Notification", back_populates="user", lazy="select"
    )
    transactions: Mapped[list["UserTransaction"]] = relationship(  # type: ignore[name-defined]  # noqa: F821
        "UserTransaction", back_populates="user", lazy="select"
    )

    def __repr__(self) -> str:
        return f"<User id={self.id} email={self.email}>"


class UserPreferences(Base):
    __tablename__ = "user_preferences"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(GUID, ForeignKey("users.id"), unique=True, nullable=False)
    theme: Mapped[str] = mapped_column(String(20), default="system", nullable=False)
    employment_type: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    preferred_categories: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    notify_offer_expiry: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    notify_reward_expiry: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    notify_annual_fee: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    notify_missed_savings: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    upi_only_mode: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    student_mode: Mapped[bool] = mapped_column(Boolean, default=False, server_default="0", nullable=False)
    preferred_language: Mapped[str] = mapped_column(String(10), default="en", server_default="en", nullable=False)
    voice_guide_enabled: Mapped[bool] = mapped_column(Boolean, default=False, server_default="0", nullable=False)
    high_contrast_mode: Mapped[bool] = mapped_column(Boolean, default=False, server_default="0", nullable=False)
    recommendation_priority: Mapped[str] = mapped_column(
        String(40), default="MAX_NET_SAVINGS", server_default="MAX_NET_SAVINGS", nullable=False
    )
    dashboard_widgets: Mapped[list] = mapped_column(JSONType, default=list, server_default="[]", nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    user: Mapped["User"] = relationship("User", back_populates="preferences")


class AdminUser(Base):
    __tablename__ = "admin_users"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(GUID, ForeignKey("users.id"), unique=True, nullable=False)
    role: Mapped[str] = mapped_column(String(50), default="OFFER_REVIEWER", nullable=False)
    permissions: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
