import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.types import GUID, JSONType


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class MerchantCategory(Base):
    __tablename__ = "merchant_categories"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    code: Mapped[str] = mapped_column(
        String(50), nullable=False, unique=True, index=True,
        comment="MCC-style category code"
    )
    parent_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("merchant_categories.id"), nullable=True
    )

    parent: Mapped[Optional["MerchantCategory"]] = relationship(
        "MerchantCategory", remote_side="MerchantCategory.id", lazy="select"
    )
    children: Mapped[list["MerchantCategory"]] = relationship(
        "MerchantCategory", back_populates="parent", lazy="select"
    )
    merchants: Mapped[list["Merchant"]] = relationship(
        "Merchant", back_populates="category", lazy="select"
    )

    def __repr__(self) -> str:
        return f"<MerchantCategory code={self.code} name={self.name}>"


class Merchant(Base):
    __tablename__ = "merchants"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    aliases: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    category_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("merchant_categories.id"), nullable=True, index=True
    )
    website_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    logo_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    category: Mapped[Optional["MerchantCategory"]] = relationship(
        "MerchantCategory", back_populates="merchants"
    )

    def __repr__(self) -> str:
        return f"<Merchant name={self.name}>"
