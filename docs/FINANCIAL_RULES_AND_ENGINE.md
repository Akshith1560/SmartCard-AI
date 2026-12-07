# SmartCard AI — Authoritative Deterministic Financial Rules & Engine

> **Single Source of Truth For:** Deterministic Financial Calculations (`RecommendationEngine`, Feature 130 Rule Change Simulator, Stacking & Exclusions, EMI, Price & Tax Math)  
> **Derived Authoritatively From:**  
> - `backend/app/services/recommendation/engine.py` (+ `39d3635` exclusion hardening)  
> - `backend/app/services/intelligence/payment_intel.py` (+ `39d3635` stacking honesty fix)  
> - `backend/app/services/intelligence/experience_platform.py` (Feature 130)  
> - `backend/app/services/intelligence/price_intel.py` (Features 117–120)  
> **Reconciled:** 2026-12-03

---

## 1. Fundamental Numerical Standards (`engine.py`)

- **Decimal-Only Arithmetic:** Every INR price, discount, cashback, cap, charge, GST amount, and EMI figure uses Python `Decimal` rounded via `ROUND_HALF_UP` to `Decimal("0.01")` (`_round2`) or `Decimal("0.0001")` (`_round4` for `effective_benefit_pct`). IEEE-754 `float` arithmetic is prohibited inside monetary calculation paths.
- **Statutory & Conservative Constants (`engine.py`):**
  - `GST_RATE = Decimal("0.18")` (18% GST applied to bank processing fees, convenience fees, and fuel surcharges where levied).
  - `FUEL_SURCHARGE_RATE = Decimal("0.01")` (1% surcharge applied on `FUEL` MCC/category transactions for Credit & Debit cards lacking `fuel_surcharge_waiver=True`, plus 18% GST on that surcharge).
  - `DEFAULT_POINT_REALISABILITY = Decimal("0.85")` (All earned reward points & airmiles are discounted by `0.85` to reflect redemption fees, slippage, and partner caps unless an explicit `RewardValuation` overrides it in Rewards Overview).

---

## 2. Core Checkout Ranking Formulas (`_calculate_option`, `_finalise`)

Notice this section **supersedes outdated draft docs** that erroneously deducted amortized annual fees per transaction inside checkout ranking:

1. **Offer Discount / Benefit (`_compute_discount`, never double-counted per option):**
   - `PERCENTAGE`: `raw = _round2(amount * offer.discount_value / 100)`
   - `FLAT`: `raw = _round2(offer.discount_value)`
   - Per-offer cap enforcement: if `max_discount_amount is not None`, `raw = min(raw, max_discount_amount)`. Bounded cleanly to `[0.00, amount]`.
   - Applies to ONE primary role per evaluated `(PaymentMethod, Offer)` candidate: `INSTANT_DISCOUNT`, `GIFT_CARD`, `COUPON_CODE` reduce immediate payable cash; `CASHBACK` adds conditional post-settlement cashback; `REWARD_MULTIPLIER` scales base points/cashback multiplier; `NO_COST_EMI` / `REGULAR_EMI` computes processing fee + 18% GST (+ reducing-balance EMI interest).
2. **Base Card Rewards (`_compute_base_rewards` on Net Spend):**
   - Computed strictly on **`net_spend = amount - result.instant_discount`** (not gross cart value!) so instant discounts never double-earn base card cashback/points.
   - `CASHBACK`: `_round2(net_spend * reward_rate / 100 * multiplier)`, capped by `card_product.reward_cap_monthly`.
   - `MILES`: `int((net_spend / 100) * reward_rate * multiplier)` miles -> INR value `miles * reward_point_value * 0.85`.
   - `POINTS`: `int((net_spend / 100) * reward_rate * multiplier)` capped so total monthly points do not exceed `reward_cap_monthly / reward_point_value` -> INR value `pts * reward_point_value * 0.85`.
3. **Final Identities (`_finalise`):**
   ```
   immediate_savings           = instant_discount
   estimated_long_term_benefit = cashback_amount + reward_monetary_value
   total_charges               = processing_fee + convenience_fee + fuel_surcharge + gst_on_charges + emi_interest
   net_benefit                 = (immediate_savings + estimated_long_term_benefit) - total_charges
   final_payable_amount        = purchase_amount - instant_discount + total_charges
   effective_benefit_pct       = _round4(net_benefit / purchase_amount * 100)   # (if purchase_amount > 0)
   ```
4. **Monotonic Ranking & Zero Commercial Bias:** Candidate options are deduplicated per instrument and sorted monotonically by `net_benefit DESC`, breaking ties sensibly toward higher `immediate_savings` / higher verified confidence.

---

## 3. Eligibility, Exclusions & Stacking Hardening (`engine.py` & `payment_intel.py` on `39d3635`)

- **Mandatory Eligibility Checks:** Active status, temporal window (`valid_from <= purchase_date <= valid_until`), minimum spend (`amount >= min_transaction_amount`), matching merchant/category scope (`merchant_id` or `category_code` + `"*"`), bank (`bank_id`), eligible card product list (`eligible_card_product_ids`), and coupon code case-insensitive equality.
- **Canonical Card Exclusion Matching (Fixed in `39d3635`):** In `_offer_matches_payment_method()`, exclusions such as `"Excludes SBI Cashback Card"` match against the card's canonical `CardProduct.name` via normalized word-boundary regex (`re.sub(r"\b(?:credit|debit) cards?\b", "card", ...)`), **not** the mutable user nickname. If `pm.card_product` is missing and exclusion names `sbi cashback card`, eligibility conservatively returns `False`.
- **Minor (<18) Safeguard:** `is_user_minor()` omits all `CREDIT_CARD` payment methods and credit-only offers, evaluating UPI/debit/prepaid paths exclusively.
- **Unconfirmed Offer Stacking Honesty (`payment_intel.py` on `39d3635`):** Rather than pricing synthetic stacked coupon + bank totals when issuer combinability T&Cs are unverified, `checkout-analyze` lists eligible pairs with `combined_net_savings: None`, `final_payable: None`, and `stacking_rule: "UNCONFIRMED — Each offer qualifies separately. Confirm combinability at checkout."` (verified by `test_features_71_to_75_payment_intelligence` + `DOESNOTEXIST` coupon test).

---

## 4. EMI Reducing-Balance & GST Formula (`calculate_emi_comparison`)

- Monthly rate: `r = annual_interest_rate / 12 / 100`
- Monthly EMI (`r > 0`): `EMI = P * r * (1 + r)^n / ((1 + r)^n - 1)`
- Processing Fee GST: `gst_on_processing_fee = _round2(processing_fee * 0.18)`
- Compares `(total_interest + processing_fee + gst_on_processing_fee)` + foregone upfront instant discount / rewards against Full Payment Upfront.

---

## 5. Feature 130: Rule Change Sensitivity Simulator (`experience_platform.py`)

`simulate_rule_change()` evaluates hypothetical devaluations cleanly:
1. **Per-Transaction Cap vs Monthly Cap Allowance:** Tracks optional `per_txn_cap_inr` (overrides single-txn promo benefit ceiling) AND `monthly_cap_inr` with `monthly_used_inr` to compute `remaining_monthly_allowance_inr`, monthly utilization `%`, and estimated calendar-month reset date (`YYYY-MM-01`).
2. **Rail Point-Value Gating:** Inspects `supports_reward_points` based on `rail_type` and `evaluated_rail_hint`. On UPI or pure cashback rails (`supports_reward_points = False`), `point_override_applied` is disabled (`False` / `N/A`) rather than fabricating phantom point sensitivity.
3. **Convenience Fee + GST & Net Cost Detection:**
   - `fee = _round2(amount * simulated_convenience_fee_pct / 100)`
   - `fee_gst = _round2(fee * gst_rate_pct / 100)` (`gst_rate_pct` clamped `[0, 28]`)
   - `simulated_net_benefit_inr = effective_promo + sim_reward_val - (fee + fee_gst)`
   - If `simulated_net_benefit_inr < 0`, sets `is_net_cost = True`, `winner_remains_worthwhile = False`, and `net_cost_inr = abs(simulated_net_benefit_inr)`.
