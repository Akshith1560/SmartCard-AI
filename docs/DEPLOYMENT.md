# SmartCard AI — Deployment & Operations Guide

> Covers local Docker Compose deployment, production PostgreSQL + Alembic setup, environment secrets, backups, and health monitoring.

---

## 1. Environment Configuration

### Backend (`backend/.env`)
```env
DATABASE_URL=postgresql+asyncpg://smartcard:STRONG_PASSWORD@postgres:5432/smartcard_ai
SECRET_KEY=<64-char-random-hex>
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
REFRESH_TOKEN_EXPIRE_DAYS=30
ALLOWED_ORIGINS=["https://app.smartcard.ai"]
AI_PROVIDER=mock   # mock | openai | google
OPENAI_API_KEY=
GOOGLE_AI_API_KEY=
RATE_LIMIT_PER_MINUTE=120
DEBUG=false
```

Generate a cryptographically secure `SECRET_KEY`:
```bash
python3 -c "import secrets; print(secrets.token_hex(32))"
```

### Frontend (`frontend/.env.local`)
```env
NEXT_PUBLIC_API_URL=https://api.smartcard.ai
```

---

## 2. Docker Compose Deployment

```bash
# Build and start PostgreSQL, Redis, FastAPI backend, and Next.js frontend
docker-compose up -d --build

# Run database migrations and seed initial catalog
docker-compose exec backend alembic upgrade head
docker-compose exec backend python -m app.db.seed
```

Verify health:
```bash
curl http://localhost:8000/health
# Expected: {"status":"healthy","service":"SmartCard AI","version":"1.0.0"}
```

---

## 3. Database Migrations (Alembic)

```bash
cd backend
alembic upgrade head
```

---

## 4. Production Hardening Checklist

1. **TLS & Reverse Proxy:** Terminate HTTPS (TLS 1.3) in front of Next.js (`:3000`) and FastAPI (`:8000`) via NGINX, Cloudflare, or ALB.
2. **PostgreSQL SSL & Backups:** Enable automated daily snapshots (`pg_dump` / managed RDS backups) with point-in-time recovery.
3. **Secrets Manager:** Inject `SECRET_KEY`, `DATABASE_URL`, and optional AI keys via AWS Secrets Manager / GCP Secret Manager / Vault instead of committed `.env` files.
4. **Demo Credentials:** Change or remove seeded demo passwords (`demo@smartcard.ai`, `admin@smartcard.ai`) before opening public registration.
5. **Monitoring:** Scrape `/health` and `/health/ready` every 30s and monitor HTTP 429/5xx rates and `audit_logs` + `ai_model_invocations` telemetry.

---

## 5. Google Cloud Run & Terraform Blueprint

```bash
cd infra/terraform
terraform init
terraform plan -var="project_id=YOUR_GCP_PROJECT_ID"
```

- `backend/Dockerfile` honours Cloud Run's dynamic `${PORT:-8000}` and runs as unprivileged user `smartcard`.
- Set `ENVIRONMENT=production` together with a ≥32-char `SECRET_KEY` (startup guard rejects default secret in production).
- Note for **WSL2 + Windows Python interop**: store local SQLite files on a native filesystem path (e.g. Windows `%TEMP%` or Linux `/home/...` with Linux Python) to avoid cross-OS `9P` SQLite lock errors during Alembic runs.
