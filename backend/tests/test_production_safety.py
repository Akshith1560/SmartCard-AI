"""Regression coverage for production-only configuration and demo seed guards."""
from unittest.mock import AsyncMock

import pytest
from pydantic import ValidationError

from app.core.config import Settings, settings
from app.db.seed import run_seed, seed_if_empty


def production_settings(**overrides):
    values = {
        "ENVIRONMENT": "production",
        "SECRET_KEY": "test-only-0123456789-abcdefgh-ABCDEFGH",
        "DATABASE_URL": "postgresql+asyncpg://test:test@localhost/test",
        "DEBUG": False,
        "ALLOWED_ORIGINS": ["https://example.com"],
    }
    values.update(overrides)
    return Settings(_env_file=None, **values)


def test_valid_production_configuration():
    production_settings().validate_production_safety()


@pytest.mark.parametrize("overrides", [
    {"SECRET_KEY": "change-this-to-a-64-char-random-hex-key-in-production"},
    {"SECRET_KEY": "a" * 64},
    {"DEBUG": True},
    {"DATABASE_URL": "sqlite+aiosqlite:///./test.db"},
    {"ALLOWED_ORIGINS": ["*"]},
    {"ALLOWED_ORIGINS": ["http://localhost:3000"]},
    {"ALLOWED_ORIGINS": []},
])
def test_unsafe_production_configuration_is_rejected(overrides):
    with pytest.raises(RuntimeError):
        production_settings(**overrides).validate_production_safety()


def test_environment_normalization():
    assert production_settings(ENVIRONMENT=" Production ").ENVIRONMENT == "production"


def test_invalid_environment_is_rejected():
    with pytest.raises(ValidationError):
        production_settings(ENVIRONMENT="prod")


@pytest.mark.asyncio
async def test_production_startup_seed_does_not_touch_database(monkeypatch):
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    db = AsyncMock()
    await seed_if_empty(db)
    assert db.mock_calls == []


@pytest.mark.asyncio
async def test_direct_production_seed_is_blocked(monkeypatch):
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    db = AsyncMock()
    with pytest.raises(RuntimeError, match="forbidden in production"):
        await run_seed(db)
    assert db.mock_calls == []
