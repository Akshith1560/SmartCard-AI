# Known Issues & Open Verification Gaps

> **Source Audit Status:** Reconciled across `main@3b082ff`, `feature/wallet-liquid-glass@39d3635`, `docs/smartcard-intelligence-package@57188770`, and `sync/knowledge-reconciliation-spatial-3d` (`2026-12-03`)

This ledger separates **open architectural hardening items** from items **resolved during reconciliation**:

## 1. Open Hardening & Verification Gaps

| ID | Component / Anchor | Current Observation | Next Verification / Remediation Action |
|---|---|---|---|
| **K-01** | `frontend/src/lib/api/demoFallback.ts`, `walletStore.ts` | Offline/unauthenticated demo fixtures exist for fallback UX | Audit every consumer screen (`/dashboard`, `/wallet`, `/analyse`) so live API failures never silently render synthetic numbers as verified facts (`walletStore.ts` now sets `loadError` cleanly when token fails). |
| **K-02** | `backend/app/services/intelligence/data_pipeline.py` | `classify_source_tier()` uses substring matching (`"hdfcbank" in low`) rather than exact `urlparse(url).hostname` allowlist checking | Refactor to strict suffix/hostname parsing so lookalike domains/paths cannot escalate source provenance tier. |
| **K-03** | `backend/app/middleware/security_headers.py` | Sliding-window rate limiter stores per-key buckets in-memory (`MAX_BUCKETS = 2000`) | Back rate limiter with Redis before scaling backend beyond 1 worker/replica (`REDIS_URL` is configured in `Settings` but unused at runtime). |
| **K-04** | External AI Keys (`router.py`, Railway `backend`) | `GEMINI_API_KEY` / `OPENAI_API_KEY` / `OLLAMA_BASE_URL` are unset in Railway production (`MISSING_API_KEY` -> `"Configuration Required"` badge on `/ai-agents`) | Add encrypted server-side secrets in Railway / GCP Secret Manager when enabling external generative models and capture live latency/quota tests. |
| **K-05** | `mobile/` Flutter & CI Postgres Tests | `mobile/test/payment_models_test.dart` cannot execute on current Linux/WSL host (`flutter`/`dart` missing), and CI `.github/workflows/ci-cd.yml` runs `pytest` against SQLite only | Add Postgres service job in CI + run `flutter test` & `axe` / screen-reader audits on mobile/desktop CI runners. |
| **K-06** | Auth Demo Accounts & Google Drive Cold Archive | Seeded demo accounts (`demo@smartcard.ai`, etc.) remain enabled in seed defaults; Google Drive `SmartCard_AI_Cloud` (`Nov 30`) lags Dec 3 sync | Disable/rotate demo accounts before public traffic (`PRODUCTION_READINESS.md`) and sync approved docs/source to Google Drive archive. |

---

## 2. Previously Flagged PR #5 (`57188770`) Gaps Resolved on `sync`

- *Branch Divergence (`K-03` in `57188770`):* Resolved by inspecting `39d3635` and `57188770` cleanly atop `sync/knowledge-reconciliation-spatial-3d`.
- *Stale Design Tokens (`DESIGN_TOKENS.json`) & Outdated `LiquidSurface.tsx` Note:* Fixed to match `globals.css`, `tailwind.config.ts`, and `<feDisplacementMap>` bevel optics.
- *Proposed Spatial 3D (`K-05`):* Adaptive WebGL2 3D card stage + CSS 2.5D fallback implemented (`SpatialCardCanvas.tsx`, `SpatialWalletStage.tsx`, `spatialQualityStore.ts`); multi-viewport Playwright/browser check verified in release flow.
