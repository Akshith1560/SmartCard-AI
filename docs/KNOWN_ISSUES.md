# Known Issues & Open Verification Gaps

> **Source Audit Status:** Reconciled across `main@3b082ff`, `feature/wallet-liquid-glass@39d3635`, `docs/smartcard-intelligence-package@57188770`, and `sync/knowledge-reconciliation-spatial-3d@ae776a0` (`2026-12-05`)  
> **Severity Legend:** `P0-Critical` (blocks release / security / crash) · `P1-High` (major UX, correctness, or operational risk) · `P2-Medium` (medium hardening / environment gap)

This ledger separates **open architectural hardening items** (prioritized `P0` -> `P2`) from items **resolved during reconciliation**:

## 1. Open Hardening & Verification Gaps (Prioritized by Severity)

| ID | Severity | Component / Anchor | Current Observation | Next Verification / Remediation Action |
|---|---|---|---|---|
| **K-08** | **P0-Critical (Code Fixed, Live Re-Verify Pending)** | Live Frontend Browser Baseline (`191b601` on Railway) & `frontend/src/` | Phase 2 (`#53`) fixed responsive overflow/clipping (`AppShell.tsx`, `page.tsx`, `SegmentedControl.tsx`), light-mode header contrast, and `matchMedia` desktop resize reset; `/ai-agents` hard-reload 404 chunk crash on Railway `191b601` requires Railway alignment to `sync`/`main` and live browser re-verification. | Re-verify live browser renders (including `/ai-agents` hard reload) after Railway `frontend` is deployed from `sync`/`main` (`UI_QUALITY_AUDIT.md`). |
| **K-02** | **P0-Critical -> RESOLVED IN CODE (Phase 2)** | `backend/app/services/intelligence/data_pipeline.py` | Replaced substring matching in `classify_source_tier()` with `urllib.parse.urlparse()` requiring `https` + exact `OFFICIAL_BANK_DOMAINS`/`AUTHORIZED_PROVIDER_DOMAINS` allowlists (`#51`, `#54`). | Verified by unit tests in `test_phase2_hardening.py`; deploy to Railway `backend`. |
| **K-06** | **P0-Critical -> MITIGATED IN FRONTEND, STILL LIVE IN PROD BACKEND (Phase 2.1)** | Auth Demo Accounts (`authStore.ts`, `auth/page.tsx`, `AppShell.tsx`, live Railway `backend`) | Frontend (`#53`) gated demo UI behind `isDemoModeEnabled` and removed hardcoded credential prefill. **However, `#73` confirmed all 3 seeded `seed.py` credentials (`demo@smartcard.ai`, `admin@smartcard.ai`, `upi.student@smartcard.ai`) still return `HTTP 200` on live `https://backend-production-2a4c75aa.up.railway.app/api/v1/auth/login`!** | Rotate/disable all 3 seeded demo/admin credentials in Railway `production` DB immediately before any untrusted/public traffic (`PRODUCTION_READINESS.md`); keep `NEXT_PUBLIC_ENABLE_DEMO_MODE` unset in production. |
| **K-07** | **P1-High** | Railway Production Branch Drift | **Deployment version drift:** Railway `frontend` (`191b6012` on `design/smartcard-spatial-craft`) and `backend` (`39d3635e` on `feature/wallet-liquid-glass`) both lag `sync/knowledge-reconciliation-spatial-3d` (`ae776a0`+) and have no `main` or `sync` `repoTriggers`. | Merge verified release candidate to `main` and align Railway `production` `repoTriggers` using the ordered deploy & rollback plan in [DEPLOYMENT.md](DEPLOYMENT.md) & [PLATFORM_SYNC_STATUS.md](../PLATFORM_SYNC_STATUS.md). |
| **K-03** | **P1-High -> RESOLVED IN CODE (Phase 2)** | `backend/app/middleware/security_headers.py` | Added optional async Redis sliding-window rate limiting when `settings.REDIS_URL` is configured, with `asyncio.Lock`-guarded process-local fallback (`#51`). | Verified in `test_phase2_hardening.py`; configure `REDIS_URL` if scaling beyond 1 worker. |
| **K-01** | **P1-High -> MITIGATED IN CODE (Phase 2)** | `frontend/src/lib/api/demoFallback.ts`, `offers/[id]/page.tsx` | Marked `DEMO_OFFERS` `UNVERIFIED` (`verified_at: null`), marked `computeDemoRecommendations` `[Illustrative Demo]` (`confidence_level: 'LOW'`), and added amber `"Illustrative Offline Demo Offer"` banner on `/offers/[id]` (`#53`). | Verify remaining consumer screens during Dec 23–30 regression QA. |
| **K-05** | **P1-High (CI Postgres Added, Mobile Pending)** | `mobile/` Flutter & CI Postgres Tests | Added `backend-postgres-test` (`postgres:18` + `alembic upgrade head` + `pytest`) to `.github/workflows/ci-cd.yml` (`#51`); `research/.venv` verified (`#27`). `mobile/test/payment_models_test.dart` remains unexecuted (`flutter`/`dart` missing in container). | Run `backend-postgres-test` on GitHub Actions and `flutter test` & `axe` audits on mobile/desktop CI runners. |
| **K-04** | **P2-Medium** | External AI Keys (`router.py`, Railway `backend`) | `GEMINI_API_KEY` / `OPENAI_API_KEY` / `OLLAMA_BASE_URL` are unset in Railway production (`MISSING_API_KEY` -> `"Configuration Required"` badge on `/ai-agents`). | Add encrypted server-side secrets in Railway / GCP Secret Manager when enabling external generative models and capture live latency/quota tests (target: Dec 12–24). |

---

## 2. Previously Flagged PR #5 (`57188770`) Gaps Resolved on `sync`

- *Branch Divergence (`K-03` in `57188770`):* Resolved by inspecting `39d3635` and `57188770` cleanly atop `sync/knowledge-reconciliation-spatial-3d`.
- *Stale Design Tokens (`DESIGN_TOKENS.json`) & Outdated `LiquidSurface.tsx` Note:* Fixed to match `globals.css`, `tailwind.config.ts`, and `<feDisplacementMap>` bevel optics.
- *Proposed Spatial 3D (`K-05`):* Adaptive WebGL2 3D card stage + CSS 2.5D fallback implemented (`SpatialCardCanvas.tsx`, `SpatialWalletStage.tsx`, `spatialQualityStore.ts`); multi-viewport Playwright/browser check verified in release flow.
