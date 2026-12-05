# Private V1.0 Release Checklist (`RELEASE_CHECKLIST.md`)

> **Target Milestones:** Feature Freeze **December 26, 2026** · Release Candidate **December 31, 2026** · Private V1.0 Release **January 2, 2027** · First Mid Examination **January 5, 2027**  
> **Related Docs:** [docs/ROADMAP.md](docs/ROADMAP.md) · [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · [BACKUP_AND_RECOVERY_PLAN.md](BACKUP_AND_RECOVERY_PLAN.md) · [UI_QUALITY_AUDIT.md](UI_QUALITY_AUDIT.md) · [TEST_RESULTS.md](TEST_RESULTS.md)  
> **Last Updated:** 2026-12-05

---

## 1. Consolidated V1.0 Release Gate Checklist

| Gate | Requirement | Current Status | Verification / Exit Criteria |
|---|---|---|---|
| **R-01: Option A Backup & Restore Verified** | Encrypted `pg_dump -Fc` from Railway `Postgres` (`0c6a9f66`) + isolated `pg_restore` drill on `SmartCard-AI-pr-7` (or `postgres:18` container) | **PENDING (Blocked on Tooling)** | `pg_dump`/`psql`/`pg_restore` missing on Linux & Windows (`#73`); `railway ssh` lacks `~/.ssh/` key (`#50`). Must pass before Dec 31 RC. |
| **R-02: PostgreSQL 18 CI Passing** | GitHub Actions `backend-postgres-test` (`postgres:18` + `alembic upgrade head` + `pytest tests/ -v`) passes on `main` | **CI JOB ADDED (Pending Run)** | Added to `.github/workflows/ci-cd.yml` (`#51`); must show green `success` on `sync` PR and `main`. |
| **R-03: Backend & Research Tests Passing** | `pytest tests/ -v` (`0` failures, `0` warnings) & `verify_notebooks.py` (`0` PII) pass | **PASS (Local)** | `67 passed, 0 failed, 0 warnings` (`docs/test_logs/phase2_pytest.log`, `#54`); `11` notebooks verified (`#27`). |
| **R-04: Full 30-Route UI & Accessibility Audit** | All `30` `page.tsx` routes verified at `320px–1440px` (`tsc`, `next lint`, `next build`, Playwright + `axe`, `prefers-reduced-motion`, light/dark) | **PARTIAL (`9/30` Browser Verified)** | `tsc`/`lint`/`build` (`31/31`) pass (`#53`, `#75`); `9/30` routes browser-verified (`#59`). Remaining `21` routes + `axe` + reduced-motion queued Dec 8–30. |
| **R-05: Known Issues `K-01`–`K-08` Closed** | All `P0-Critical` and `P1-High` items resolved and verified in `docs/KNOWN_ISSUES.md` | **IN PROGRESS** | `K-02`, `K-03` resolved in code; `K-01`, `K-08` mitigated/verified locally; `K-06` live prod DB credentials & `K-07` Railway drift remain open. |
| **R-06: Railway `backend` & `frontend` Aligned** | Both Railway `production` services deployed from the same verified `main` commit (`K-07`) with `NEXT_PUBLIC_GIT_SHA` / `GIT_SHA` matching | **PENDING** | Currently `backend` (`39d3635e`) and `frontend` (`191b6012`) lag `sync`. Follow ordered deploy & rollback plan in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). |
| **R-07: Private Access-Control & Credential Hygiene Verified** | Seeded `seed.py` accounts rotated/disabled in prod DB (`K-06`), refresh tokens revoked, `NEXT_PUBLIC_ENABLE_DEMO_MODE` unset, `/health` & `/health/ready` `200 OK` | **BLOCKED ON APPROVAL** | `#73` confirmed all 3 seeded accounts still return `HTTP 200` on live Railway. Requires explicit user approval (`SECURITY_AUDIT.md` §4). |
| **R-08: Academic Deliverables & Independent Sign-Off** | Academic report, benchmarks, Google Slides deck ready (Jan 1); independent `@verifier` sign-off on Private V1.0 (Jan 2) | **NOT STARTED** | Scheduled Jan 1–2, 2027 ([docs/ROADMAP.md](docs/ROADMAP.md)). |
