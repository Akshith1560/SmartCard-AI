# Recommendation Engine Specification

> **Detailed Rules & Formulas:** [FINANCIAL_RULES_AND_ENGINE.md](FINANCIAL_RULES_AND_ENGINE.md)  
> **Source Anchors:** `backend/app/services/recommendation/engine.py` (`821` lines), `backend/app/models/{offers,payment_methods,recommendations}.py`, `backend/app/api/v1/endpoints/recommendations.py`, `backend/tests/test_recommendation_engine.py` (`10` tests)  
> **Reconciled:** 2026-12-03

---

## 1. Execution Pipeline (`RecommendationEngine.calculate_for_purchase`)

1. **Normalize Inputs:** Validate non-negative `Decimal` purchase amount (`> 0`), merchant/category lookup, optional coupon code, and user wallet payment methods + eligibility age gate (`is_user_minor`).
2. **Filter Offer & Method Eligibility:** Check active window (`valid_from <= now <= valid_until`), verification status (`VERIFIED` preferred; expired excluded), rail type (`PaymentMethodType`), minimum spend threshold, and canonical `CardProduct.name` regex exclusions (`_evaluate_offer_eligibility` on `39d3635`).
3. **Compute Deterministic Components (`Decimal`):** Evaluate instant discount (flat / % + `max_discount_amount`), deferred cashback, base rewards on `(amount - instant_discount)` × `0.85` realisability, convenience/processing fees, fuel surcharge (`0.01`), GST (`0.18`), and EMI cost breakdown if installment comparison requested.
4. **Deduplicate & Rank (`RecommendationResult`):** Pick highest net valid non-stackable option per rail, compute `effective_benefit_pct`, attach `ConfidenceLevel` (`HIGH` / `MEDIUM` / `LOW` / `INSUFFICIENT_DATA`), conditions list, and step-by-step `CalculationStep` audit log.
5. **Persist Audit Trail:** Store query, ranked recommendations, and calculation breakdown steps in `purchase_queries`, `recommendations`, and `recommendation_calculations`.

---

## 2. Verified & Boundary Test Vectors (`test_recommendation_engine.py`)

Covered directly by `10/10` passing pytest cases in `backend/tests/test_recommendation_engine.py`:
- Cashback cap enforcement & min-spend rejection
- Expired offer exclusion
- Point realisability (`0.85`) conversion
- Reducing-balance EMI + 18% GST vs full payment
- Fuel surcharge (`1%`) + GST when waiver absent vs waived
- Under-18 credit-card exclusion & no-card UPI comparison
- Base reward net-spend anti-double-counting
- Canonical `SBI Cashback Card` exclusion after wallet nickname rename
