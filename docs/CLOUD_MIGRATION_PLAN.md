# SmartCard AI — Staged Google Cloud Migration Plan (`CLOUD_MIGRATION_PLAN.md`)

> **Authoritative Infrastructure & Cost References:** [CLOUD_ARCHITECTURE.md](CLOUD_ARCHITECTURE.md) · [DEPLOYMENT.md](DEPLOYMENT.md) · [COST_ANALYSIS.md](COST_ANALYSIS.md)  
> **Repo IaC Anchors:** `infra/terraform/{main,variables,outputs}.tf` · `infra/cloudbuild.yaml` · `.github/workflows/ci-cd.yml`  
> **Status:** **PROPOSED / NOT STARTED** (No paid GCP resources provisioned; `gcloud` CLI is not installed/authenticated in the current container)  
> **Updated:** 2026-12-05

---

## 1. Executive Summary & Guardrails

SmartCard AI currently runs its live production environment on **Railway** (`smartcard-ai`, `iad` region, sleep-on-idle enabled) with managed PostgreSQL 18 (`postgres-ssl:18`) and cold archive backups in Google Drive (`SmartCard_AI_Cloud`).

This document defines a **staged, zero-unapproved-spend migration plan** to Google Cloud Platform (`asia-south1`, Mumbai) using the existing modular Terraform (`infra/terraform/`) and Cloud Build (`infra/cloudbuild.yaml`) definitions.

### Non-Negotiable Guardrails
1. **No Paid Provisioning Without Explicit Approval:** `enable_cloud_sql = false` and `enable_scheduler_jobs = false` remain default in `infra/terraform/variables.tf` until billing account and budget alerts (`monthly_budget_inr = 1000` default) are explicitly approved.
2. **Railway Remains Active Until Cutover:** Railway serves as the primary live host through the January 2, 2027 Private V1.0 release and January 5, 2027 First Mid examination unless an explicit migration window is approved.
3. **Zero PII in Analytics / AI:** BigQuery (`smartcard_analytics_anonymized_<env>`) stores strictly de-identified telemetry; external AI calls pass through the 9-category PII redactor in `backend/app/services/ai/router.py`.

---

## 2. Target GCP Architecture Mapping

| Capability | Current (Railway / Drive) | Target GCP Service (`asia-south1`) | Existing Repo Anchor |
|---|---|---|---|
| **Container Registry** | Railway internal builder | **Artifact Registry** (`smartcard-repo`, Docker) | `infra/terraform/main.tf#L23-L28`, `infra/cloudbuild.yaml` |
| **CI/CD Container Builds** | GitHub Actions + Railway Git trigger | **Cloud Build** (`smartcard-backend:$SHORT_SHA`, `smartcard-frontend:$SHORT_SHA`) | `infra/cloudbuild.yaml`, `.github/workflows/ci-cd.yml` (`deploy-cloud-run` gated on `vars.ENABLE_GCP_DEPLOY == 'true'`) |
| **Compute (Backend & Frontend)** | Railway `backend` & `frontend` (`iad`, sleep-on-idle) | **Cloud Run v2** (`min_instance_count = 0`, `max_instance_count = 3`, `1 vCPU`, `512Mi`, `cpu_idle = true`) | `infra/terraform/main.tf#L111-L148` (backend); frontend service to be added alongside |
| **Relational Database** | Railway `postgres-ssl:18` (`500 MB` volume, head `b9c4e1a27d03`) | **Cloud SQL for PostgreSQL 16** (`db-f1-micro`, automated backups, `enable_cloud_sql = true` when approved) | `infra/terraform/main.tf#L90-L108` |
| **Object & T&C Archive Storage** | Google Drive `SmartCard_AI_Cloud` (cold archive) | **Cloud Storage (GCS)** (`<project_id>-smartcard-assets-<env>`, uniform access, public access prevented, 180-day Nearline lifecycle) | `infra/terraform/main.tf#L31-L46` |
| **Secrets & Credentials** | Railway Environment Variables | **Secret Manager** (`smartcard-jwt-secret-<env>`, `smartcard-gemini-key-<env>`, IAM bound to `smartcard-backend-<env>` SA) | `infra/terraform/main.tf#L49-L73` |
| **Anonymized Analytics** | Local/SQLite & CSV research exports | **BigQuery** (`smartcard_analytics_anonymized_<env>`, `delete_contents_on_destroy = false`) | `infra/terraform/main.tf#L81-L87` |
| **Async Events & Schedules** | In-process / manual admin triggers | **Pub/Sub** (`smartcard-offer-freshness-<env>`) + optional **Cloud Scheduler** | `infra/terraform/main.tf#L76-L78`, `variables.tf#L23-L27` |
| **Generative AI** | `AI_PROVIDER="mock"` (or `GEMINI_API_KEY` via `google-genai`) | **Vertex AI / Gemini** (via `google-genai` SDK or Vertex endpoint, gated by `AI_DAILY_BUDGET_INR` & `AI_PII_REDACTION=true`) | `backend/app/services/ai/router.py`, `config.py` |
| **Monitoring & Alerting** | `/health`, `/health/ready`, `/live-status` | **Cloud Monitoring & Cloud Logging** (uptime checks on `/health/ready`, 5xx error rate alerts, budget anomaly alerts) | `backend/app/main.py` |

---

## 3. Staged Migration Phases

### Stage 0 — Foundation, IAM & Budget Guardrails *(Zero Compute Spend)*
- **Actions:** Authenticate `gcloud` and Terraform backend; create isolated `staging` and `prod` GCP projects (or isolated environments); enable Billing Budget Alerts (`monthly_budget_inr = 1000`); apply non-compute Terraform resources (`google_service_account`, `Artifact Registry`, `GCS`, `Secret Manager` shells, `Pub/Sub`, `BigQuery`).
- **Verification:** `terraform plan` shows zero unexpected paid instances (`enable_cloud_sql = false`); Secret Manager secrets populated out-of-band.

### Stage 1 — Container Pipeline & Staging Cloud Run
- **Actions:** Enable Cloud Build (`infra/cloudbuild.yaml`) to build and push `smartcard-backend` and `smartcard-frontend` images to Artifact Registry (`asia-south1-docker.pkg.dev`). Deploy `Cloud Run v2` services in `staging` with `min_instance_count = 0` and `AI_PROVIDER="mock"`.
- **Verification:** Staging `/health` and `/health/ready` return `200 OK`; GitHub Actions `deploy-cloud-run` job tested on `staging` before `main`.

### Stage 2 — Managed Database & Data Migration (Cloud SQL)
- **Actions:** Only upon explicit billing approval, set `enable_cloud_sql = true` to provision `smartcard-pg-<env>` (PostgreSQL 16, `db-f1-micro`, automated backups). Run `alembic upgrade head` (verifying head `b9c4e1a27d03` across all `46` ORM tables), execute `pg_dump` / `pg_restore` from Railway Postgres (without PII leakage), and validate row counts & seed integrity.
- **Verification:** `/live-status` reports healthy DB latency; all `pytest` integration tests pass against Cloud SQL staging.

### Stage 3 — Observability, Vertex AI & GCS Integration
- **Actions:** Configure Cloud Monitoring uptime checks on `/health` and `/health/ready`, error-rate alerts, and Cloud Logging structured JSON sinks. Wire GCS bucket for verified T&C snapshots and BigQuery export pipeline for anonymized savings telemetry. Optionally enable Vertex AI / Gemini with `AI_PII_REDACTION=true` and hard vendor quota caps.
- **Verification:** Synthetic alert drill, PII redaction audit on outbound AI payloads, and BigQuery schema check (`0` PII columns).

### Stage 4 — Dual-Run Validation, DNS Cutover & Rollback Readiness
- **Actions:** Run parallel smoke tests against Railway (`production`) and GCP Cloud Run (`prod`). Update `ALLOWED_ORIGINS` and `NEXT_PUBLIC_API_URL` to Cloud Run URLs. Keep Railway `production` warm/ready for instant rollback during a 72-hour observation window.
- **Rollback Plan:** Revert DNS/frontend `NEXT_PUBLIC_API_URL` back to Railway (`https://backend-production-2a4c75aa.up.railway.app`) and freeze writes if any P0 regression occurs.

---

## 4. Cost, Complexity & Risk Assessment

| Dimension | Assessment | Mitigation |
|---|---|---|
| **Cost** | **Low-to-Moderate (if controlled):** Cloud Run (`min=0`), Artifact Registry, GCS, Secret Manager, and BigQuery have generous free tiers / low idle cost. **Cloud SQL (`db-f1-micro`) has NO Always-Free tier** and incurs continuous hourly billing. | Keep `enable_cloud_sql = false` until approved; enforce `monthly_budget_inr` alerts and `AI_DAILY_BUDGET_INR` caps. |
| **Complexity** | **Moderate:** `infra/terraform/main.tf` currently defines `backend` Cloud Run only; a matching `frontend` Cloud Run service, Cloud SQL private/connector networking, and Railway-to-Cloud-SQL `pg_dump` cutover must be added. | Extend `infra/terraform/` incrementally in `staging` first; keep Dockerfiles (`$PORT` = `8080`) identical between Railway and Cloud Run. |
| **Risks** | (1) Cold-start latency on `min_instance_count = 0`; (2) Unintended Cloud SQL / Vertex AI spend; (3) Database drift during cutover; (4) Missing `gcloud` auth in current container. | (1) Accept cold starts in staging / evaluate `min=1` only for prod SLA; (2) Hard budget alerts + `mock` AI fallback; (3) Read-only maintenance window during `pg_dump`; (4) Run IaC from an authenticated CI/admin environment. |
