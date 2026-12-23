from typing import AsyncGenerator

from sqlalchemy import MetaData, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.pool import NullPool

from app.core.config import settings

# Naming convention for Alembic migrations
convention = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}

metadata = MetaData(naming_convention=convention)


class Base(DeclarativeBase):
    metadata = metadata


def _build_engine():
    url = settings.DATABASE_URL
    if url.startswith("sqlite"):
        return create_async_engine(
            url,
            echo=settings.DEBUG,
            poolclass=NullPool,
        )
    return create_async_engine(
        url,
        echo=settings.DEBUG,
        pool_pre_ping=True,
        pool_size=10,
        max_overflow=20,
        pool_recycle=300,
        pool_timeout=10,
        connect_args={"timeout": 10, "command_timeout": 30},
    )


engine = _build_engine()

AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """Dependency that provides an async database session."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


async def create_all_tables() -> None:
    """Create all tables (use Alembic in production)."""
    import app.db.models_registry  # noqa: F401
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        if not settings.DATABASE_URL.startswith("sqlite"):
            for stmt in (
                "ALTER TABLE user_totp ALTER COLUMN secret_b32 TYPE VARCHAR(255)",
                "ALTER TABLE auth_challenges ALTER COLUMN method TYPE VARCHAR(24)",
                "ALTER TABLE cash_expense_records ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(128)",
                (
                    "CREATE UNIQUE INDEX IF NOT EXISTS uq_cash_expense_user_idempotency "
                    "ON cash_expense_records (user_id, idempotency_key) "
                    "WHERE idempotency_key IS NOT NULL"
                ),
            ):
                try:
                    async with conn.begin_nested():
                        await conn.execute(text(stmt))
                except Exception:
                    pass
