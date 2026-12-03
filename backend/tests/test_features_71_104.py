"""
Comprehensive test suite covering Features 71–104 across:
- Next-Gen Payment Intelligence (71–75)
- Advanced Savings & Financial Intelligence (76–85)
- Shopping & Merchant Intelligence (86–91)
- Trust, Transparency & Consumer Protection (92–98)
- Ecosystem-Level Innovations (99–104)
"""
from __future__ import annotations

import pytest
from httpx import AsyncClient


async def _login(client: AsyncClient, email: str, password: str) -> str:
    resp = await client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200
    return resp.json()["access_token"]


@pytest.mark.asyncio
async def test_features_71_to_75_payment_intelligence(client: AsyncClient):
    token = await _login(client, "demo@smartcard.ai", "SmartCard@2024")
    headers = {"Authorization": f"Bearer {token}"}

    # 71 + 74: Checkout Intelligence & Offer Stacking
    chk = await client.post(
        "/api/v1/intelligence/payment/checkout-analyze",
        headers=headers,
        json={"amount": 25000, "merchant_name": "Amazon India", "category": "ELECTRONICS", "coupon_code": "SMART500"},
    )
    assert chk.status_code == 200
    data = chk.json()
    assert data["recommended_option"]["net_benefit"] > 0
    assert any("INCOMPATIBLE" in s["stacking_rule"] for s in data["stacking_scenarios"])
    no_coupon = await client.post(
        "/api/v1/intelligence/payment/checkout-analyze", headers=headers,
        json={"amount": 25000, "merchant_name": "Flipkart", "coupon_code": "DOESNOTEXIST"},
    )
    assert no_coupon.status_code == 200
    assert all("coupon" not in item["scenario_name"].lower()
               for item in no_coupon.json()["stacking_scenarios"])


    # 72: Acceptance Predictor
    acc = await client.post(
        "/api/v1/intelligence/payment/acceptance-predict",
        headers=headers,
        json={"merchant_name": "BigBasket"},
    )
    assert acc.status_code == 200
    assert acc.json()["confidence"] == "VERIFIED"
    assert acc.json()["rails"]["AMEX"] is False

    # 73: Payment Failure Recovery
    rec = await client.post(
        "/api/v1/intelligence/payment/failure-recovery",
        headers=headers,
        json={
            "failure_reason": "3DS_TIMEOUT",
            "failed_method_label": "HDFC Millennia",
            "merchant_name": "Amazon India",
            "amount": 15000,
            "amount_debited": True,
        },
    )
    assert rec.status_code == 200
    assert "HIGH" in rec.json()["duplicate_charge_risk"]
    assert all(alt["rail_label"] != "HDFC Millennia" for alt in rec.json()["safe_alternatives"])

    # 75: Currency Conversion / DCC Trap Detector
    fx = await client.post(
        "/api/v1/intelligence/payment/currency-trap",
        json={"foreign_amount": 100, "foreign_currency": "USD", "card_fx_markup_pct": 3.5},
    )
    assert fx.status_code == 200
    fx_d = fx.json()
    assert fx_d["recommended_billing_currency"] == "USD"
    assert fx_d["gst_on_markup_inr"] > 0
    assert fx_d["dcc_extra_cost_inr"] > 0


@pytest.mark.asyncio
async def test_features_76_to_85_financial_intelligence(client: AsyncClient):
    token = await _login(client, "demo@smartcard.ai", "SmartCard@2024")
    headers = {"Authorization": f"Bearer {token}"}

    # 76: Break-Even Calculator
    be = await client.post(
        "/api/v1/intelligence/financial/break-even",
        json={"additional_fee_or_spend": 1000, "expected_reward_rate_pct": 5, "unlocked_benefit_inr": 2500},
    )
    assert be.status_code == 200
    assert be.json()["effective_cost_with_gst"] == 1180.0
    assert be.json()["is_worthwhile"] is True

    # 77 & 84: Devaluation Predictor & Change History
    dev = await client.get("/api/v1/intelligence/financial/devaluation-and-changes", headers=headers)
    assert dev.status_code == 200
    assert len(dev.json()["change_history"]) >= 4

    # 78: Compatibility Matrix
    mat = await client.get("/api/v1/intelligence/financial/compatibility-matrix")
    assert mat.status_code == 200
    assert len(mat.json()["benefit_types"]) >= 5

    # 79: Cost Timeline
    tl = await client.post(
        "/api/v1/intelligence/financial/cost-timeline",
        json={"amount": 20000, "method_type": "CREDIT_CARD", "instant_discount": 1500, "annual_fee": 1000},
    )
    assert tl.status_code == 200
    assert tl.json()["total_fee_gst_exposure"] == 180.0

    # 80: Opportunity Calendar
    cal = await client.get("/api/v1/intelligence/financial/opportunity-calendar")
    assert cal.status_code == 200
    assert cal.json()["total"] >= 3

    # 81: Small Purchase Optimiser
    sp = await client.post(
        "/api/v1/intelligence/financial/small-purchase",
        json={"amount": 120, "gateway_fee_inr": 10},
    )
    assert sp.status_code == 200
    assert sp.json()["fees_outweigh_rewards"] is True
    assert "UPI" in sp.json()["recommendation"]

    # 82: Hidden Cost Benchmarking
    hc = await client.get("/api/v1/intelligence/financial/hidden-costs")
    assert hc.status_code == 200
    assert len(hc.json()["items"]) >= 5

    # 83: Forecast Scenarios
    fc = await client.post(
        "/api/v1/intelligence/financial/forecast",
        json={"monthly_ecommerce": 10000, "monthly_food_grocery": 5000, "monthly_travel": 5000, "monthly_utilities": 2000},
    )
    assert fc.status_code == 200
    assert "HYPOTHETICAL ESTIMATE" in fc.json()["label"]

    # 85: Habit Efficiency Report
    eff = await client.get("/api/v1/intelligence/financial/efficiency-report", headers=headers)
    assert eff.status_code == 200
    assert 0 <= eff.json()["efficiency_score"] <= 100


@pytest.mark.asyncio
async def test_features_86_to_91_shopping_intelligence(client: AsyncClient):
    token = await _login(client, "demo@smartcard.ai", "SmartCard@2024")
    headers = {"Authorization": f"Bearer {token}"}

    # 86 + 87 + 90: Checkout Simulator, Delivery Cost, Cart Threshold
    sim = await client.post(
        "/api/v1/intelligence/shopping/checkout-simulate",
        headers=headers,
        json={"merchant_name": "Swiggy", "cart_subtotal": 420, "category": "FOOD", "has_merchant_membership": False},
    )
    assert sim.status_code == 200
    assert sim.json()["delivery_fee"] > 0

    # 88: Receipt Reconciliation
    rec = await client.post(
        "/api/v1/intelligence/shopping/receipt-reconcile",
        headers=headers,
        json={
            "merchant_name": "Amazon India",
            "payment_method_label": "HDFC Millennia",
            "purchase_amount": 25000,
            "actual_discount_or_cashback": 0,
            "raw_receipt_text": "Order #123 total ₹25,000 paid via card discount ₹0",
        },
    )
    assert rec.status_code == 200
    assert rec.json()["status"] == "SHORTFALL"
    assert rec.json()["discrepancy_amount"] > 0

    # 89: Refund Impact Calculator
    ref = await client.post(
        "/api/v1/intelligence/shopping/refund-impact",
        json={
            "original_amount": 6000,
            "refund_amount": 2000,
            "original_discount_received": 600,
            "original_cashback_earned": 0,
            "min_offer_threshold": 5000,
        },
    )
    assert ref.status_code == 200
    assert ref.json()["threshold_broken"] is True
    assert ref.json()["discount_clawback_inr"] == 600.0

    # 91: Loyalty Overlap Detector
    loy = await client.get("/api/v1/intelligence/shopping/loyalty-overlaps", headers=headers)
    assert loy.status_code == 200
    assert loy.json()["enrolled_count"] >= 2


@pytest.mark.asyncio
async def test_features_92_to_98_trust_and_protection(client: AsyncClient):
    token = await _login(client, "demo@smartcard.ai", "SmartCard@2024")
    headers = {"Authorization": f"Bearer {token}"}

    # 92 & 98: Offer Authenticity & Claim Confidence Monitor
    auth_mon = await client.get("/api/v1/trust/offer-authenticity")
    assert auth_mon.status_code == 200
    assert len(auth_mon.json()["items"]) >= 5

    # 93: T&C Translator
    tr = await client.post(
        "/api/v1/trust/terms-translate",
        json={"raw_terms": "Minimum spend ₹5,000. Max discount up to ₹1,500 once per card. Excludes gold and gift cards. Cashback within 90 days."},
    )
    assert tr.status_code == 200
    assert len(tr.json()["plain_english_summary"]) >= 4

    # 94: Savings Proof Report
    proof = await client.get("/api/v1/trust/savings-proof", headers=headers)
    assert proof.status_code == 200
    assert "report_id" in proof.json()

    # 95: Dispute Preparation Assistant
    disp = await client.post(
        "/api/v1/trust/dispute-prepare",
        json={
            "merchant_name": "Amazon India",
            "transaction_date": "2026-11-20",
            "transaction_ref": "TXN998877",
            "payment_method_used": "HDFC Millennia",
            "purchase_amount": 25000,
            "expected_benefit": 1500,
            "actual_benefit": 0,
            "offer_title": "10% HDFC Instant Discount",
        },
    )
    assert disp.status_code == 200
    assert disp.json()["shortfall_inr"] == 1500.0
    assert "RBI" in disp.json()["complaint_draft"]

    # 96: Privacy Footprint Dashboard
    priv = await client.get("/api/v1/trust/privacy-footprint", headers=headers)
    assert priv.status_code == 200
    assert priv.json()["consents"]["third_party_ad_sharing"] is False

    # 97: Recommendation Bias Auditor
    bias = await client.get("/api/v1/trust/bias-audit")
    assert bias.status_code == 200
    assert bias.json()["commercial_overrides_detected"] == 0


@pytest.mark.asyncio
async def test_features_99_to_104_ecosystem_innovations(client: AsyncClient):
    token = await _login(client, "demo@smartcard.ai", "SmartCard@2024")
    headers = {"Authorization": f"Bearer {token}"}

    # 99: Universal Shopping Passport
    pp = await client.get("/api/v1/ecosystem/passport", headers=headers)
    assert pp.status_code == 200
    assert "passport_handle" in pp.json()

    up = await client.put(
        "/api/v1/ecosystem/passport",
        headers=headers,
        json={
            "preferred_rails": ["UPI", "CREDIT_CARD"],
            "loyalty_memberships": ["Amazon Prime"],
            "preferred_currency": "INR",
            "share_payment_preferences": False,
            "share_loyalty_status": True,
            "share_eligible_offer_tags": True,
        },
    )
    assert up.status_code == 200
    assert up.json()["share_payment_preferences"] is False

    # 101: Benefits Marketplace
    mkt = await client.get("/api/v1/ecosystem/marketplace")
    assert mkt.status_code == 200
    assert len(mkt.json()["loyalty_programmes"]) >= 4

    # 102: Universal Payment Graph
    graph = await client.get("/api/v1/ecosystem/payment-graph", headers=headers)
    assert graph.status_code == 200
    assert graph.json()["stats"]["nodes"] >= 10
    assert graph.json()["stats"]["edges"] >= 5

    # 100 & 103: Merchant Intelligence API & Personal Intelligence API
    m_grant = await client.post(
        "/api/v1/ecosystem/api-grants",
        headers=headers,
        json={"grant_type": "MERCHANT", "app_name": "Acme Shop", "allowed_domain": "acme.in", "scopes": ["offers:evaluate"]},
    )
    assert m_grant.status_code == 201
    m_token = m_grant.json()["api_token_once"]

    m_eval = await client.post(
        "/api/v1/ecosystem/merchant-intelligence/evaluate",
        headers={"X-SmartCard-Key": m_token},
        json={"amount": 10000, "merchant_name": "Amazon India", "category": "ELECTRONICS"},
    )
    assert m_eval.status_code == 200
    assert len(m_eval.json()["verified_public_options"]) >= 1

    p_grant = await client.post(
        "/api/v1/ecosystem/api-grants",
        headers=headers,
        json={"grant_type": "PERSONAL", "app_name": "Budget App", "scopes": ["recommendations:read"]},
    )
    assert p_grant.status_code == 201
    p_token = p_grant.json()["api_token_once"]

    p_eval = await client.post(
        "/api/v1/ecosystem/personal-intelligence/calculate",
        headers={"X-SmartCard-Key": p_token},
        json={"amount": 25000, "merchant_name": "Amazon India", "category": "ELECTRONICS"},
    )
    assert p_eval.status_code == 200
    assert p_eval.json()["net_benefit_inr"] > 0

    # Revoke grant and ensure 401
    rev = await client.delete(f"/api/v1/ecosystem/api-grants/{p_grant.json()['id']}", headers=headers)
    assert rev.status_code == 204
    rev_eval = await client.post(
        "/api/v1/ecosystem/personal-intelligence/calculate",
        headers={"X-SmartCard-Key": p_token},
        json={"amount": 5000, "merchant_name": "Amazon India"},
    )
    assert rev_eval.status_code == 401

    # 104: Global Payment Translator
    glob = await client.get("/api/v1/ecosystem/global-translator?query=SEPA")
    assert glob.status_code == 200
    assert len(glob.json()["rails"]) >= 1
