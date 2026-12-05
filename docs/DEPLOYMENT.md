# SmartCard AI — Deployment, Environment Config & Production Readiness

> **Authoritative Single Source of Truth For:** Environment Configuration · Cloud & Local Deployment · Production Readiness Checklist  
> **Derived Authoritatively From:** `backend/app/core/config.py`, `backend/.env.example`, `frontend/.env.example`, `docker-compose.yml`, `Dockerfile`s, `.github/workflows/ci-cd.yml`, `infra/terraform/`, and live Railway `production` telemetry  
> **Reconciled:** 2026-12-03

---

## 1. Environment Configuration Contract (Zero Secrets Committed)

### Backend Environment Variables (`backend/app/core/config.py` & `backend/.env.example`)

| Variable | Default (Dev) | Production Requirement / Behavior |
|---|---|---|
| `ENVIRONMENT` | `development` | Set `production` on live deployments (`staging` / `production`) |
| `DEBUG` | `false` | Keep `false` in production |
| `DATABASE_URL` | `sqlite+aiosqlite:///./smartcard_ai.db` | Managed Postgres URL; `Settings.normalize_database_url()` auto-rewrites `postgres://` and `postgresql://` to `postgresql+asyncpg://` |
| `REDIS_URL` | `None` | Optional in `Settings` (Docker Compose passes `redis://redis:6379`; currently unused by live rate limiter) |
| `SECRET_KEY` | `CHANGE-THIS-IN-PRODUCTION-USE-256-BIT-KEY` | **Startup Fail-Fast Guard:** Must be changed and `>= 32` chars when `ENVIRONMENT=production` |
| `ALGORITHM` | `HS256` | JWT signing algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `60` | Access JWT lifetime |
| `REFRESH_TOKEN_EXPIRE_DAYS` | `30` | Refresh JWT lifetime |
| `ALLOWED_ORIGINS` | `["http://localhost:3000","http://127.0.0.1:3000","https://smartcard.ai"]` | JSON array including live frontend origin (`https://frontend-production-aaf3eef2.up.railway.app`) |
| `AI_PROVIDER` | `mock` | Default router mode (`mock` \| `google` \| `openai` \| `ollama`) |
| `AI_GEMINI_MODEL` | `gemini-3.5-flash-lite` | Default low-latency Gemini model identifier |
| `AI_PII_REDACTION` | `true` | Enables PII redaction prior to external LLM routing |
| `AI_DAILY_BUDGET_INR` | `0.0` | Optional soft budget cap (`0.0` = zero spend target) |
| `GEMINI_API_KEY` / `GOOGLE_AI_API_KEY` | `None` | Enables live `google` Gemini connectivity when set (currently unset on Railway) |
| `OPENAI_API_KEY` | `None` | Enables live `openai` connectivity when set (currently unset on Railway) |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | HTTP base URL for optional self-hosted Ollama `/api/chat` |
| `GOOGLE_CLOUD_PROJECT` / `FIREBASE_PROJECT_ID` | `None` | Optional metadata identifiers surfaced in `/integration-health` |
| `RATE_LIMIT_PER_MINUTE` | `120` | Base per-IP per-route-scope request limit |
| `PORT` | `8000` (Dockerfile fallback) | Injected automatically by Railway / Cloud Run (`EXPOSE 8080`) |

### Frontend Environment Variables (`frontend/.env.example`)

| Variable | Local Default | Production Value (Railway Verified Variables) |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | `https://backend-production-2a4c75aa.up.railway.app` |
| `PORT` / `HOSTNAME` | `3000` / `0.0.0.0` | Injected at runtime (`frontend` Railway `PORT=3000`, `HOSTNAME=0.0.0.0`) |

*(Verified Railway `frontend` production variable names include `HOSTNAME`, `NEXT_PUBLIC_API_URL`, `PORT`, `RAILWAY_PUBLIC_DOMAIN`, `RAILWAY_SERVICE_BACKEND_URL`, `RAILWAY_SERVICE_FRONTEND_URL`; `Postgres` includes `DATABASE_URL`, `PG*`, `POSTGRES_*`, and `postgres-volume` mount `/var/lib/postgresql/data`.)*

---

## 2. Live Cloud Production Architecture (Railway)

SmartCard AI is **actively deployed and publicly accessible on Railway**:

- **Railway Project:** `smartcard-ai` (`cf5d09a5-a070-4310-b7b8-d433bbf63802`) · **Environment:** `production` (`87791502-ca6c-4adf-9dfc-ca5c7e74c312`) · **Region:** `iad`
- **Tracked Source Branch:** `Akshith1560/SmartCard-AI@feature/wallet-liquid-glass` (Commit `39d3635`, deployed `2026-12-03T01:53:58Z`, Open PR #4)

| Service | Railway Service ID | Public URL / Volume | Runtime & Latest Verified Health (`2026-12-03T14:38Z`) |
|---|---|---|---|
| **frontend** | `4362e66e-d8d9-4a22-83d1-849e1096fb6d` | `https://frontend-production-aaf3eef2.up.railway.app` | Next.js `14.2.35` standalone (`node server.js`, port `3000`), HTTP `200 OK` |
| **backend** | `d32a6a41-e0fc-417d-a30f-56d34a6e751c8` | `https://backend-production-2a4c75aa.up.railway.app` | FastAPI `2.0.0` (`uvicorn`), `/health` `200 OK`, `/health/ready` `200 OK`, `/live-status` `database_latency_ms=4` |
| **Postgres** | `0c6a9f66-6aa0-423f-a3cc-305ad788eb8b` | `postgres-volume` (`500 MB` @ `/var/lib/postgresql/data`) | `postgres-ssl:18` (Alembic head `b9c4e1a27d03`, `46` ORM tables + `alembic_version`) |

*Note:* Railway services use sleep-on-idle (`[SLEEPING]` observed when idle) and wake cleanly on incoming HTTP traffic.

---

## 3. Local Development & Docker Compose

### Option A — Zero-Setup Local Run (SQLite)
```bash
# Terminal 1 — Backend
cd backend
pip install -r requirements.txt
cp .env.example .env    # Set a random >=32-char SECRET_KEY if ENVIRONMENT=production
alembic upgrade head
python -m app.db.seed
uvicorn app.main:app --reload --port 8000

# Terminal 2 — Frontend
cd frontend
npm install
cp .env.example .env.local
npm run dev
```
*WSL2 + Windows Python interop caveat:* When running Windows `python.exe` against a WSL Linux path (`\\wsl.localhost\...`), store any persistent SQLite file on a native filesystem path (or use Docker PostgreSQL) to prevent cross-OS `9P` SQLite lock issues; test suites run on ephemeral in-memory SQLite cleanly.

### Option B — Docker Compose (`docker-compose.yml`)
```bash
cp backend/.env.example backend/.env
docker-compose up -d --build
docker-compose exec backend alembic upgrade head
docker-compose exec backend python -m app.db.seed
```
Starts `postgres:16-alpine` (`5432`), `redis:7-alpine` (`6379`), FastAPI `backend` (`8000`), and Next.js `frontend` (`3000`).

---

## 4. CI/CD, Google Drive Cloud Archive & Planned GCP Terraform

- **GitHub Actions (`.github/workflows/ci-cd.yml`):** Runs `backend-test` (`alembic upgrade head` + `pytest --cov=app`), `frontend-check` (`npm ci`, `tsc --noEmit`, `npm run lint`, `npm run build`), `research-dataset-audit` (`generate_research_lab.py`), and gated `deploy-cloud-run` (runs only on `main` when `vars.ENABLE_GCP_DEPLOY == 'true'`). Runs `#1` through `#7` on `main` and PR branches `#1..#3` all passed (`conclusion=success`).
- **Google Drive Cold Archive (`SmartCard_AI_Cloud`, ID `1qdJmuQVBrcDqA8zP4T8ryUIQuRXlrj6G`):** Stores organized `v1` (`166` files) and `v2` (`76` items + `smartcard-ai-v2-ecosystem-src.tar.gz`) backups & SQLite seed snapshots as of `2026-11-30`. Does **not** run compute or live DB workloads.
- **Planned GCP Blueprint (`infra/terraform/`):** Modular Terraform for `asia-south1` (`Cloud Run v2`, `Artifact Registry`, `Secret Manager`, `GCS`, anonymized `BigQuery`, `Pub/Sub`, optional `Cloud SQL` with `enable_cloud_sql = false` by default). Not yet applied (`gcloud`/`terraform` unauthenticated locally).

---

## 5. Production Readiness Matrix (Honest Current State)

| Readiness Item | Current Status | Verification / Gap |
|---|---|---|
| Live Public Frontend & API Hosting | **PASS** | Serving HTTPS `200 OK` on Railway (`39d3635`) |
| Production Database Schema & Seed Integrity | **PASS** | Postgres 18 SSL live at Alembic `b9c4e1a27d03`; `Yes Bank 7.5%` fix applied; `SELECT 1` ~`4–5ms` |
| Production `SECRET_KEY` Fail-Fast & CORS | **PASS** | Startup guard active in `ENVIRONMENT=production` |
| Automated Test Suite & Next.js Build | **PASS** | `32/32` local pytest (`2026-12-03`); GitHub Actions `#1`–`#7` `success`; `33` tests on `39d3635` |
| Live External Generative AI (`google`/`openai`) | **ACTION REQUIRED** | Add `GEMINI_API_KEY` and/or `OPENAI_API_KEY` in Railway `backend` Variables (`mock` fallback active meanwhile) |
| GitHub Branch Reconciliation (`main` vs PR #4) | **SYNCHRONIZED IN SYNC BRANCH** | `sync/knowledge-reconciliation-spatial-3d` built cleanly atop `feature/wallet-liquid-glass` (`39d3635`); PR ready without force-pushing or overwriting upstream |
| Demo Account Credentials on Live Site | **ACTION REQUIRED BEFORE PUBLIC LAUNCH** | Rotate/disable seeded demo credentials (`demo@smartcard.ai`, `admin@smartcard.ai`, `upi.student@smartcard.ai`) before opening to untrusted traffic |
| Multi-Worker Shared Rate Limiting | **PLANNED** | Back `SecurityAndRateLimitMiddleware` with Redis if scaling `backend` beyond 1 worker/replica |

---

## 6. Coordinated Railway Deployment & Rollback Proposal (Phase 1 Baseline -> V1.0)

> **Status:** Proposal only — do **not** modify Railway `production` (`87791502-ca6c-4adf-9dfc-ca5c7e74c312`) until release candidate verification passes.

### A. Current Drift & Target Release Identifiers
- **Local / GitHub Sync Branch (`sync/knowledge-reconciliation-spatial-3d`):** `ae776a0e07d03c1a1fd5c6761fd773d46e7081ea` (parent `c632525d944f83163839532e2f1e6f02564bf6af`).
- **GitHub `main`:** `3b082ff535cd0f94c393a1bec0486cf708ac8ef1` (behind `feature/wallet-liquid-glass` and `sync/knowledge-reconciliation-spatial-3d`).
- **Live Railway `production`:**
  - `backend` (`d32a6a41-e0fc-417d-a30f-56d314f751c8`): deployment `a041a482-f5e2-4757-ae70-d3997f1e6048` on `feature/wallet-liquid-glass` @ `39d3635e28f8032180ff9766b455d6a3991e58ee` (auto-deploy trigger on `feature/wallet-liquid-glass`).
  - `frontend` (`4362e66e-d8d9-4a22-83d1-849e1096fb6d`): deployment `521bbd98-7a16-4492-a0cc-e020f66e2802` on `design/smartcard-spatial-craft` @ `191b601207af0033addccb65e889274007f19d8a` (no `production` `repoTrigger` configured).
  - `Postgres` (`0c6a9f66-6aa0-423f-a3cc-305ad788eb8b`): deployment `afe599a6-fd96-4872-bd85-a39f98c4de15` (`postgres-ssl:18`).

### B. Pre-Deploy Database Backup & Restore Validation
1. Take a Railway volume/service backup of `Postgres` (`0c6a9f66-6aa0-423f-a3cc-305ad788eb8b`) **and** an encrypted logical dump via `pg_dump "$DATABASE_URL" -Fc -f pre_deploy_$(date -u +%Y%m%dT%H%M%SZ).dump` (never commit dumps to git or Drive).
2. Validate the dump in a scratch local/ephemeral Postgres instance (`pg_restore --list` + test restore + `alembic current` check) before touching `production`.

### C. Pre-Deploy Compatibility & Access-Control Verification
1. **API & Schema Compatibility:** Confirm `backend` Alembic head (`b9c4e1a27d03` or newer) is backward-compatible with `frontend/src/lib/api/endpoints.ts` (`19` v1 router modules) and `NEXT_PUBLIC_API_URL=https://backend-production-2a4c75aa.up.railway.app`.
2. **Access-Control & Private Release Gates:**
   - Verify `ENVIRONMENT=production`, `DEBUG=false`, `SECRET_KEY` >= 32 random chars, and `ALLOWED_ORIGINS` strictly scoped to `https://frontend-production-aaf3eef2.up.railway.app` (plus approved private origins).
   - Rotate/disable seeded demo credentials (`demo@smartcard.ai`, `admin@smartcard.ai`, `upi.student@smartcard.ai`) or gate registration/demo login before any non-private exposure.

### D. Coordinated Rollout Sequence
1. Merge/fast-forward the independently verified release candidate commit into `main` (never force-push).
2. Point Railway `production` `repoTriggers` for both `backend` (`d32a6a41-e0fc-417d-a30f-56d314f751c8`) and `frontend` (`4362e66e-d8d9-4a22-83d1-849e1096fb6d`) to `main` so both services track the same release SHA.
3. Deploy **`backend` first** (runs `alembic upgrade head` pre-deploy). Verify:
   - `GET https://backend-production-2a4c75aa.up.railway.app/health` -> `HTTP/2 200` (`status: "healthy"`)
   - `GET https://backend-production-2a4c75aa.up.railway.app/health/ready` -> `HTTP/2 200` (`database: "connected"`)
4. Deploy **`frontend` second**. Verify:
   - `GET https://frontend-production-aaf3eef2.up.railway.app/` -> `HTTP/2 200`
   - Direct hard-reload on `/wallet`, `/ai-agents`, `/settings`, `/settings/privacy` returns `200` with zero `ChunkLoadError` / 404 static asset failures.

### E. Exact Rollback Procedure
If any health, migration, or smoke check fails:
1. **Frontend rollback:** Redeploy/rollback Railway `frontend` (`4362e66e-d8d9-4a22-83d1-849e1096fb6d`) to pre-deploy baseline deployment `521bbd98-7a16-4492-a0cc-e020f66e2802` (`191b601207af0033addccb65e889274007f19d8a`).
2. **Backend rollback:** If an Alembic migration ran, execute `alembic downgrade <previous_revision>` against `DATABASE_URL` first (or restore `Postgres` from the pre-deploy `pg_dump`/Railway backup if schema changes are destructive), then rollback Railway `backend` (`d32a6a41-e0fc-417d-a30f-56d314f751c8`) to deployment `a041a482-f5e2-4757-ae70-d3997f1e6048` (`39d3635e28f8032180ff9766b455d6a3991e58ee`).
3. Re-run `/health` and `/health/ready` checks to confirm `200 OK` recovery.
