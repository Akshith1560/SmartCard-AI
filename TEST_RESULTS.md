# Test & Build Verification Results (`TEST_RESULTS.md`)

> **Repository:** `/home/akshith/.gemini/antigravity/scratch/smartcard-ai-sync-checkout`  
> **Branch / Commit:** `sync/knowledge-reconciliation-spatial-3d` @ `c632525d944f83163839532e2f1e6f02564bf6af`  
> **Recorded:** 2026-12-05 (from `#13` `@repo-auditor` execution)

---

## 1. Execution Summary

| Suite / Check | Command | Exit Code | Result | Environment / Notes |
|---|---|---:|---|---|
| **Backend Pytest** | `cd backend && .venv/bin/pytest tests/ -v` | `0` | **33 passed, 3 warnings** (`30.55s`) | `python3 3.13.5`, `pytest 9.2.0` in `backend/.venv`, async SQLite fixtures; 3 SQLAlchemy `SAWarning` autoflush notices in `test_recommendation_engine.py`, 1 `PytestDeprecationWarning` on `asyncio_default_fixture_loop_scope`. |
| **Frontend TypeScript** | `cd frontend && npm run type-check` (`tsc --noEmit`) | `0` | **PASS** | `node v20.18.1`, `npm 10.8.2` |
| **Frontend ESLint** | `cd frontend && npm run lint` (`next lint`) | `0` | **PASS** (`✔ No ESLint warnings or errors`) | `node v20.18.1`, `npm 10.8.2` |
| **Frontend Production Build** | `cd frontend && npm run build` (`next build`) | `0` | **PASS** (`Compiled successfully`, `Generating static pages (31/31)`) | Next.js `14.2.35` |
| **Research Notebook Audit** | `python3 research/scripts/verify_notebooks.py` | `1` | **FAIL (Missing Dep)** | `ModuleNotFoundError: No module named 'matplotlib'` in system `python3` (`matplotlib` is not in `backend/requirements.txt`). |
| **Mobile Flutter Tests** | `mobile/test/payment_models_test.dart` | *N/A* | **NOT EXECUTED** | `flutter` and `dart` SDKs are not installed in this Linux/WSL container. |
| **Live Railway Smoke Check** | `curl -sS -m 15 -i` on `/health`, `/health/ready`, `/` | `0` | **HTTP/2 200** | `backend` (`39d3635e`): `healthy` / `ready` (`database: connected`, `ai_default_provider: mock`); `frontend` (`191b6012`): `200 OK` (`x-nextjs-cache: HIT`). Note: Railway runs behind `sync` (`c632525`). |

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

## 4. Open Verification Gaps (Honest Ledger)

- **PostgreSQL Migration Test in Local/CI:** Local `pytest` ran against SQLite; PostgreSQL `16/18` CI test job is planned for Dec 8–12 (`K-05`).
- **Research Notebooks (`verify_notebooks.py`):** Requires `matplotlib` (and notebook dependencies) to execute in a research virtualenv.
- **Mobile (`mobile/`):** Requires Flutter/Dart SDK (and macOS/Xcode for iOS).
- **Browser E2E & Accessibility (`320px–1440px`):** Playwright / `axe` multi-viewport verification scheduled for Dec 8–23 & Dec 23–30.
