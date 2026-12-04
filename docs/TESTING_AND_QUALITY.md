# SmartCard AI — Testing, CI/CD & Quality Audit Ledger

> **Authoritative Single Source of Truth For:** Automated Test Verification & Bug/Regression Audit History  
> **Derived Authoritatively From:** `backend/tests/`, `.github/workflows/ci-cd.yml`, live `pytest` execution (`2026-12-03`), and GitHub PRs #1–#4 (`39d3635`)  
> **Reconciled:** 2026-12-03

---

## 1. Verified Test Suites & Current Execution Status

### A. Backend Automated Suite (`backend/tests/` — Ephemeral Async SQLite)

**Latest Authoritative Checkout Execution Verified (`2026-12-03`, Windows Python `3.13.1`, atop `39d3635`):**
```text
pytest tests/ -q -> 33 passed, 3 warnings (0 failed, 0 skipped)
```
*(Earlier `2026-11-30` cold scratch copy ran `32 passed`; the 33rd test on `39d3635` verifies canonical `SBI Cashback Card` exclusion matching after nickname rename. The 3 benign warnings are SQLAlchemy `SAWarning` autoflush notices in `test_recommendation_engine.py`.)*

| Test File | Local Count (`2026-11-30`) | GitHub `39d3635` Count | Scope Covered |
|---|---:|---:|---|
| `test_recommendation_engine.py` | 9 | **10** | Cashback caps, min spend, expiry exclusion, `0.85` point realisability, reducing-balance EMI + 18% GST, fuel surcharge + waiver, under-18 credit block, no-card UPI honesty, anti-double-counting, **+ PR #4 canonical `SBI Cashback Card` exclusion after card rename** |
| `test_api_integration_and_security.py` | 8 | 8 | `/health` & security headers, DPDP register/login/export/delete lifecycle, <18 credit-card block, full-PAN validation rejection, `/recommendations/query` + `/emi-compare` + `/assistant/chat`, Analytics/Rewards/Offers/Innovation Lab + concurrent per-session upvote isolation (`5` parallel POSTs = `+1`), Admin RBAC `403`/`200` |
| `test_features_71_104.py` | 5 | 5 | Payment Intel 71–75 (**+ PR #4 nonexistent coupon stacking check**), Financial Intel 76–85, Shopping Intel 86–91, Trust & Protection 92–98, Ecosystem 99–104 (`X-SmartCard-Key`) |
| `test_features_105_134.py` | 3 | 3 | Transaction & Safety 105–116, Price Intel 117–122, Experience & Platform 123–134 (incl. Feature 130 Scenarios 1–3, monthly cap, UPI rail point lockout, `is_net_cost`) |
| `test_ai_ecosystem_and_provenance.py` | 7 | 7 | PII 9-category masking + INR preservation, `ENVIRONMENT=production` default-secret crash guard, truthful `MISSING_API_KEY` provider status & `/health/ready`, router fallback telemetry, all 10 specialized agents grounded outputs, provenance quality audit + RBAC review queue + sync checkpoints, `/live-status` & `/parse-query` & strict `allow_fallback=False` `401`/timeout handling |
| **Total Automated Backend Tests** | **32 (Verified Live)** | **33 (On PR #4 `39d3635`)** | Covered continuously in CI (`.github/workflows/ci-cd.yml`) |

### B. CI/CD Pipeline History (`.github/workflows/ci-cd.yml`)
- **`backend-test`:** Runs `alembic upgrade head` + `pytest tests/ -v --cov=app` on Python `3.11`.
- **`frontend-check`:** Runs `npm ci`, `npx tsc --noEmit`, `npm run lint`, and `npm run build` on Node `20`.
- **`research-dataset-audit`:** Runs `python research/scripts/verify_notebooks.py` (or `generate_research_lab.py`).
- **Verified Runs (`#1` through `#7` on `main` & PR #1–#3 branches):** All **7/7 completed with `conclusion: success`**. *(PR #4 targets `feature/smartcard-liquid-glass-reconstruction`, outside the workflow's `main`/`develop` trigger filter.)*

### C. Research Lab & Mobile Test Status
- **Research Notebooks (`research/scripts/verify_notebooks.py`):** Verified `11/11` `.ipynb` notebooks valid `nbformat v4.5` & syntax clean, `3/3` anonymized CSVs `zero_pii_verified: true`, outputting `research/experiments/baseline_benchmark.json`.
- **Flutter Unit Tests (`mobile/test/payment_models_test.dart`):** Implemented (`RecommendationOption`, `MaskedWalletMethod`, `OfferItem`); **NOT EXECUTED** on the current host because `flutter` / `dart` SDK is not installed locally.

---

## 2. Reconciled Audit & Bug Fix Ledger (`Nov 30`–`Dec 03`)

| Ref | Component / Route | Root Cause Identified | Implemented Fix & Verification |
|---|---|---|---|
| **BUG 01** | `/dashboard`, `OfferCard.tsx`, guest auth calls | Unauthenticated visits fired auth-only calls (`401` console errors); Before You Pay card CTA wrapped awkwardly in dark/light mode; Yes Bank EMI offer stored `14` instead of `7.5%` | Guarded auth fetches behind `getStoredToken()`; unified light/dark contrast & CTA spacing; added Alembic `a4d8e2c19f01` SQL fix (`7.5%`) & fixed `%` display |
| **BUG 02** | `/platform-studio` Feature 130 | Ambiguous single cap field; UPI rails still allowed editing reward-point overrides; edits didn't flag stale previous results; negative net outcomes lacked cost callout | Split `per_txn_cap_inr` vs `monthly_cap_inr` + `monthly_used_inr` + remaining allowance; disabled point override on non-point rails; added `STALE OUTPUT` invalidation warning + `is_net_cost` breakdown (`test_features_105_134.py`) |
| **BUG 03** | `AppShell.tsx`, `Sheet.tsx`, mobile overflow | Drawer lacked independent scrolling and could stay open across navigation; horizontal overflow risked on narrow `306px–320px` screens | Added `overflow-x: clip` on `body`, scrollable drawer body + fixed `footer`, auto-close on navigation & Escape |
| **BUG 04** | `/innovation-lab` | Proposal voting had no per-user DB constraint (anonymous spam / double counting); category filter rail clipped on narrow screens; single-card filters stretched/squished | Created `innovation_proposal_votes` table (`UniqueConstraint("proposal_id", "user_id")`, Alembic `a4d8e2c19f01`), Bearer auth + `DELETE` toggle, savepoint race handling (`test_innovation_concurrent_upvotes_isolated_sessions`), wrapped/scrollable pills & 1-col centered card grid |
| **BUG 05** | `/learn` | Desktop calculator scrolled away; guides lacked publisher citations, verification dates, assumptions, or limitations | Added `lg:sticky lg:top-20` calculator + GST toggle + `ARTICLE_REFERENCE_META` (`source_name`, `source_url`, `last_updated`, `last_verified`, `assumptions`, `limitations`) in `education.py` |
| **BUG 06** | `/checkout-lab` | Features 88 & 89 headings & icons squished; input grid cramped on `306px`; PR #1 further split modules & removed internal feature numbers from consumer labels | Fixed `SmartIcon` `shrink-0`, `grid-cols-1 sm:grid-cols-2`, and PR #1 clean split module layout |
| **AI Hub** | `/ai-agents` & `ai_ecosystem.py` | Missing live health panel, fake fallback masking errors, incomplete PII masking, unvalidated missing amounts | Added `/live-status`, `POST /providers/{p}/verify`, `/parse-query` query-to-form sync, 9-category PII redaction, strict missing-amount `400`, explicit `allow_fallback=False` error reporting, `b9c4e1a27d03` telemetry table |
| **PR #4** | `engine.py`, `payment_intel.py`, `/wallet` (`39d3635`) | Card nickname rename bypassed `Excludes SBI Cashback Card`; unconfirmed coupon+bank pairs priced fake combined savings; wallet/glass controls needed optical & responsive overhaul | Regex match exclusions on canonical `CardProduct.name` (+ test); mark unconfirmed stacking `combined_net_savings: null` (+ test); rebuilt `WalletArtwork` + `LiquidSurface` canvas SVG refraction + Flutter `SmartCardGlassSurface` |
