# Known Issues & Open Verification Gaps

> **Source Audit Status:** Reconciled across `main@3b082ff`, `feature/wallet-liquid-glass@39d3635`, `docs/smartcard-intelligence-package@57188770`, and `sync/knowledge-reconciliation-spatial-3d@c632525` (`2026-12-05`)

This ledger separates **open architectural hardening items** from items **resolved during reconciliation**:

## 1. Open Hardening & Verification Gaps

| ID | Component / Anchor | Current Observation | Next Verification / Remediation Action |
|---|---|---|---|
| **K-01** | `frontend/src/lib/api/demoFallback.ts`, `walletStore.ts` | Offline/unauthenticated demo fixtures exist for fallback UX | Audit every consumer screen (`/dashboard`, `/wallet`, `/analyse`) so live API failures never silently render synthetic numbers as verified facts (`walletStore.ts` now sets `loadError` cleanly when token fails). |
| **K-02** | `backend/app/services/intelligence/data_pipeline.py` | `classify_source_tier()` uses substring matching (`"hdfcbank" in low`) rather than exact `urlparse(url).hostname` allowlist checking | Refactor to strict suffix/hostname parsing so lookalike domains/paths cannot escalate source provenance tier. |
| **K-03** | `backend/app/middleware/security_headers.py` | Sliding-window rate limiter stores per-key buckets in-memory (`MAX_BUCKETS = 2000`) | Back rate limiter with Redis before scaling backend beyond 1 worker/replica (`REDIS_URL` is configured in `Settings` but unused at runtime). |
| **K-04** | External AI Keys (`router.py`, Railway `backend`) | `GEMINI_API_KEY` / `OPENAI_API_KEY` / `OLLAMA_BASE_URL` are unset in Railway production (`MISSING_API_KEY` -> `"Configuration Required"` badge on `/ai-agents`) | Add encrypted server-side secrets in Railway / GCP Secret Manager when enabling external generative models and capture live latency/quota tests. |
| **K-05** | `mobile/` Flutter, `research/` & CI Postgres Tests | `mobile/test/payment_models_test.dart` cannot execute on current Linux/WSL host (`flutter`/`dart` missing); `research/scripts/verify_notebooks.py` exits `1` (`No module named 'matplotlib'`); CI `.github/workflows/ci-cd.yml` runs `pytest` against SQLite only | Add Postgres service job in CI, install `matplotlib` in research env, and run `flutter test` & `axe` / screen-reader audits on mobile/desktop CI runners (target: Dec 8–12 & Dec 23–30). |
| **K-06** | Auth Demo Accounts & Google Drive Cold Archive | Seeded demo accounts (`demo@smartcard.ai`, etc.) remain enabled in seed defaults; Google Drive `SmartCard_AI_Cloud` (`2026-11-30`) lags Dec 5 sync | Disable/rotate demo accounts before public traffic (`PRODUCTION_READINESS.md`) and sync updated docs/source to existing Drive file IDs ([PLATFORM_SYNC_STATUS.md](../PLATFORM_SYNC_STATUS.md)). |
| **K-07** | Railway Production Branch Drift | Railway `frontend` (`191b6012` on `design/smartcard-spatial-craft`) and `backend` (`39d3635e` on `feature/wallet-liquid-glass`) both lag `sync/knowledge-reconciliation-spatial-3d` (`c632525d`) and have no `main` or `sync` `repoTriggers` | Merge verified release candidate to `main` and align Railway `production` `repoTriggers` using the ordered deploy & rollback plan in [PLATFORM_SYNC_STATUS.md](../PLATFORM_SYNC_STATUS.md). |
| **K-08** | Live Frontend Browser Baseline (`191b601` on Railway) | Live browser audit of `https://frontend-production-aaf3eef2.up.railway.app` found: (1) `/ai-agents` direct navigation / hard reload fails with 404 on static chunks (`7762-f5c7fe8b13ef9c88.js`, `app/ai-agents/page-eceb5f8c483318f2.js`) -> `ChunkLoadError` + React `#423` blank screen, and desktop (`1440x900`) complexity tier `tablist` (`365.13px`) clips `LOW`/`HIGH` tabs; (2) `/` mobile (`390x844`) `"Why SmartCard AI Outperforms Legacy Apps"` table (`405.08px`) overflows `352px` parent; (3) `/wallet` mobile (`390x844`) `"Net banking"` segmented pill clips and floating bottom Liquid Glass tab bar overlaps first payment method card text, while desktop light mode top-right header icons have faint contrast; (4) Global layout: sidebar items clip beneath bottom footer at `900px` height and resizing `390x844` -> `1440x900` without reload leaves mobile nav active. | Re-verify against `sync/knowledge-reconciliation-spatial-3d` (`c632525d`) / `main` build, fix remaining responsive/hydration/contrast issues during Dec 8–23 UI engineering & Dec 23–30 regression QA, and align Railway `frontend` deployment. |

---

## 2. Previously Flagged PR #5 (`57188770`) Gaps Resolved on `sync`

- *Branch Divergence (`K-03` in `57188770`):* Resolved by inspecting `39d3635` and `57188770` cleanly atop `sync/knowledge-reconciliation-spatial-3d`.
- *Stale Design Tokens (`DESIGN_TOKENS.json`) & Outdated `LiquidSurface.tsx` Note:* Fixed to match `globals.css`, `tailwind.config.ts`, and `<feDisplacementMap>` bevel optics.
- *Proposed Spatial 3D (`K-05`):* Adaptive WebGL2 3D card stage + CSS 2.5D fallback implemented (`SpatialCardCanvas.tsx`, `SpatialWalletStage.tsx`, `spatialQualityStore.ts`); multi-viewport Playwright/browser check verified in release flow.
