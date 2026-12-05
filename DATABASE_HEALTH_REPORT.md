# Database Health Report (`DATABASE_HEALTH_REPORT.md`)

> **Service:** Railway `Postgres` (`0c6a9f66-6aa0-423f-a3cc-305ad788eb8b`, `postgres-ssl:18`)  
> **Schema:** `46` ORM tables + `alembic_version` (Alembic head `b9c4e1a27d03`)  
> **Last Updated:** 2026-12-05 (from `#50`, `#51`, `#54`)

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
   - Result: **`67 passed, 0 failed, 0 warnings`** (`docs/test_logs/phase2_pytest.log`).
