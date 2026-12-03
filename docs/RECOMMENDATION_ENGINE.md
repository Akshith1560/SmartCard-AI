# Recommendation engine
## Source
backend/app/services/recommendation/engine.py, models/offers.py, models/payment_methods.py, endpoints/recommendations.py, backend/tests/test_recommendation_engine.py.
## Flow
Normalize purchase and available payment methods -> filter eligibility and validity -> compute benefit and cost components with Decimal -> handle caps/stacking -> rank eligible alternatives -> attach confidence, conditions and calculation steps -> expose audit trail. The result dataclass includes immediate savings, long-term benefit, net benefit, final payable, effective percentage, source and timestamps.
## Invariants
No negative purchase amounts; no double counting; conditional data labelled; no promotion of ineligible or age-restricted products; AI cannot replace calculations. Tie-break and rounding behavior must be tested against actual engine.
## Test vectors
Synthetic no offer, capped discount, min-spend boundaries, expired offer, fee greater than benefit, nonstacking alternatives, rounding, unknown source, no-card user and ownership boundaries. Compare each step and expected totals, not just rank.
