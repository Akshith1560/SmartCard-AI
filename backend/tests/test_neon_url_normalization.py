import pytest

from app.core.config import Settings


def test_normalize_database_url_neon_sslmode_and_channel_binding():
    neon_url = (
        "postgresql://neondb_owner:secret@ep-cool-brook-a1b2c3d4-pooler.ap-southeast-1.aws.neon.tech"
        "/neondb?sslmode=require&channel_binding=require"
    )
    normalized = Settings.normalize_database_url(neon_url)
    assert normalized.startswith("postgresql+asyncpg://")
    assert "ssl=require" in normalized
    assert "sslmode=" not in normalized
    assert "channel_binding=" not in normalized


def test_normalize_database_url_railway_and_sqlite_unchanged_semantics():
    railway_url = "postgres://postgres:pw@metro.proxy.rlwy.net:12345/railway"
    assert Settings.normalize_database_url(railway_url) == (
        "postgresql+asyncpg://postgres:pw@metro.proxy.rlwy.net:12345/railway"
    )
    sqlite_url = "sqlite+aiosqlite:///./smartcard_ai.db"
    assert Settings.normalize_database_url(sqlite_url) == sqlite_url


@pytest.mark.asyncio
async def test_health_reports_render_git_commit(monkeypatch):
    from httpx import ASGITransport, AsyncClient
    from app.main import app

    monkeypatch.delenv("GIT_SHA", raising=False)
    monkeypatch.delenv("RAILWAY_GIT_COMMIT_SHA", raising=False)
    monkeypatch.setenv("RENDER_GIT_COMMIT", "583acea16436a71c92f3a9cabb889414adc95730")
    monkeypatch.delenv("BUILD_ID", raising=False)
    monkeypatch.delenv("RAILWAY_DEPLOYMENT_ID", raising=False)
    monkeypatch.setenv("RENDER_SERVICE_ID", "srv-test-12345")

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["git_sha"] == "583acea16436a71c92f3a9cabb889414adc95730"
    assert body["build_id"] == "srv-test-12345"
