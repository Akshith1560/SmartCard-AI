# Cloud Architecture Topology (`CLOUD_ARCHITECTURE.md`)

> **Authoritative Infrastructure & Live Production Reference:** [DEPLOYMENT.md](DEPLOYMENT.md)  
> **Source Anchors:** `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`, `infra/terraform/{main,variables,outputs}.tf`, `infra/cloudbuild.yaml`, `.github/workflows/ci-cd.yml`  
> **Reconciled:** 2026-12-03

---

## 1. Active Live Production Topology (`Railway` — `feature/wallet-liquid-glass@39d3635`)

SmartCard AI is **actively deployed on Railway** (`smartcard-ai`, project `cf5d09a5-a070-4310-b7b8-d433bbf63802`, `iad` region):
- **Frontend Service:** Next.js `14.2.35` standalone HTTPS app (`https://frontend-production-aaf3eef2.up.railway.app`, port `3000`, sleep-on-idle enabled).
- **Backend Service:** FastAPI `2.0.0` HTTPS API (`https://backend-production-2a4c75aa.up.railway.app`, `uvicorn` on dynamic `$PORT`).
- **Database Service:** Managed Railway `postgres-ssl:18` with `500 MB` persistent volume at `/var/lib/postgresql/data` (Alembic head `b9c4e1a27d03`, `46` ORM tables).
- **Cold Backup Storage:** Google Drive `SmartCard_AI_Cloud` (`1qdJmuQVBrcDqA8zP4T8ryUIQuRXlrj6G`) holds static source tarballs & SQLite dumps (`2026-11-30`), NOT live DB or compute workloads.

---

## 2. Planned Google Cloud Blueprint (`infra/terraform/` — Unapplied)

- **Target GCP Architecture (`asia-south1`):** `Cloud Run v2` (min 0 scale-to-zero) -> `Artifact Registry` + `Cloud Build` (`infra/cloudbuild.yaml`) -> `Secret Manager` -> anonymized `BigQuery` analytics + `GCS` + `Pub/Sub` + optional `Cloud SQL` (`enable_cloud_sql = false` by default).
- **Current Status:** Modular Terraform blueprint exists in repo; **NOT YET APPLIED** (`gcloud` and `terraform` CLI credentials not provisioned).
- **Isolation & Security Controls:** Separate `dev`/`staging`/`prod`, least-privilege service accounts, encrypted secrets outside Git/frontend, verified reversible DB migrations, and budget alerts prior to cutover.
