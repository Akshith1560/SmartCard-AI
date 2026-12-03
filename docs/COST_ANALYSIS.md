# Cloud Cost Model & Quota Controls (`COST_ANALYSIS.md`)

> **Connector & Billing Tooling Details:** [COST_AND_TOOLS.md](COST_AND_TOOLS.md)  
> **Source Anchors:** `backend/app/core/config.py` (`AI_DAILY_BUDGET_INR`), `infra/terraform/` (`asia-south1` scale-to-zero config), Railway `production` service limits  
> **Reconciled:** 2026-12-03

*Vendor unit rates and real production monthly spend depend on account invoices and have not been independently fetched from external billing APIs.*

---

## 1. Monthly Cost Drivers & Guardrails

| Cost Driver | Primary Unit | Implemented & Recommended Control |
|---|---|---|
| **Web & API Compute** | Requests, vCPU-seconds, memory-GiB | Railway sleep-on-idle (`production`) or Cloud Run `min_instances = 0`; no runaway client WebGL loops (`IntersectionObserver` + `visibilitychange` sleep) |
| **PostgreSQL Storage** | Instance uptime, SSD GB, WAL/backups | Single pooled managed DB (`500 MB` Railway volume currently), indexed queries, retention rules on high-volume invocation telemetry |
| **External Generative AI** | Input/output tokens & API requests | **Deterministic `Decimal` first**; `LOW` tasks stay local (`mock`); `AI_DAILY_BUDGET_INR` (`0.0` dev default) + bounded timeouts (`timeout_ms_override`) + zero-key fallback |
| **Data Ingestion** | Scheduled fetch frequency | Manual/admin review cadence today; dedupe & staleness thresholds (`STALE_AFTER_DAYS = 14`) before enabling scheduled crawlers |
| **Payment Gateways** | Per-transaction / aggregator fee | **₹0 currently** (informational comparison only; no payment aggregator integration active) |

---

## 2. Pilot Sizing Rule (Synthetic Planning Model)

Before enabling paid traffic or external LLM keys: calculate `sessions × API calls/session × measured CPU/DB latency` plus `LLM-routed sessions × avg prompt/completion tokens`, enforce hard API provider spending caps in vendor consoles, configure billing anomaly alerts, and preserve deterministic `mock` fallback if AI quotas trip (`429`).
