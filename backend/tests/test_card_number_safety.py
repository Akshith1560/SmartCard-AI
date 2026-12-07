"""Regression tests for PR #8 security review findings.

1. Card numbers of every length (12-19 digits, incl. 15-digit Amex) are masked before reaching an external model.
2. A full card number can't be stored through the wallet's free-text notes.
3. The review queue, which holds users' raw research queries, is readable by admins only.
"""
import pytest
from httpx import AsyncClient

from app.core.pii import contains_card_number
from app.services.ai.router import inspect_and_redact_pii


async def _login(client: AsyncClient, email: str, password: str) -> dict[str, str]:
    resp = await client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


@pytest.mark.parametrize(
    "card",
    [
        "378282246310005",          # Amex, 15 digits, one run
        "3782 822463 10005",        # Amex, 4-6-5 grouping
        "3782-822463-10005",
        "4111111111111111",         # 16 digits
        "4111 1111 1111 1111",
        "6011-0009-9013-9424",
        "4111111111111111234",      # 19 digits
        "4111 1111 1111 1111 234",
        "123456789012",             # 12 digits (shortest PAN)
        "4111\t1111\t1111\t1111",    # tab-separated
        "4111\n1111\n1111\n1111",    # newline-separated
        "4111_1111_1111_1111",      # underscore-separated
        "card-4111111111111111",    # joined to a word by a hyphen
        "4111111111111111-exp",
    ],
)
def test_every_card_length_is_masked_before_an_external_model(card: str):
    result = inspect_and_redact_pii(f"Pay ₹2,499 with {card} at Amazon")
    assert card not in result["redacted_text"]
    assert "CARD_DIGITS" in result["categories_masked"]
    # The amount and merchant stay intact so the deterministic engine's figures are not altered.
    assert "₹2,499" in result["redacted_text"] and "Amazon" in result["redacted_text"]


@pytest.mark.parametrize(
    "text",
    [
        "₹1,25,000 on 12/2026",
        "last 4 digits 4321",
        "OTP 482913",
        "order of 25000 rupees",
        "12345678901",
        "125000\n250000",
        "Spend 500000\nLimit 120000",
    ],
)
def test_non_card_numbers_are_not_flagged(text: str):
    assert contains_card_number(text) is False


@pytest.mark.asyncio
async def test_full_card_number_in_notes_is_rejected(client: AsyncClient):
    headers = await _login(client, "demo@smartcard.ai", "SmartCard@2024")

    for notes in ["backup card 378282246310005", "4111 1111 1111 1111 exp 12/29"]:
        bad = await client.post(
            "/api/v1/payment-methods",
            headers=headers,
            json={"type": "DEBIT_CARD", "nickname": "Notes test", "last4": "0005", "notes": notes},
        )
        assert bad.status_code == 422, notes
        # The rejected value must not be echoed back in the error body.
        assert notes not in bad.text and "input" not in bad.json()["detail"][0]

    ok = await client.post(
        "/api/v1/payment-methods",
        headers=headers,
        json={"type": "DEBIT_CARD", "nickname": "Notes test", "last4": "0005", "notes": "Salary account, ₹1,25,000 limit"},
    )
    assert ok.status_code == 201
    method_id = ok.json()["id"]

    bad_update = await client.put(
        f"/api/v1/payment-methods/{method_id}",
        headers=headers,
        json={"notes": "new card 4111-1111-1111-1111"},
    )
    assert bad_update.status_code == 422


@pytest.mark.asyncio
async def test_review_queue_is_readable_by_admins_only(client: AsyncClient):
    anonymous = await client.get("/api/v1/ecosystem-ai/review-queue")
    assert anonymous.status_code == 401

    user = await client.get("/api/v1/ecosystem-ai/review-queue", headers=await _login(client, "demo@smartcard.ai", "SmartCard@2024"))
    assert user.status_code == 403

    admin = await client.get(
        "/api/v1/ecosystem-ai/review-queue",
        headers=await _login(client, "admin@smartcard.ai", "Admin@SmartCard2024"),
    )
    assert admin.status_code == 200
    assert "items" in admin.json()
