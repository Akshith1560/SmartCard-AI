# Feature registry
Canonical detailed inventory: [FEATURE_INVENTORY.md](FEATURE_INVENTORY.md). This is a source-backed navigation and release gate, not a second feature count.
| ID | Surface | Source anchor | Evidence |
|---|---|---|---|
| CORE-01 | Purchase compare | backend/app/services/recommendation/engine.py; frontend/src/app/analyse/ | Code present |
| CORE-02 | Wallet | frontend/src/app/wallet/; backend/app/api/v1/endpoints/payment_methods.py | Code present |
| DATA-01 | Provenance | backend/app/services/intelligence/data_pipeline.py | Code present |
| AI-01 | AI router/agents | backend/app/services/ai/router.py; agents.py | Code present |
| UI-01 | Shared material/symbols | frontend/src/components/ui/LiquidSurface.tsx; Symbol.tsx | Code present |
| UI-02 | True spatial scene | SPATIAL_3D_ENGINE.md | Proposed |
| OPS-01 | CI | .github/workflows/ci-cd.yml | Config present; run unverified |
| OPS-02 | Mobile | mobile/lib/main.dart | Code present; device QA pending |
| PAY-01 | Live gateway | PAYMENT_INTEGRATION.md | Proposed; partner approval pending |
Add one stable ID per capability, source path, owner, status, test reference and verification date. A route, marketing label or mock response alone cannot promote a capability to verified.
