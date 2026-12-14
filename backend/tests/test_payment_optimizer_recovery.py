"""Regression coverage for payment recovery safety and eligibility."""
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock
from uuid import uuid4

import pytest

from app.models.payment_methods import PaymentMethodType
from app.services.intelligence.payment_intel import PaymentIntelligenceService


def method(kind, nickname, active=True):
    return SimpleNamespace(id=uuid4(), type=kind, nickname=nickname, is_active=active)


@pytest.mark.asyncio
@pytest.mark.parametrize("failure", ["3DS_TIMEOUT", "UPI_BANK_SERVER_DOWN", "GATEWAY_DECLINE", "UNKNOWN"])
async def test_reported_debit_never_generates_alternatives(failure):
    service = PaymentIntelligenceService(Mock())
    service.rec_engine.calculate_for_purchase = AsyncMock()
    result = await service.diagnose_and_recover(
        failure, "Old UPI", "Merchant", Decimal("1000"),
        [method(PaymentMethodType.DEBIT_CARD, "Backup")], amount_debited=True,
    )
    assert result["safe_alternatives"] == []
    assert "DO NOT RETRY" in result["duplicate_charge_risk"]
    service.rec_engine.calculate_for_purchase.assert_not_awaited()


@pytest.mark.asyncio
async def test_recovery_excludes_failed_inactive_and_unsaved_rails():
    failed = method(PaymentMethodType.UPI, "Old UPI")
    active = method(PaymentMethodType.DEBIT_CARD, "Backup")
    inactive = method(PaymentMethodType.WALLET, "Inactive", False)
    def recommendation(pm):
        return SimpleNamespace(payment_method=pm, rail_label="Backup",
                               net_benefit=Decimal("10"), final_payable_amount=Decimal("990"))
    service = PaymentIntelligenceService(Mock())
    service.rec_engine.calculate_for_purchase = AsyncMock(return_value=[
        recommendation(None), recommendation(failed), recommendation(inactive),
        recommendation(active), recommendation(active),
    ])
    result = await service.diagnose_and_recover(
        "GATEWAY_DECLINE", "  OLD UPI ", "Merchant", Decimal("1000"),
        [failed, active, inactive], is_minor=True,
    )
    service.rec_engine.calculate_for_purchase.assert_awaited_once_with(
        amount=Decimal("1000"), user_payment_methods=[active],
        merchant_name_raw="Merchant", is_minor=True,
    )
    assert len(result["safe_alternatives"]) == 1
    assert result["safe_alternatives"][0]["rank"] == 1
    assert "Conditional" in result["safe_alternatives"][0]["why_safe"]


@pytest.mark.asyncio
async def test_no_saved_backup_does_not_generate_generic_rails():
    service = PaymentIntelligenceService(Mock())
    service.rec_engine.calculate_for_purchase = AsyncMock()
    result = await service.diagnose_and_recover(
        "GATEWAY_DECLINE", "UPI", "Merchant", Decimal("1000"),
        [method(PaymentMethodType.UPI, "Saved UPI")],
    )
    assert result["safe_alternatives"] == []
    service.rec_engine.calculate_for_purchase.assert_not_awaited()
