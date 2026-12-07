# Testing Strategy & Reproducible Checks (`TESTING.md`)

> **Detailed Audit & Bug Ledger:** [TESTING_AND_QUALITY.md](TESTING_AND_QUALITY.md)  
> **Workflow Anchor:** `.github/workflows/ci-cd.yml`  
> **Reconciled:** 2026-12-03

---

## 1. Reproducible Test Commands & Scopes

| Suite | Command | Scope & Observed Baseline |
|---|---|---|
| **Backend (`pytest`)** | `cd backend && pytest tests/ -v --cov=app` *(using ephemeral SQLite `DATABASE_URL` or test Postgres)* | `33` tests across `5` files (`test_recommendation_engine.py`, `test_api_integration_and_security.py`, `test_features_71_104.py`, `test_features_105_134.py`, `test_ai_ecosystem_and_provenance.py`). Verified passing (`33 passed`) atop `39d3635`! |
| **Frontend Static & Build** | `cd frontend && npm ci && npx tsc --noEmit && npm run lint && npm run build` | TypeScript `strict` check, ESLint, and Next.js `14.2.35` standalone production bundle across `31` build targets (`30` app routes). |
| **Research Notebooks** | `python research/scripts/verify_notebooks.py` | Verifies `11/11` `.ipynb` notebooks (`nbformat v4.5`), syntax checks, and `3/3` zero-PII benchmark CSV datasets. |
| **Flutter Mobile (`mobile/`)** | `cd mobile && flutter pub get && flutter analyze && flutter test` | Unit tests in `mobile/test/payment_models_test.dart`; **UNEXECUTED locally** where `flutter`/`dart` SDK is absent (must never be marked passed without SDK run). |

---

## 2. Mandatory Coverage Gates

- `Decimal` boundary rounding (`ROUND_HALF_UP`), caps, min-spend cutoffs, expired/excluded offers, canonical `CardProduct.name` matching, and non-stacking deductions.
- Owner isolation, minor `CREDIT_CARD` blocks (`400`/`403`), PAN/CVV rejection, rate-limit bounds (`MAX_BUCKETS = 2000`), and DPDP export/erasure.
- AI provider failure handling (`MISSING_API_KEY`, `allow_fallback=False`, 9-class PII redaction, numeric grounding).
- Always record the exact commit SHA, environment, command output, skipped cases, and Postgres vs SQLite distinction in [TESTING_AND_QUALITY.md](TESTING_AND_QUALITY.md).
