# SmartCard AI — Tool Availability, Compatibility & Cost Optimization Report

---

## 1. Authorized Tools vs Unconfigured Services

| Tool / Platform | Verified Status | Cost / Quota Behavior | Fallback / Low-Cost Strategy |
|---|---|---|---|
| **Google Drive (`gdrive`)** | Connected (`akshithindla1560@gmail.com`) | `118.2 / 5120.0 GB` used; $0 additional inside existing Google One plan | Cold storage, backups, Colab notebooks, anonymized datasets |
| **Google Calendar & Sheets** | Connected (`akshithindla1560@gmail.com`) | Workspace API quotas; $0 additional | Optional alert calendar sync & catalog review sheets |
| **Google Docs / Gmail / Slides** | Plugins installed; NOT signed in | Workspace API quotas | Sign in via Plugins Manager if needed |
| **Gemini API / AI Studio** | SDK/Plugin installed; `GEMINI_API_KEY` NOT SET | Free tier RPM/TPM-capped; Pay-as-you-go billed separately from Drive! | `AI_PROVIDER=mock` runs full app at $0; router enforces PII masking & complexity tiers |
| **Google Colab & Host ML** | Web Colab via Google login + Windows Python `3.13` (`torch`, `sklearn`, `numpy`) | Colab free tier / $0 local Python | Run offline experiments locally or in Colab Free Tier |
| **GCP (Cloud Run, Cloud SQL, GCS, BigQuery, Secret Mgr)** | Terraform IaC authored in [`infra/terraform/`](../infra/terraform/); `gcloud` not yet configured locally | Cloud Run/GCS/Secret Mgr/BigQuery have Always-Free tiers; **Cloud SQL has NO Always-Free tier (~$10–$35+/mo)** | `enable_cloud_sql = false` by default in Terraform; develop on SQLite ($0) and Docker Compose ($0) |
| **Firebase (Auth, App Check, Hosting)** | Skills ready; CLI/project not configured locally | Auth/App Check have Spark free tier; **App Hosting requires Blaze paid plan** | Optional opt-in after GCP/Firebase project creation |
| **NotebookLM, Google Flow, Adobe Express** | Consumer web tools; no backend APIs available locally | Subscription/web limits | Manual human research / creative design only; excluded from backend runtime dependencies |
