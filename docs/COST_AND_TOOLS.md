# SmartCard AI — Connector, Tool Availability & Cost Optimization Matrix

> **Reconciled:** 2026-12-03 from live plugin auth checks (`list_plugin_accounts`), connected MCP workspace scans, and Railway/GitHub billing state.

---

## 1. Authorized Connectors, MCPs & Platforms Inspected

| Service / Tool | Verified Auth Status (`2026-12-03`) | SmartCard AI Findings & Role | Cost / Billing Behavior |
|---|---|---|---|
| **GitHub (`Akshith1560/SmartCard-AI`)** | Public repo + **CodeRabbit** GitHub app connected | Source of truth for latest code (`main` @ `3b082ff`; Open PR #4 `feature/wallet-liquid-glass` @ `39d3635`), Actions CI `#1..#7` | $0 Free tier (`gh` CLI absent in WSL; public REST API & CodeRabbit MCP inspected) |
| **Railway (`railway_mcp`)** | Connected (`Akshith Indla's Projects`) | Live production host for `frontend`, `backend`, and `Postgres` (`smartcard-ai`) | Sleep-on-idle enabled (`[SLEEPING]` when idle); keep replicas = `1` |
| **Google Drive (`gdrive` CLI)** | OAuth connected (`akshithindla1560@gmail.com`) | `SmartCard_AI_Cloud` (`1qdJmuQVBrcDqA8zP4T8ryUIQuRXlrj6G`) archive & v2 tarball + `google-apps.project` `SmartCard AI` (`1Tkk8lij9snon63nxFmajMjSp1VKHSyOZ`) | Within existing Google One `5 TB` plan (`~119 GB` used; $0 additional) |
| **Google Workspace (`gdocs`, `gsheets`, `gmail`, `gcalendar`)** | OAuth connected (`akshithindla1560@gmail.com`) | Optional doc/sheet export & calendar alerts; zero hidden SmartCard Docs found | $0 within Google account |
| **CodeRabbit (`coderabbit_coderabbit`)** | Connected (`repository_id: 1478302720`) | Tracks `SmartCard-AI`; PR #4 review `pending` (`reason: base_branch_excluded`); `0` security scans logged | Plan-based GitHub PR integration |
| **Notion / Linear / Canva / ClickUp / Cloudflare / Supabase / Vercel / Sentry / MongoDB Atlas / Clerk** | Connected & Inspected | **No SmartCard AI project resources stored** in any of these workspaces (`Supabase=0`, `Vercel=0`, `Sentry=0`, `MongoDB=0`, `Cloudflare zones/workers=0`, `Notion/Linear/Canva/ClickUp` generic/personal items only) | $0 incurred |
| **Local Python ML + Google Colab** | Windows Python `3.13.1` + Web Colab (`akshithindla1560@gmail.com`) | Offline `research/` notebook validation & model evaluation (`11` notebooks, `3` CSVs) | $0 local CPU / Colab free tier |
| **Gemini API / OpenAI API** | Backend adapters implemented; **API keys UNSET on Railway & local** | Multi-Model AI Router falls back cleanly to zero-cost `mock` deterministic adapter; external providers honestly report `MISSING_API_KEY` | $0 spent; PAYG or capped Free tier only if user supplies keys |
| **Google Cloud / Terraform / Firebase** | IaC authored in `infra/terraform/`; local `gcloud`/`firebase` CLIs unauthenticated | Planned `asia-south1` scale-to-zero Cloud Run blueprint (`enable_cloud_sql = false`) | $0 until explicitly provisioned (`Cloud SQL` has no Always-Free tier) |

---

## 2. Services Requiring Authorization (`ACCESS_REQUIRED`)

These installed plugins/tools could **not** be queried because OAuth sign-in or CLI credentials have not yet been granted:
1. **`figma_figma` (Figma MCP):** Plugin installed, waiting on user sign-in -> Figma design files (if any exist) remain uninspected.
2. **`gslides` (Google Slides Plugin):** OAuth not connected -> Presentation decks (if any) uninspected via CLI.
3. **`betterstack_betterstack` (Better Stack MCP):** Waiting on user sign-in -> Observability dashboards/logs uninspected.
4. **`grafana-cloud-mcp_grafana-cloud` (Grafana Cloud MCP):** Waiting on user sign-in -> Metrics/traces uninspected.
5. **Local DevOps CLIs (`gh`, `git`, `flutter`, `docker`, `gcloud`, `firebase`):** Absent/unauthenticated inside WSL Debian PATH (`git.exe` exists on Windows host, `adb.exe` on Windows Android SDK).

---

## 3. Cost Optimization Principles Enforced

1. **Zero Forced LLM Spend:** `AI_PROVIDER=mock` handles full deterministic payment math, parsing, and all 10 agents at `$0.00`. When external keys are added, `LOW` complexity avoids frontier token cost, PII is stripped first, and `verify_numeric_grounding()` prevents hallucinated figures.
2. **Scale-to-Zero Architecture:** Active Railway services sleep when idle; Terraform `Cloud Run` sets `min_instance_count = 0` and defaults `enable_cloud_sql = false` so staging/dry-runs never incur idle PostgreSQL charges (~$10–$35+/mo).
3. **Storage Efficiency:** Regenerable caches (`node_modules`, `.next`, `__pycache__`) remain excluded from Google Drive backups (`~851.9 MB` reclaimed locally on Nov 30).
