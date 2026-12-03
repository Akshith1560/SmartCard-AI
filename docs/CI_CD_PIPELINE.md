# CI/CD Pipeline & Release Engineering (`CI_CD_PIPELINE.md`)

> **Workflow File:** `.github/workflows/ci-cd.yml` (`75` lines)  
> **Run History:** [TESTING_AND_QUALITY.md](TESTING_AND_QUALITY.md) §1B  
> **Reconciled:** 2026-12-03

---

## 1. Implemented GitHub Actions Workflow (`.github/workflows/ci-cd.yml`)

- **Triggers:** `push` on `[main, develop]` and `pull_request` targeting `[main]`. *(Note: PRs targeting non-`main` branches such as `feature/wallet-liquid-glass` or `feature/smartcard-liquid-glass-reconstruction` do not auto-trigger this workflow unless triggers are expanded.)*
- **Observed History:** Runs `#1` through `#7` on `main` / PRs `#1–#3` all finished with **`conclusion: success`**.
- **Jobs:**
  1. `backend-test` (`ubuntu-latest`, Python `3.11`): `pip install -r requirements.txt` -> `alembic upgrade head` -> `pytest tests/ -v --cov=app` against ephemeral SQLite + `AI_PROVIDER=mock`.
  2. `frontend-check` (`ubuntu-latest`, Node `20`): `npm ci` -> `npx tsc --noEmit` -> `npm run lint` -> `npm run build`.
  3. `research-dataset-audit` (`ubuntu-latest`, Python `3.11`): `python research/scripts/generate_research_lab.py`.
  4. `deploy-cloud-run` (`main` only, gated by `vars.ENABLE_GCP_DEPLOY == 'true'`): Workload Identity Federation OIDC auth -> `gcloud builds submit --config infra/cloudbuild.yaml`.

---

## 2. Proposed Pipeline & Release Hardening

- Expand PR workflow filters (or add workflow coverage for active feature integration branches) + add a dedicated **PostgreSQL 16/18 migration + pytest job**.
- Add automated `axe` accessibility / Playwright responsive check (`320px–1440px`), markdown link verification, dependency vulnerability audit, and secret scanner gate.
- Pin GitHub Actions by SHA/version policy, verify Railway staging health (`/health/ready` + Alembic `current`) before promoting production traffic, and preserve fast container rollback + DB snapshot restore procedures.
