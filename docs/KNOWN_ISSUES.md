# Known Issues & Open Verification Gaps

> **Source Audit Status:** Reconciled across `main@3b082ff`, `feature/wallet-liquid-glass@39d3635`, `docs/smartcard-intelligence-package@57188770`, and `sync/knowledge-reconciliation-spatial-3d@ae776a0` (`2026-12-05`)  
> **Severity Legend:** `P0-Critical` (blocks release / security / crash) · `P1-High` (major UX, correctness, or operational risk) · `P2-Medium` (medium hardening / environment gap)

This ledger separates **open architectural hardening items** (prioritized `P0` -> `P2`) from items **resolved during reconciliation**:

## 1. Open Hardening & Verification Gaps (Prioritized by Severity)

| ID | Severity | Component / Anchor | Current Observation | Next Verification / Remediation Action |
|---|---|---|---|---|
| **K-08** | **P0-Critical -> CODE FIXED & CORE ROUTES VERIFIED, 1 MINOR OVERFLOW REMAINING (`#143`)** | Live Frontend (`191b601` on Railway) & `frontend/src/` (`release/smartcard-v1-unified`) | On `release/smartcard-v1-unified` (`#121`, `#140`, `#143`), `ac7c7c00` light-mode cool glass rims were browser-verified on `/`, `/wallet`, `/settings`; `Slider.tsx` drag (`145 -> 1602`) & keyboard verified on `/price-intel`; `SegmentedControl` & `/wallet` live FPS (`65–105 fps`) verified; `15/15` Vitest & `32/32` Next.js build pass. **Remaining minor UI defect:** `/ecosystem` at `390x844` `Filter graph entity types` tablist overflows (`435.83px`), and Railway `frontend` (`191b601`) lags `release/smartcard-v1-unified`. | Fix `/ecosystem` `390x844` tablist overflow (`flex-wrap`), complete remaining route checks, and align Railway `frontend` to `main` ([UI_QUALITY_AUDIT.md](../UI_QUALITY_AUDIT.md)). |
| **K-02** | **P0-Critical -> RESOLVED IN CODE (Phase 2)** | `backend/app/services/intelligence/data_pipeline.py` | Replaced substring matching in `classify_source_tier()` with `urllib.parse.urlparse()` requiring `https` + exact `OFFICIAL_BANK_DOMAINS`/`AUTHORIZED_PROVIDER_DOMAINS` allowlists (`#51`, `#54`). | Verified by unit tests in `test_phase2_hardening.py`; deploy to Railway `backend`. |
| **K-06** | **P0-Critical -> FIXED IN MIGRATION `d7a4c2e8f103`** | Auth Demo Accounts (`seed.py`, `d7a4c2e8f103`, live Railway `backend`) | Migration `d7a4c2e8f103_disable_seeded_credentials_in_prod.py` disables (`is_active = false`) and rotates passwords of `demo@smartcard.ai`, `admin@smartcard.ai`, and `upi.student@smartcard.ai` in `ENVIRONMENT=production`; `seed.py` refuses seeding in production. | Verify `401`/`403` on live Railway `POST /api/v1/auth/login` for all 3 emails after deploy. |
| **K-07** | **P1-High** | Railway Production Branch Drift | **Deployment version drift:** Railway `frontend` (`191b6012` on `design/smartcard-spatial-craft`) and `backend` (`39d3635e` on `feature/wallet-liquid-glass`) both lag `sync/knowledge-reconciliation-spatial-3d` (`ae776a0`+) and have no `main` or `sync` `repoTriggers`. | Merge verified release candidate to `main` and align Railway `production` `repoTriggers` using the ordered deploy & rollback plan in [DEPLOYMENT.md](DEPLOYMENT.md) & [PLATFORM_SYNC_STATUS.md](../PLATFORM_SYNC_STATUS.md). |
| **K-03** | **P1-High -> RESOLVED IN CODE (Phase 2)** | `backend/app/middleware/security_headers.py` | Added optional async Redis sliding-window rate limiting when `settings.REDIS_URL` is configured, with `asyncio.Lock`-guarded process-local fallback (`#51`). | Verified in `test_phase2_hardening.py`; configure `REDIS_URL` if scaling beyond 1 worker. |
| **K-01** | **P1-High -> RESOLVED ON UNIFIED BRANCH (`#121`)** | `frontend/src/lib/api/demoFallback.ts` (deleted), `PanelStatus.tsx` | Deleted `demoFallback.ts` (`#121`, `#122`); zero `demoFallback` imports remain in `frontend/src/`. All consumer screens use honest `PanelStatus` / empty / retry states without synthetic substitution. | Verified in `#122`. |
| **K-05** | **P1-High (CI Postgres Added, Mobile Pending)** | `mobile/` Flutter & CI Postgres Tests | Added `backend-postgres-test` (`postgres:18` + `alembic upgrade head` + `pytest`) to `.github/workflows/ci-cd.yml` (`#51`); `research/.venv` verified (`#27`). `mobile/test/payment_models_test.dart` remains unexecuted (`flutter`/`dart` missing in container). | Run `backend-postgres-test` on GitHub Actions and `flutter test` & `axe` audits on mobile/desktop CI runners. |
| **K-04** | **P2-Medium** | External AI Keys (`router.py`, Railway `backend`) | `GEMINI_API_KEY` / `OPENAI_API_KEY` / `OLLAMA_BASE_URL` are unset in Railway production (`MISSING_API_KEY` -> `"Configuration Required"` badge on `/ai-agents`). | Add encrypted server-side secrets in Railway / GCP Secret Manager when enabling external generative models and capture live latency/quota tests (target: Dec 12–24). |

---

## 2. Previously Flagged PR #5 (`57188770`) Gaps Resolved on `sync`

- *Branch Divergence (`K-03` in `57188770`):* Resolved by inspecting `39d3635` and `57188770` cleanly atop `sync/knowledge-reconciliation-spatial-3d`.
- *Stale Design Tokens (`DESIGN_TOKENS.json`) & Outdated `LiquidSurface.tsx` Note:* Fixed to match `globals.css`, `tailwind.config.ts`, and `<feDisplacementMap>` bevel optics.
- *Proposed Spatial 3D (`K-05`):* Adaptive WebGL2 3D card stage + CSS 2.5D fallback implemented (`SpatialCardCanvas.tsx`, `SpatialWalletStage.tsx`, `spatialQualityStore.ts`); multi-viewport Playwright/browser check verified in release flow.
