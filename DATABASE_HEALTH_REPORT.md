# Database Health Report (`DATABASE_HEALTH_REPORT.md`)

> **Service:** Railway `Postgres` (`0c6a9f66-6aa0-423f-a3cc-305ad788eb8b`, `postgres-ssl:18`)  
> **Schema:** `48+` ORM tables + `alembic_version` (Alembic head `d7a4c2e8f103`, `9` migrations)  
> **Last Updated:** 2026-12-07 (post-PR #10 + `K-06` / `R-01` hardening)

---

## 1. Live Storage & Connection Telemetry

| Property | Observed Value | Notes |
|---|---|---|
| **Engine & Image** | `postgres-ssl:18` | Managed Railway volume `postgres-volume` @ `/var/lib/postgresql/data` |
| **Production Volume Usage** | `111.65 MB / 500 MB` (`~22.3%`) | Healthy headroom; monitor prior to V1.0 |
| **PR-7 Non-Prod Volume** | `106.18 MB / 500 MB` | Active in `SmartCard-AI-pr-7` (`fe8cd6b0-5cb1-47fe-8a1e-a5469c9e9670`) (`#50`) |
| **Observed Idle Error** | `SSL error: unexpected eof` | Correlated with `sleepApplication: true` on Railway `HOBBY` services closing idle pooled TCP/SSL sockets |

---

## 2. Phase 2 Database & Startup Hardening (`#51`, `#54`)

1. **Connection Pool & Timeout Resilience (`backend/app/db/base.py`):**
   - Updated `_build_engine()` for non-SQLite engines (`postgresql+asyncpg`) with `pool_recycle=300`, `pool_timeout=10`, and `connect_args={"timeout": 10, "command_timeout": 30}` (alongside `pool_pre_ping=True`) to prevent stale SSL sockets after Railway sleep-on-idle wakeups.
2. **Production Bootstrap & Seeding Gate (`backend/app/core/config.py`, `backend/app/main.py`):**
   - Added `AUTO_BOOTSTRAP_DB: bool = False` to `Settings`.
   - Gated `create_all_tables()` and `seed_if_empty(session)` via `_should_bootstrap_db()` so they are **skipped** when `ENVIRONMENT.lower() == "production"` unless `AUTO_BOOTSTRAP_DB` is explicitly truthy (Alembic `alembic upgrade head` remains authoritative in production).
3. **Health Endpoint Metadata (`backend/app/main.py`):**
   - Added `api_version: "v1"`, `git_sha` (`GIT_SHA` / `RAILWAY_GIT_COMMIT_SHA` / `"dev"`), and `build_id` (`BUILD_ID` / `RAILWAY_DEPLOYMENT_ID` / `"local"`) to `/health`.
4. **PostgreSQL 18 CI Job (`.github/workflows/ci-cd.yml`):**
   - Added `backend-postgres-test` job with `postgres:18` service running `alembic upgrade head` and `pytest tests/ -v`, closing the SQLite-only CI gap (`K-05`).
5. **Test Suite Warning Cleanup (`backend/tests/test_recommendation_engine.py`, `backend/pytest.ini`):**
   - Fixed all 3 SQLAlchemy `SAWarning` autoflush notices by adding `pm` to `db_session` (`db_session.add(pm); await db_session.flush()`).
   - Added `backend/pytest.ini` (`asyncio_default_fixture_loop_scope = function`).
   - Result: **`140 passed, 0 failed, 0 warnings`** (`docs/test_logs/unified_pytest.log`, `#141`, `#142`).
6. **Alembic `f6a202d954c1` Root Cause & Recovery (`#136`, `#137`, `#141`, `#142`):**
   - **Root Cause:** Live Railway `production` Postgres `alembic_version` was stamped at `f6a202d954c1` from `origin/feature/wallet-liquid-glass` (`4d7c285`) / `origin/design/smartcard-spatial-craft` (`0f5762d`), causing all 10 recent deploys of `feature/smartcard-production-transformation` (lacking `f6a202d954c1_add_passkeys.py`) to fail `PRE_DEPLOY_COMMAND` with `Can't locate revision identified by 'f6a202d954c1'`.
   - **Fix:** Recovered `backend/alembic/versions/f6a202d954c1_add_passkeys.py` (`b9c4e1a27d03 -> f6a202d954c1`, creating `passkeys` & `passkey_challenges`) onto `release/smartcard-v1-unified` and added `test_alembic_fresh_upgrade_head_and_passkey_step` (`140/140` pass).
7. **Live Offers Provenance (`#136`, `#142`):**
   - Verified `GET https://backend-production-2a4c75aa.up.railway.app/api/v1/offers` returns `HTTP 200` with `total: 0, items: []` (zero misclassified `VERIFIED` demo offers in live `production`).
8. **R-01 Railway Postgres Backup & Recovery Drill (`2026-12-07`):**
   - Checked `create-service-backup` and `list-service-backups` on Railway `Postgres` (`0c6a9f66-6aa0-423f-a3cc-305ad788eb8b`, `production`): Railway returned `Manual backups and backup schedules are only available for Pro workspaces` (`0 backups`, `Schedules: none` on current Hobby plan).
   - **Required Backup Path on Hobby:** Run logical `pg_dump "$DATABASE_URL" -Fc` from an owner-controlled machine before destructive changes (or upgrade Railway workspace to Pro for automated volume snapshots).
   - **K-06 Migration (`d7a4c2e8f103`):** Disables (`is_active = false`) and rotates passwords of `demo@smartcard.ai`, `admin@smartcard.ai`, and `upi.student@smartcard.ai` when `ENVIRONMENT == "production"`.
