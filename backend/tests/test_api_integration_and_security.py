"""
End-to-end API integration & security tests for SmartCard AI.
"""
from __future__ import annotations

import pytest
from httpx import AsyncClient


async def _login(client: AsyncClient, email: str, password: str) -> str:
    resp = await client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return resp.json()["access_token"]


@pytest.mark.asyncio
async def test_health_and_security_headers(client: AsyncClient):
    resp = await client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "healthy"
    assert resp.headers.get("X-Frame-Options") == "DENY"
    assert resp.headers.get("X-Content-Type-Options") == "nosniff"


@pytest.mark.asyncio
async def test_auth_register_login_and_dpdp_export_delete(client: AsyncClient):
    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "newuser@example.com",
            "password": "StrongPass@2026",
            "full_name": "Rohan Kapoor",
            "consent_data_processing": True,
            "consent_marketing": False,
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    me = await client.get("/api/v1/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "newuser@example.com"

    export = await client.get("/api/v1/auth/me/export", headers=headers)
    assert export.status_code == 200
    assert export.json()["user"]["email"] == "newuser@example.com"

    deleted = await client.delete("/api/v1/auth/me", headers=headers)
    assert deleted.status_code == 204

    me_after = await client.get("/api/v1/auth/me", headers=headers)
    assert me_after.status_code == 401


@pytest.mark.asyncio
async def test_minor_blocked_from_adding_credit_card(client: AsyncClient):
    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "teen@example.com",
            "password": "TeenPass@2026",
            "full_name": "Ananya Minor",
            "date_of_birth": "2012-03-15",
            "consent_data_processing": True,
        },
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    me = await client.get("/api/v1/auth/me", headers=headers)
    assert me.json()["is_minor"] is True

    add_cc = await client.post(
        "/api/v1/payment-methods",
        headers=headers,
        json={"type": "CREDIT_CARD", "nickname": "Disallowed Card", "last4": "1234"},
    )
    assert add_cc.status_code == 403

    add_upi = await client.post(
        "/api/v1/payment-methods",
        headers=headers,
        json={"type": "UPI", "nickname": "Teen UPI"},
    )
    assert add_upi.status_code == 201


@pytest.mark.asyncio
async def test_full_card_number_rejected_by_validation(client: AsyncClient):
    token = await _login(client, "demo@smartcard.ai", "SmartCard@2024")
    headers = {"Authorization": f"Bearer {token}"}

    bad = await client.post(
        "/api/v1/payment-methods",
        headers=headers,
        json={"type": "CREDIT_CARD", "nickname": "Bad", "last4": "4111111111111111"},
    )
    assert bad.status_code == 422


@pytest.mark.asyncio
async def test_recommendation_query_emi_and_assistant(client: AsyncClient):
    token = await _login(client, "demo@smartcard.ai", "SmartCard@2024")
    headers = {"Authorization": f"Bearer {token}"}

    rec_resp = await client.post(
        "/api/v1/recommendations/query",
        headers=headers,
        json={"amount": 25000, "merchant_name": "Amazon India", "category": "ELECTRONICS"},
    )
    assert rec_resp.status_code == 200
    data = rec_resp.json()
    assert data["best_recommendation"] is not None
    assert float(data["best_recommendation"]["net_benefit"]) > 0
    assert len(data["best_recommendation"]["calculations"]) >= 2

    # Retrieve by ID
    q_id = data["query_id"]
    fetched = await client.get(f"/api/v1/recommendations/{q_id}", headers=headers)
    assert fetched.status_code == 200
    assert fetched.json()["query_id"] == q_id

    # EMI compare
    emi = await client.post(
        "/api/v1/recommendations/emi-compare",
        json={
            "purchase_amount": 30000,
            "emi_months": 6,
            "annual_interest_rate": 15,
            "processing_fee": 500,
            "foregone_cashback": 1500,
        },
    )
    assert emi.status_code == 200
    assert emi.json()["is_emi_beneficial"] is False

    # AI Assistant grounded reply
    chat = await client.post(
        "/api/v1/assistant/chat",
        headers=headers,
        json={"message": "Which card should I use for ₹25000 on Amazon?"},
    )
    assert chat.status_code == 200
    assert "₹" in chat.json()["reply"]
    assert chat.json()["recommendations"] is not None


@pytest.mark.asyncio
async def test_analytics_rewards_offers_and_innovation_lab(client: AsyncClient):
    token = await _login(client, "demo@smartcard.ai", "SmartCard@2024")
    headers = {"Authorization": f"Bearer {token}"}

    dash = await client.get("/api/v1/analytics/dashboard", headers=headers)
    assert dash.status_code == 200
    assert float(dash.json()["total_spent_this_month"]) >= 0

    missed = await client.get("/api/v1/analytics/missed-savings", headers=headers)
    assert missed.status_code == 200
    assert "items" in missed.json()

    rewards = await client.get("/api/v1/rewards/overview", headers=headers)
    assert rewards.status_code == 200
    assert len(rewards.json()["cards"]) >= 1

    offers = await client.get("/api/v1/offers?limit=10")
    assert offers.status_code == 200
    assert offers.json()["total"] >= 40

    verified_offers = await client.get("/api/v1/offers?verified_only=true&limit=60")
    assert verified_offers.status_code == 200
    assert all(item["verification_status"] == "VERIFIED" for item in verified_offers.json()["items"])
    # Development sample offers are never issuer-verified, so none may pass a verified-only filter.
    assert not any(item["title"].startswith("[Demo]") for item in verified_offers.json()["items"])

    proposals = await client.get("/api/v1/innovation/proposals")
    assert proposals.status_code == 200
    assert len(proposals.json()) == 10
    first_id = proposals.json()[0]["id"]
    initial_votes = proposals.json()[0]["upvotes"]

    # Unauthenticated voting is rejected clearly
    unauth_vote = await client.post(f"/api/v1/innovation/proposals/{first_id}/upvote")
    assert unauth_vote.status_code == 401

    # Authenticated vote increments atomically once and is idempotent on repeat
    upvoted = await client.post(f"/api/v1/innovation/proposals/{first_id}/upvote", headers=headers)
    assert upvoted.status_code == 200
    assert upvoted.json()["upvotes"] == initial_votes + 1
    assert upvoted.json()["has_upvoted"] is True
    assert upvoted.json()["vote_status"] == "recorded"

    dup_vote = await client.post(f"/api/v1/innovation/proposals/{first_id}/upvote", headers=headers)
    assert dup_vote.status_code == 200
    assert dup_vote.json()["upvotes"] == initial_votes + 1
    assert dup_vote.json()["vote_status"] == "already_voted"

    # Toggle/withdraw vote cleanly
    removed = await client.delete(f"/api/v1/innovation/proposals/{first_id}/upvote", headers=headers)
    assert removed.status_code == 200
    assert removed.json()["upvotes"] == initial_votes
    assert removed.json()["has_upvoted"] is False
    assert removed.json()["vote_status"] == "removed"

    guides = await client.get("/api/v1/education/guides")
    assert guides.status_code == 200
    for art in guides.json()["articles"]:
        assert art.get("source_url")
        assert art.get("last_updated")
        assert art.get("last_verified")
        assert art.get("limitations")
        assert art.get("assumptions")


@pytest.mark.asyncio
async def test_innovation_concurrent_upvotes_isolated_sessions():
    """Simulate 5 concurrent HTTP sessions voting on the same proposal — count increments by exactly +1."""
    import asyncio
    import tempfile
    from pathlib import Path
    from httpx import ASGITransport
    from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
    from app.db.base import Base, get_db
    from app.db.seed import run_seed
    from app.main import app

    with tempfile.TemporaryDirectory() as tmpdir:
        db_path = Path(tmpdir) / "concurrent_votes.db"
        engine = create_async_engine(
            f"sqlite+aiosqlite:///{db_path}",
            connect_args={"check_same_thread": False},
        )
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

        session_factory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
        async with session_factory() as seed_sess:
            await run_seed(seed_sess)
            await seed_sess.commit()

        async def _per_request_db():
            async with session_factory() as req_sess:
                try:
                    yield req_sess
                    await req_sess.commit()
                except Exception:
                    await req_sess.rollback()
                    raise

        app.dependency_overrides[get_db] = _per_request_db
        try:
            async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
                token = await _login(ac, "demo@smartcard.ai", "SmartCard@2024")
                headers = {"Authorization": f"Bearer {token}"}
                proposals = (await ac.get("/api/v1/innovation/proposals")).json()
                target_id = proposals[0]["id"]
                initial_votes = proposals[0]["upvotes"]

                burst = await asyncio.gather(
                    *[
                        ac.post(f"/api/v1/innovation/proposals/{target_id}/upvote", headers=headers)
                        for _ in range(5)
                    ],
                    return_exceptions=False,
                )
                assert all(r.status_code == 200 for r in burst)
                after = (await ac.get("/api/v1/innovation/proposals", headers=headers)).json()
                row = next(p for p in after if p["id"] == target_id)
                assert row["upvotes"] == initial_votes + 1
                assert row["has_upvoted"] is True
        finally:
            app.dependency_overrides.clear()
            await engine.dispose()


@pytest.mark.asyncio
async def test_admin_rbac_protection_and_offer_verification(client: AsyncClient):
    user_token = await _login(client, "demo@smartcard.ai", "SmartCard@2024")
    forbidden = await client.get(
        "/api/v1/admin/analytics", headers={"Authorization": f"Bearer {user_token}"}
    )
    assert forbidden.status_code == 403

    admin_token = await _login(client, "admin@smartcard.ai", "Admin@SmartCard2024")
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    stats = await client.get("/api/v1/admin/analytics", headers=admin_headers)
    assert stats.status_code == 200
    assert stats.json()["total_offers"] >= 50

    audit = await client.get("/api/v1/admin/audit-logs", headers=admin_headers)
    assert audit.status_code == 200
