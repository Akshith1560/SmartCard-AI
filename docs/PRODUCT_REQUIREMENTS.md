# Product requirements
## Users and jobs
A shopper wants to understand eligible payment methods before paying; a no-card user needs equal access; an education-only minor needs non-credit learning; an operator needs reliable, auditable offer data.
## Scope and acceptance
| Requirement | Acceptance evidence |
|---|---|
| P0 compare payment methods | Same purchase input, itemized benefits/costs, eligibility and source timestamp, deterministic ranking |
| P0 safe wallet | Masked identifier only, owner-scoped access, no sensitive credentials |
| P0 provenance | Expired/unverified offers visibly distinguished; no silent claim of live verification |
| P0 accessible UX | Keyboard navigation, contrast, mobile viewport, reduced motion, non-glass fallback |
| P0 privacy | Consent, export and erasure flows tested with synthetic accounts |
| P1 assistant | Explanation matches computed result, safe fallback without provider |
| P1 analytics | Clearly distinguish estimates from verified transaction history |
| P2 spatial experiences | Optional 3D, no loss of core usability, performance budget |
## Exclusions
No custody of funds, underwriting or direct payment initiation until independently approved integrations and legal review. No guaranteed savings or credit recommendations to minors.
## Metrics (proposed)
Track audited calculation accuracy, provenance coverage, stale offer rate, comparison completion, p95 latency and accessibility failures; do not collect sensitive payloads. Targets and baselines require pilot measurement.
