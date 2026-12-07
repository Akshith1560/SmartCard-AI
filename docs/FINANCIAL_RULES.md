# Financial Calculation Rules

> **Authoritative Engineering Spec:** [FINANCIAL_RULES_AND_ENGINE.md](FINANCIAL_RULES_AND_ENGINE.md)  
> **Source Anchor:** `backend/app/services/recommendation/engine.py`, `backend/app/services/intelligence/`  
> **Reconciled:** 2026-12-03

*This document specifies software calculation mechanics inside SmartCard AI — it is not individualized financial advice.*

---

## 1. Core Arithmetic Constants (`engine.py`)

| Constant | Verified Value | Rule Applied |
|---|---|---|
| Precision Mode | `Decimal` + `ROUND_HALF_UP` | Zero IEEE-754 `float` arithmetic anywhere in INR totals (`TWO_PLACES = 0.01`, `FOUR_PLACES = 0.0001`) |
| `GST_RATE` | `Decimal("0.18")` | 18% GST levied on convenience fees, processing fees, EMI fees, fuel surcharges, and FX markups |
| `FUEL_SURCHARGE_RATE` | `Decimal("0.01")` | Applied on fuel MCC transactions when no surcharge waiver applies |
| `DEFAULT_POINT_REALISABILITY` | `Decimal("0.85")` | Conservative INR valuation multiplier for reward points / airmiles unless overridden cleanly |

---

## 2. Deterministic Invariants

1. **Net-Benefit & Immediate-Payable Separation:**
   - `net_benefit` = `instant_discount + cashback_amount + reward_monetary_value - (processing_fee + convenience_fee + fuel_surcharge + gst_on_charges + emi_interest)`
   - `final_payable_amount` = `amount - instant_discount + processing_fee + convenience_fee + fuel_surcharge + gst_on_charges` (never subtracts deferred statement cashback or long-term points).
2. **Base Rewards On Net Spend Only:** Credit/debit card base rewards are computed strictly on `amount - instant_discount` to prevent double counting.
3. **Canonical Card Exclusions (`39d3635`):** Exclusions such as `Excludes SBI Cashback Card` match canonical `CardProduct.name` via word-boundary regex even if a user renames a card's nickname.
4. **Honest Offer Stacking:** Multi-offer pairs with unverified issuer combinability return `UNCONFIRMED` with `combined_net_savings: null` (`payment_intel.py`).
5. **Minor & Rail Safeguards:** Adults only for credit evaluations; under-18 users (`is_user_minor`) remain protected; no-card UPI/debit options always evaluated cleanly.

---

## 3. Synthetic Formula Verification Vector

Purchase `₹1,000.00`, instant discount `₹50.00`, deferred cashback `₹20.00`, checkout fee `₹10.00`:
- `final_payable_amount = 1000.00 - 50.00 + 10.00 = ₹960.00` *(if fee + applicable GST charged at checkout)*
- `net_benefit = 50.00 + 20.00 - 10.00 = ₹60.00`
*(Synthetic vector for automated boundary verification; real catalog offers apply offer-specific min spend, monthly caps, and GST rules.)*
