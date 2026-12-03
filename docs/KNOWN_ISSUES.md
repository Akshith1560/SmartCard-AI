# Known issues and open verification gaps
Status at main 3b082ff535cd0f94c393a1bec0486cf708ac8ef1; not a claim that every concern reproduces.
| ID | Observation | Next verification |
|---|---|---|
| K-01 | frontend/src/lib/api/demoFallback.ts exists | Ensure every fallback clearly labels demo and never masks live failure |
| K-02 | data_pipeline.py source classification uses substring/terms heuristics | Verify domain ownership and prevent false trust |
| K-03 | Development branch has wallet/payment changes beyond main | Compare and reconcile independently |
| K-04 | docs/ARCHITECTURE.md has an older date and API.md includes a production example URL | Reconcile against current runtime |
| K-05 | Spatial engine and token adoption not verified | Prototype and run design acceptance checks |
| K-06 | Live offers, gateway, deployment, full test results not validated here | Collect evidence from staging and CI |
Prioritize inaccurate financial data or unauthorized access as P0. File reproduced defects with evidence; do not label verification gaps as confirmed incidents.
