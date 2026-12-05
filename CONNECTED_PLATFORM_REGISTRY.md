# Connected Platform Registry (`CONNECTED_PLATFORM_REGISTRY.md`)

> **Scope:** Authoritative inventory of all connected, partially connected, and disconnected platforms/tools for SmartCard AI.  
> **Security Rule:** No secret values, API keys, or OAuth tokens are recorded here.  
> **Last Verified:** 2026-12-05 (from `list_plugin_accounts`, `#7`, `#12`, and repo config)

---

## 1. Source Control & CI/CD

| Platform | Identifier / Account / Endpoint | Connection Status | Capabilities & Notes |
|---|---|---|---|
| **GitHub** | `https://github.com/Akshith1560/SmartCard-AI.git` (`origin`) | **Connected (Git Remote)** | Active branches: `sync/knowledge-reconciliation-spatial-3d` (`c632525d`), `feature/wallet-liquid-glass` (`39d3635e`), `main` (`3b082ff5`), `origin/docs/smartcard-intelligence-package`. `gh` CLI is not installed in the current Linux container. |
| **GitHub Actions** | `.github/workflows/ci-cd.yml` | **Active (GitHub-hosted)** | Triggers on `push` to `main`/`develop` and `pull_request` to `main`. Jobs: `backend-test`, `frontend-check`, `research-dataset-audit`, and gated `deploy-cloud-run` (`refs/heads/main && vars.ENABLE_GCP_DEPLOY == 'true'`). Does **not** trigger on `sync/knowledge-reconciliation-spatial-3d`. |

---

## 2. Cloud Hosting & Databases

| Platform | Identifier / Account / Endpoint | Connection Status | Capabilities & Notes |
|---|---|---|---|
| **Railway (Project)** | `smartcard-ai` (`cf5d09a5-a070-4310-b7b8-d433bbf63802`), env `production` (`87791502-ca6c-4adf-9dfc-ca5c7e74c312`), region `iad` | **Connected (Live Production)** | Accessible via `railway_mcp` / GraphQL; `railway` CLI via Windows interop hung when tested. |
| **Railway `backend`** | Service `d32a6a41-e0fc-417d-a30f-56d34a6e751c8` · `https://backend-production-2a4c75aa.up.railway.app` | **Connected (`HTTP 200`)** | FastAPI `2.0.0` (`uvicorn`), deployed `39d3635e` (`feature/wallet-liquid-glass`, deployment `a041a482-f5e2-4757-ae70-d3997f1e6048`). `repoTriggers`: `docs/knowledge-reconciliation`, `fix/financial-source-provenance`, `feature/wallet-liquid-glass`. |
| **Railway `frontend`** | Service `4362e66e-d8d9-4a22-83d1-849e1096fb6d` · `https://frontend-production-aaf3eef2.up.railway.app` | **Connected (`HTTP 200`)** | Next.js `14.2.35` standalone, deployed `191b6012` (`design/smartcard-spatial-craft`, deployment `521bbd98-7a16-4492-a0cc-e020f66e2802`). `repoTriggers`: `fix/financial-source-provenance`, `docs/knowledge-reconciliation`. |
| **Railway `Postgres`** | Service `0c6a9f66-6aa0-423f-a3cc-305ad788eb8b` · `postgres-volume` (`500 MB` @ `/var/lib/postgresql/data`) | **Connected (`DB Ready`)** | Managed `postgres-ssl:18`, Alembic head `b9c4e1a27d03` (`46` ORM tables). No `repoTriggers`. |
| **Google Cloud Platform (GCP)** | Blueprint in `infra/terraform/` (`asia-south1`) | **Not Provisioned / Unauthenticated** | `gcloud` and `terraform` CLI credentials are not present in this container. Zero paid GCP resources provisioned ([CLOUD_MIGRATION_PLAN.md](docs/CLOUD_MIGRATION_PLAN.md)). |

---

## 3. Google Workspace & Archive Storage

| Platform / Plugin | Account Identity | Connection Status | SmartCard AI Scope & Notes |
|---|---|---|---|
| **Google Drive (`gdrive`)** | `akshithindla1560@gmail.com` | **Connected (OAuth2)** | Holds `SmartCard_AI_Cloud` (`1qdJmuQVBrcDqA8zP4T8ryUIQuRXlrj6G`) with 10 subfolders (`00_Project_Management` `1F4-hMymm73OyCBIb4kNfHGSheYlFEyQv`, `05_Documentation` `1kc_kqe5K0C6s7mmuEytnG3vgr63nS-q7`, etc.) and `README_CLOUD_WORKSPACE.md` (`1uJjHJ8bmhN6mxUxmeKNZ8QlSIbYBip2c`). Cold archive only (last modified `2026-11-30`). |
| **Google Docs (`gdocs`)** | `akshithindla1560@gmail.com` | **Connected (OAuth2)** | Scopes: `documents`, `drive`, `userinfo.email`. |
| **Google Sheets (`gsheets`)** | `akshithindla1560@gmail.com` | **Connected (OAuth2)** | Scopes: `spreadsheets`, `drive`, `userinfo.email`. |
| **Google Slides (`gslides`)** | `akshithindla1560@gmail.com` | **Connected (OAuth2)** | Scopes: `presentations`, `docs`, `drive`, `userinfo.email` (recently connected; was disconnected during initial `#7` check). |
| **Google Calendar (`gcalendar`)** | `akshithindla1560@gmail.com` | **Connected (OAuth2)** | Scopes: `calendar`, `userinfo.email`. |
| **Gmail (`gmail`)** | `akshithindla1560@gmail.com` | **Connected (OAuth2)** | Scopes: `gmail.modify`, `gmail.compose`, `gmail.send`, `userinfo.email`. |

---

## 4. AI Providers & Optional Observability / Design Plugins

| Platform / Service | Configuration Anchor | Status | Notes |
|---|---|---|---|
| **AI Router (`mock` fallback)** | `backend/app/services/ai/router.py`, `AI_PROVIDER="mock"` | **Active (Default)** | Deterministic grounded fallback (`smartcard-grounded-v1`) active in Railway `production` (`ai_default_provider: "mock"`). |
| **Google Gemini (`google-genai`)** | `GEMINI_API_KEY` / `GOOGLE_AI_API_KEY` | **Unconfigured (`MISSING_API_KEY`)** | Code integrated; key not set in Railway `production` (`AI_DAILY_BUDGET_INR=0.0`). |
| **OpenAI (`openai`)** | `OPENAI_API_KEY` | **Unconfigured (`MISSING_API_KEY`)** | Code integrated; key not set in Railway `production`. |
| **Ollama (`ollama`)** | `OLLAMA_BASE_URL` | **Local-Only Default** | Defaults to `http://localhost:11434`; not active in Railway `production`. |
| **Figma (`figma_figma`)** | Antigravity Plugin | **Inaccessible (`ACCESS_REQUIRED`)** | OAuth sign-in not completed (`PROJECT_KNOWLEDGE_INDEX.md`). |
| **Better Stack / Grafana Cloud** | Antigravity Plugins | **Inaccessible (`ACCESS_REQUIRED`)** | OAuth sign-in not completed (`PROJECT_KNOWLEDGE_INDEX.md`). |
