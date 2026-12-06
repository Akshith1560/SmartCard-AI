# Test & Build Verification Results (`TEST_RESULTS.md`)

> **Repository:** `/home/akshith/.gemini/antigravity/scratch/smartcard-ai-sync-checkout`  
> **Branch / Commit:** `sync/knowledge-reconciliation-spatial-3d` (Phase 3 hardening atop `aa9b08d0`)  
> **Recorded:** 2026-12-06 (from `#93`, `#96`, `#97`, `#27`)

---

## 1. Execution Summary

| Suite / Check | Command | Exit Code | Result | Environment / Notes |
|---|---|---:|---|---|
| **Backend Pytest (Phase 3)** | `cd backend && .venv/bin/pytest tests/ -v > ../docs/test_logs/phase3_pytest.log 2>&1` | `0` | **77 passed, 0 failed, 0 warnings** (`88.07s`) | `67` Phase 1+2 tests + `10` deterministic golden financial tests in `backend/tests/test_phase3_financial_golden.py` (`python3 3.13.5`, `pytest 9.2.0`, async SQLite). Includes `RewardType.MILES` cap fix & `emi_months <= 0` guard (`engine.py`) and `path_separator = os` (`alembic.ini`). Log: [docs/test_logs/phase3_pytest.log](docs/test_logs/phase3_pytest.log). |
| **PostgreSQL Pytest / Migration** | *CI job added; local N/A* | *N/A* | **NOT RUN LOCALLY (CI Job Added)** | `psql`, `pg_isready`, and `docker` are not installed in this container. `backend-postgres-test` (`postgres:18` + `alembic upgrade head` + `pytest tests/ -v`) configured in `.github/workflows/ci-cd.yml`. |
| **Frontend TypeScript** | `cd frontend && npm run type-check` (`tsc --noEmit`) | `0` | **PASS** | `node v20.18.1`, `npm 10.8.2` (`#93`) |
| **Frontend ESLint** | `cd frontend && npm run lint` (`next lint`) | `0` | **PASS** (`✔ No ESLint warnings or errors`) | `node v20.18.1`, `npm 10.8.2` (`#93`) |
| **Frontend Production Build** | `cd frontend && npm run build` (`next build`) | `0` | **PASS** (`Compiled successfully`, `Generating static pages (31/31)`) | Next.js `14.2.35` (`#93`, `.next/static` & `public` staged into `.next/standalone/`) |
| **Research Notebook Audit** | `research/.venv/bin/python research/scripts/verify_notebooks.py` | `0` | **PASS** | `RESEARCH_VERIFIED: {"notebooks_verified": 11, "cards_evaluated": 8, "zero_pii_verified": true, "best_base_card": "SBI Cashback", "chart_artifact": "card_base_returns.png"}` (`#27`). |
| **Mobile Flutter Tests** | `mobile/test/payment_models_test.dart` | *N/A* | **NOT EXECUTED** | `flutter` and `dart` SDKs are not installed in this Linux/WSL container. |
| **Standalone Browser Audit (`http://127.0.0.1:3099`)** | Browser check on `14/30` routes (`320px–1440px`) | `0` (`14/14` HTTP 200) | **PARTIAL (`14/30` Inspected)** | `9` Phase 2 routes + `5` Phase 3 routes (`/analyse/1`, `/analytics`, `/analytics/missed`, `/admin`, `/auth`) all `HTTP 200`, `0` static chunk failures, offline fallback banners verified on `/analyse/1` & `/analytics/missed`. `/auth` has `h1Count: 0` & `0.4px` mobile overflow at `390x844`. Remaining `16/21` routes & `Slider.tsx` drag blocked by `webview_browser` `WINDOW_CLOSED_OR_RELOADED` (`#97`). |
| **Live Railway Smoke Check** | `curl -sS -m 15 -i` on `/health`, `/health/ready`, `/` | `0` | **HTTP/2 200** | `backend` (`39d3635e`): `healthy` / `ready` (`database: connected`, `ai_default_provider: mock`); `frontend` (`191b6012`): `200 OK` (`x-nextjs-cache: HIT`). Note: Railway runs behind `sync`. |

---

## 2. Backend Test Breakdown (`33` Tests Across `5` Files)

| Test File | Test Count | Status | Coverage Focus |
|---|---:|---|---|
| `backend/tests/test_recommendation_engine.py` | `10` | **PASS** | `Decimal` (`ROUND_HALF_UP`), `GST_RATE=0.18`, `FUEL_SURCHARGE_RATE=0.01`, `DEFAULT_POINT_REALISABILITY=0.85`, caps, reducing-balance EMI, minor block, canonical `CardProduct.name` exclusion |
| `backend/tests/test_api_integration_and_security.py` | `8` | **PASS** | Auth/JWT, PAN/CVV schema rejection, minor `CREDIT_CARD` gate, API integration |
| `backend/tests/test_features_71_104.py` | `5` | **PASS** | Features `71–104` intelligence endpoints |
| `backend/tests/test_features_105_134.py` | `3` | **PASS** | Features `105–134` & atomic innovation voting |
| `backend/tests/test_ai_ecosystem_and_provenance.py` | `7` | **PASS** | 9-category PII masking, `verify_numeric_grounding()`, `allow_fallback=False`, `5`-tier source provenance |
| `backend/tests/test_phase2_hardening.py` | `34` | **PASS** | `_build_engine()` pool/timeouts, `_should_bootstrap_db()` prod gating, `/health` metadata, `classify_source_tier()` HTTPS/domain allowlisting, Redis/fallback rate limiter (`#51`) |
| `backend/tests/test_phase3_financial_golden.py` | `10` | **PASS** | Golden-value merchant/category rewards, anti-double-counting, `CASHBACK`/`POINTS`/`MILES` caps, `0.85` realisability, fuel `1%` + GST `18%`, reducing-balance EMI, effective dates, `is_minor=True`, `ROUND_HALF_UP`, provenance, savepoint atomicity & Alembic single-head (`#96`) |

---

## 3. Live Browser Baseline Audit (`https://frontend-production-aaf3eef2.up.railway.app` @ `design/smartcard-spatial-craft@191b601`)

| Route / Surface | Desktop (`1440x900`) | Mobile (`390x844`) | Observed Issues / Notes |
|---|---|---|---|
| **`/`** | **HTTP 200**, 0 console/network errors | **HTTP 200** (Layout overflow) | On `390x844`, `"Why SmartCard AI Outperforms Legacy Apps"` table (`405.08px`) overflows its `352px` parent container. |
| **`/wallet`** | **HTTP 200** (Faint icon contrast) | **HTTP 200** (Clipping / overlap) | Demo Workspace (`Aarav Mehta`) loads cleanly after `/auth/refresh`. On `390x844`, `"Net banking"` segmented pill clips at right edge and floating bottom Liquid Glass tab bar overlaps first payment method card text. On desktop light mode, top-right header icon buttons have faint contrast. |
| **`/ai-agents`** | Client nav **HTTP 200**; **Hard reload FAIL** | Client nav **HTTP 200**; **Hard reload FAIL** | Client-side nav works (0 5xx), but **direct navigation / hard reload** fails with 404 on Next.js static chunks (`7762-f5c7fe8b13ef9c88.js`, `app/ai-agents/page-eceb5f8c483318f2.js`) -> `ChunkLoadError` + React `#423` blank screen. On desktop (`1440x900`), complexity tier `tablist` (`365.13px`) clips `LOW`/`HIGH` tabs. |
| **`/settings` & `/settings/privacy`** | **HTTP 200**, 0 console/network errors | **HTTP 200**, clean stacking | Clean rendering on both desktop and mobile. |
| **Global Layout** | Sidebar footer clip at `900px` height | Resize bug (`390x844` -> `1440x900`) | Sidebar items clip beneath bottom footer at `900px` height; resizing `390x844` -> `1440x900` without reload leaves mobile nav active. |

---

## 4. Open Verification Gaps & CI/PR Snapshot

- **PostgreSQL Migration Test (`NOT RUN`):** Local `pytest` and `.github/workflows/ci-cd.yml` run against SQLite; PostgreSQL `16/18` CI test job is planned for Dec 8–12 (`K-05`).
- **Mobile (`mobile/`):** Requires Flutter/Dart SDK (and macOS/Xcode for iOS) (`K-05`).
- **Browser E2E & Accessibility (`320px–1440px`):** Full Playwright / `axe` verification and fixes for `K-08` scheduled for Dec 8–23 & Dec 23–30.
- **GitHub CI Snapshot (`api.github.com/repos/Akshith1560/SmartCard-AI/actions/runs?per_page=10`):** Latest `Spatial frontend validation` (`Run #7` on `design/smartcard-spatial-craft@191b601`) and `Production safety runtime gate` (`Runs #2–#4` on `release/production-safety-foundation`) passed (`success`); earlier runs `#1`–`#6` on `design/smartcard-spatial-craft` were `cancelled`/`failure`. Open PRs: `#4`, `#5`, `#6`, `#7`.
