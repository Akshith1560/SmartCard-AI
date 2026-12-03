# Performance optimization
## Proposed budgets
At representative mobile p75: LCP <=2.5s, INP <=200ms, CLS <=0.1; target API p95 agreed after load baseline, not a current SLA. Measure cold/warm paths and lower-end hardware.
## Frontend
Lazy-load optional spatial effects, split heavy charts, avoid per-frame React renders, limit backdrop layers, stop offscreen animations, preserve loading geometry. Cache only non-sensitive catalog data appropriately; never share private responses.
## Backend
Profile query counts, indexes and pagination; batch catalog lookups; bound AI latency and payloads; use connection pools sized to DB limits. Keep Decimal accuracy; do not trade correctness for speed.
## Evidence
Use browser traces, Lighthouse with real device checks, synthetic API load tests and DB query plans in staging. Record before/after and rollback thresholds; do not claim metrics until measured.
