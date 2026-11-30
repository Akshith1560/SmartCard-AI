"""End-to-end integration tests covering Features 105–134."""
import pytest
from httpx import AsyncClient


async def _login(client: AsyncClient, email: str, password: str) -> str:
    res = await client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    return res.json()["access_token"]


@pytest.mark.asyncio
async def test_features_105_to_116_transactions_and_safety(client: AsyncClient):
    token = await _login(client, "demo@smartcard.ai", "SmartCard@2024")
    headers = {"Authorization": f"Bearer {token}"}

    # 105: Transaction Decoder
    dec = await client.post(
        "/api/v1/nextgen/transactions/decode",
        json={"raw_description": "POS 4111 RAZPAY*ZOMAT BANGALOR IN", "amount": 640, "channel": "CARD"},
    )
    assert dec.status_code == 200
    assert "Zomato" in dec.json()["decoded_merchant"]
    assert dec.json()["payment_intermediary"] == "Razorpay"

    # 106 & 109: Invoice Parse + Persistent Vault
    inv = await client.post(
        "/api/v1/nextgen/transactions/invoice-parse",
        headers=headers,
        json={
            "merchant_name": "Croma",
            "raw_text": "SSD 1TB ₹8000\nGST 18% Tax ₹1440\nDiscount -₹500\nGrand Total ₹8940\nInvoice #CRM-99210",
            "save_to_vault": True,
        },
    )
    assert inv.status_code == 200
    saved_id = inv.json()["saved_vault_id"]
    assert saved_id is not None

    vault = await client.get("/api/v1/nextgen/vault?search=Croma", headers=headers)
    assert vault.status_code == 200
    assert any(v["id"] == saved_id for v in vault.json())

    del_v = await client.delete(f"/api/v1/nextgen/vault/{saved_id}", headers=headers)
    assert del_v.status_code == 204

    # 107: Transaction Pattern Explainer
    pat = await client.get("/api/v1/nextgen/transactions/patterns", headers=headers)
    assert pat.status_code == 200
    assert pat.json()["has_sufficient_data"] is True

    # 108: Merchant Identity Cross-Checker
    cc = await client.post(
        "/api/v1/nextgen/safety/merchant-crosscheck",
        json={"claimed_merchant": "Amazon India", "website_domain": "amaz0n-refund-deals.xyz", "upi_vpa": "9876543210@ybl"},
    )
    assert cc.status_code == 200
    assert cc.json()["discrepancy_risk"] == "HIGH"

    # 110: QR Merchant Verification
    qr = await client.post(
        "/api/v1/nextgen/safety/qr-verify",
        json={"qr_payload": "upi://pay?pa=9999988888@ybl&pn=RefundClaim&mc=0000&tn=Scan%20to%20receive%20refund"},
    )
    assert qr.status_code == 200
    assert qr.json()["trust_classification"] == "HIGH_RISK_SCAM_INDICATOR"

    # 111: Payment Request Explainer
    pr = await client.post(
        "/api/v1/nextgen/safety/payment-request-explain",
        json={"requester_name": "Refund Support", "amount": 5000, "request_type": "UPI_COLLECT", "claims_to_send_you_money": True},
    )
    assert pr.status_code == 200
    assert pr.json()["risk_level"] == "CRITICAL"

    # 112: Duplicate Charge Monitor
    dup = await client.get("/api/v1/nextgen/safety/duplicate-charges", headers=headers)
    assert dup.status_code == 200
    assert dup.json()["status"] in ("CLEAN", "ACTION_REQUIRED")

    # 113: Network Health Monitor
    nh = await client.get("/api/v1/nextgen/safety/network-health")
    assert nh.status_code == 200
    assert nh.json()["degraded_count"] >= 1

    # 114: Status Reconciliation
    sr = await client.post(
        "/api/v1/nextgen/safety/status-reconcile",
        json={"rail": "UPI", "amount_debited_from_bank": True, "merchant_order_confirmed": False, "hours_elapsed": 30, "amount": 4500},
    )
    assert sr.status_code == 200
    assert sr.json()["classification"] == "REVERSAL_OVERDUE_COMPENSATION_ELIGIBLE"

    # 115: Mandate Transparency
    mandates = await client.get("/api/v1/nextgen/mandates", headers=headers)
    assert mandates.status_code == 200
    assert len(mandates.json()) >= 2
    mid = mandates.json()[0]["id"]
    upd_m = await client.patch(f"/api/v1/nextgen/mandates/{mid}", headers=headers, json={"status": "PAUSED"})
    assert upd_m.status_code == 200
    assert upd_m.json()["status"] == "PAUSED"

    # 116: Scam Education Centre
    scams = await client.get("/api/v1/nextgen/safety/scam-education")
    assert scams.status_code == 200
    sid = scams.json()["scenarios"][0]["id"]
    quiz = await client.post("/api/v1/nextgen/safety/scam-education/quiz", json={"scenario_id": sid, "selected_index": 1})
    assert quiz.status_code == 200
    assert quiz.json()["is_correct"] is True


@pytest.mark.asyncio
async def test_features_117_to_122_price_intelligence(client: AsyncClient):
    # 117: Unit Price Compare
    up = await client.post(
        "/api/v1/nextgen/price/unit-compare",
        json={
            "items": [
                {"label": "1kg Bag", "total_price": 145, "quantity": 1, "unit": "kg"},
                {"label": "5kg Bag", "total_price": 585, "quantity": 5, "unit": "kg"},
            ]
        },
    )
    assert up.status_code == 200
    assert up.json()["comparable_same_dimension"] is True
    assert up.json()["best_value_option"]["label"] == "5kg Bag"

    # 118: Promo Price Authenticity
    pa = await client.post(
        "/api/v1/nextgen/price/promo-authenticity",
        json={"product_query": "Samsung 990 PRO", "listed_price": 9499, "stated_mrp": 15999},
    )
    assert pa.status_code == 200
    assert pa.json()["authenticity_verdict"] == "MISLEADING_MARKED_UP_PROMO"

    # 119: Bundle Value Intelligence
    bv = await client.post(
        "/api/v1/nextgen/price/bundle-value",
        json={
            "bundle_name": "Combo",
            "bundle_price": 27990,
            "components": [
                {"name": "Headphones", "standalone_price": 24999, "needed_by_user": True},
                {"name": "Stand", "standalone_price": 4500, "needed_by_user": False},
            ],
        },
    )
    assert bv.status_code == 200
    assert bv.json()["verdict"] == "FORCED_ADDON_TRAP"

    # 120: Tax & Fee Breakdown
    tf = await client.post(
        "/api/v1/nextgen/price/tax-fee-breakdown",
        json={"listed_price": 1180, "gst_rate_pct": 18, "gst_inclusive": True, "platform_or_convenience_fee": 100, "discount_applied": 0},
    )
    assert tf.status_code == 200
    assert tf.json()["base_pre_tax_inr"] == 1000.0
    assert tf.json()["gst_on_fee_18pct_inr"] == 18.0
    assert tf.json()["final_payable_inr"] == 1298.0

    # 121 & 122: SKU Match & Regional Pricing
    pm = await client.get("/api/v1/nextgen/price/product-match?query=Sony")
    assert pm.status_code == 200
    assert pm.json()["total_matched"] >= 1
    assert len(pm.json()["products"][0]["matched_listings"]) >= 2


@pytest.mark.asyncio
async def test_features_123_to_134_experience_and_platform(client: AsyncClient):
    demo_token = await _login(client, "demo@smartcard.ai", "SmartCard@2024")
    admin_token = await _login(client, "admin@smartcard.ai", "Admin@SmartCard2024")
    demo_h = {"Authorization": f"Bearer {demo_token}"}
    admin_h = {"Authorization": f"Bearer {admin_token}"}

    # 123: Student Mode
    sm = await client.get("/api/v1/nextgen/experience/student-mode?monthly_budget=10000")
    assert sm.status_code == 200
    assert sm.json()["suggested_55_25_20_split"]["emergency_savings_reserve_inr"] == 2000.0

    # 124: Cash & Digital Bridge
    add_c = await client.post(
        "/api/v1/nextgen/experience/cash-digital-bridge",
        headers=demo_h,
        json={"merchant_name": "Street Vendor", "category": "FOOD", "amount": 120},
    )
    assert add_c.status_code == 201
    br = await client.get("/api/v1/nextgen/experience/cash-digital-bridge", headers=demo_h)
    assert br.status_code == 200
    assert br.json()["cash_spent_inr"] >= 120

    # 125: Shared Household Planner
    hh = await client.get("/api/v1/nextgen/experience/household", headers=demo_h)
    assert hh.status_code == 200
    add_m = await client.post(
        "/api/v1/nextgen/experience/household/members",
        headers=demo_h,
        json={"display_name": "Kiran Mehta", "preferred_payment_summary": "RuPay UPI", "consent_share_plans": True},
    )
    assert add_m.status_code == 201

    # 126 & 127: Localiser + Searchable Glossary
    loc = await client.get("/api/v1/nextgen/experience/localize?lang=hi")
    assert loc.status_code == 200
    assert loc.json()["selected_language"] == "hi"
    gl = await client.get("/api/v1/nextgen/experience/glossary?q=MCC")
    assert gl.status_code == 200
    assert gl.json()["total"] >= 1

    # 129: Data Portability JSON + CSV
    exp_csv = await client.get("/api/v1/nextgen/experience/portability-export?format=csv", headers=demo_h)
    assert exp_csv.status_code == 200
    assert "text/csv" in exp_csv.headers["content-type"]

    # 130: Rule Change Simulator — Exact Decimal Scenarios 1, 2, 3 & Cap Splitting
    sim = await client.post(
        "/api/v1/nextgen/platform/rule-simulate",
        headers=demo_h,
        json={"amount": 25000, "merchant_name": "Amazon India", "simulated_cap_inr": 500, "simulated_convenience_fee_pct": 1.0},
    )
    assert sim.status_code == 200
    assert sim.json()["impact_delta_inr"] < 0

    # Scenario 1: ₹2,500 purchase, ₹150 base UPI benefit, 1.5% fee + 18% GST -> ₹105.75 / delta -₹44.25
    s1 = await client.post(
        "/api/v1/nextgen/platform/rule-simulate",
        json={
            "amount": 2500,
            "merchant_name": "Amazon India",
            "per_txn_cap_inr": 750,
            "simulated_point_value_inr": 0.20,
            "simulated_convenience_fee_pct": 1.5,
            "evaluated_rail_hint": "UPI",
        },
    )
    assert s1.status_code == 200
    d1 = s1.json()
    assert d1["baseline_net_benefit_inr"] == 150.0
    assert d1["simulated_net_benefit_inr"] == 105.75
    assert d1["impact_delta_inr"] == -44.25
    assert d1["supports_reward_points"] is False

    # Scenario 2: ₹2,500 purchase, ₹150 base UPI benefit, 2.0% fee + 18% GST -> ₹91.00 / delta -₹59.00
    s2 = await client.post(
        "/api/v1/nextgen/platform/rule-simulate",
        json={
            "amount": 2500,
            "merchant_name": "Amazon India",
            "per_txn_cap_inr": 750,
            "simulated_convenience_fee_pct": 2.0,
            "evaluated_rail_hint": "UPI",
        },
    )
    assert s2.status_code == 200
    d2 = s2.json()
    assert d2["baseline_net_benefit_inr"] == 150.0
    assert d2["simulated_net_benefit_inr"] == 91.0
    assert d2["impact_delta_inr"] == -59.0

    # Scenario 3: ₹25,000 purchase, ₹400 base benefit, 1.5% fee + 18% GST -> -₹42.50 (Net Cost) / delta -₹442.50
    s3 = await client.post(
        "/api/v1/nextgen/platform/rule-simulate",
        json={
            "amount": 25000,
            "merchant_name": "Amazon India",
            "per_txn_cap_inr": 750,
            "simulated_convenience_fee_pct": 1.5,
            "evaluated_rail_hint": "UPI",
        },
    )
    assert s3.status_code == 200
    d3 = s3.json()
    assert d3["baseline_net_benefit_inr"] == 400.0
    assert d3["simulated_net_benefit_inr"] == -42.5
    assert d3["impact_delta_inr"] == -442.5
    assert d3["is_net_cost"] is True
    assert d3["net_cost_inr"] == 42.5

    # Monthly cap remaining allowance constraint
    s_cap = await client.post(
        "/api/v1/nextgen/platform/rule-simulate",
        json={
            "amount": 2500,
            "merchant_name": "Amazon India",
            "per_txn_cap_inr": 750,
            "monthly_cap_inr": 500,
            "monthly_used_inr": 450,
            "simulated_convenience_fee_pct": 0,
            "evaluated_rail_hint": "UPI",
        },
    )
    assert s_cap.status_code == 200
    assert s_cap.json()["cap_status"]["remaining_monthly_allowance_inr"] == 50.0
    assert s_cap.json()["simulated_net_benefit_inr"] == 50.0

    # 131: Offer Conflict Resolver (user flags, non-admin cannot resolve, admin resolves)
    fc = await client.post(
        "/api/v1/nextgen/platform/offer-conflicts",
        headers=demo_h,
        json={
            "title": "Test Banner Conflict",
            "source_a_name": "Banner",
            "source_a_claim": "Flat ₹500 off",
            "source_b_name": "PDF",
            "source_b_claim": "Up to ₹250 off",
            "severity": "HIGH",
        },
    )
    assert fc.status_code == 201
    cid = fc.json()["id"]
    forb = await client.patch(f"/api/v1/nextgen/platform/offer-conflicts/{cid}", headers=demo_h, json={"status": "RESOLVED"})
    assert forb.status_code == 403
    ok_res = await client.patch(
        f"/api/v1/nextgen/platform/offer-conflicts/{cid}",
        headers=admin_h,
        json={"status": "RESOLVED", "resolution_note": "Confirmed official PDF cap"},
    )
    assert ok_res.status_code == 200
    assert ok_res.json()["status"] == "RESOLVED"

    # 132: Merchant Category Intel
    mc_known = await client.get("/api/v1/nextgen/platform/merchant-category?merchant=IndianOil")
    assert mc_known.status_code == 200
    assert mc_known.json()["certainty"] == "VERIFIED_MERCHANT_MCC"
    mc_unk = await client.get("/api/v1/nextgen/platform/merchant-category?merchant=UnknownQRShop")
    assert mc_unk.json()["certainty"] == "UNCERTAIN_CLASSIFICATION"

    # 133: Integration Health Centre
    ih = await client.get("/api/v1/nextgen/platform/integration-health")
    assert ih.status_code == 200
    assert len(ih.json()["services"]) >= 4

    # 134: Personalisation Studio
    upd_p = await client.put(
        "/api/v1/nextgen/platform/personalisation",
        headers=demo_h,
        json={
            "student_mode": True,
            "preferred_language": "ta",
            "voice_guide_enabled": True,
            "recommendation_priority": "ZERO_FEE_UPI",
            "dashboard_widgets": ["savings_summary", "network_health"],
        },
    )
    assert upd_p.status_code == 200
    assert upd_p.json()["preferred_language"] == "ta"
    assert upd_p.json()["student_mode"] is True
