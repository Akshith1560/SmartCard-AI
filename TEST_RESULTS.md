# Test & Build Verification Results (`TEST_RESULTS.md`)

> **Repository:** `/home/akshith/.gemini/antigravity/scratch/smartcard-ai-sync-checkout`  
> **Branch / Commit:** `sync/knowledge-reconciliation-spatial-3d` @ `ae776a0e07d03c1a1fd5c6761fd773d46e7081ea` (+ Phase 1 closure docs)  
> **Recorded:** 2026-12-05 (from `#13`, `#16`, `#27`)

---

## 1. Execution Summary

| Suite / Check | Command | Exit Code | Result | Environment / Notes |
|---|---|---:|---|---|
| **Backend Pytest** | `cd backend && .venv/bin/pytest tests/ -v > ../docs/test_logs/phase1_pytest.log 2>&1` | `0` | **33 passed, 3 warnings** (`28.97s`) | `python3 3.13.5`, `pytest 9.2.0` in `backend/.venv`, async SQLite (`sqlite+aiosqlite:///:memory:`). Log: [docs/test_logs/phase1_pytest.log](docs/test_logs/phase1_pytest.log). Exact 3 `SAWarning` autoflush notices in `test_recommendation_engine.py` (`test_cashback_cap_enforced`, `test_reward_point_conversion_and_realisability`, `test_fuel_surcharge_and_gst_deducted_when_no_waiver`), plus 1 `PytestDeprecationWarning` (`asyncio_default_fixture_loop_scope`) in pytest header. |
| **PostgreSQL Pytest / Migration** | *N/A* | *N/A* | **NOT RUN** | `psql`, `pg_isready`, and `docker` are not installed in this container; both `backend/tests/conftest.py` and `.github/workflows/ci-cd.yml` currently run against SQLite. |
| **Frontend TypeScript** | `cd frontend && npm run type-check` (`tsc --noEmit`) | `0` | **PASS** | `node v20.18.1`, `npm 10.8.2` |
| **Frontend ESLint** | `cd frontend && npm run lint` (`next lint`) | `0` | **PASS** (`✔ No ESLint warnings or errors`) | `node v20.18.1`, `npm 10.8.2` |
| **Frontend Production Build** | `cd frontend && npm run build` (`next build`) | `0` | **PASS** (`Compiled successfully`, `Generating static pages (31/31)`) | Next.js `14.2.35` |
| **Research Notebook Audit** | `research/.venv/bin/python research/scripts/verify_notebooks.py` | `0` | **PASS** | `RESEARCH_VERIFIED: {"notebooks_verified": 11, "cards_evaluated": 8, "zero_pii_verified": true, "best_base_card": "SBI Cashback", "chart_artifact": "card_base_returns.png"}` (`research/.venv` with `matplotlib`). |
| **Mobile Flutter Tests** | `mobile/test/payment_models_test.dart` | *N/A* | **NOT EXECUTED** | `flutter` and `dart` SDKs are not installed in this Linux/WSL container. |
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
