# Production Readiness Gates (`PRODUCTION_READINESS.md`)

> **Environment & Railway Telemetry:** [DEPLOYMENT.md](DEPLOYMENT.md)  
> **Reconciled:** 2026-12-03

*Presence of code or staging uptime never equals full commercial production certification — every item below must carry explicit verification evidence on the target release commit.*

| Readiness Domain | Current Status (`2026-12-03`) | Observed Evidence & Open Action Required Before Public Launch |
|---|---|---|
| **Correctness (`Decimal` & Rules)** | **VERIFIED** | `33/33` backend `pytest` cases pass (canonical exclusions, caps, `0.85` points, `18%` GST, reducing-balance EMI, unconfirmed stacking `null`) |
| **Security & Privacy** | **PARTIAL (`ACTION REQUIRED`)** | `SECRET_KEY` prod startup guard, `bcrypt`, `last4`-only wallet, 9-class PII mask & `0` repo secrets verified. **Open:** Disable/rotate seeded demo logins (`demo@smartcard.ai`, etc.) & back rate limiter with Redis before multi-worker scaling; obtain formal counsel sign-off ([PRIVACY_ARCHITECTURE.md](PRIVACY_ARCHITECTURE.md)) |
| **Frontend UX, Glass & Spatial 3D** | **IMPLEMENTED / VERIFYING** | `tsc --noEmit`, `next lint` (`0` warnings), and `next build` (`31` targets) pass cleanly. **Open:** Complete Playwright/device responsive capture (`320px+`), `axe` audit, and screen-reader pass |
| **Infrastructure & Database** | **LIVE ON RAILWAY (`POSTGRES 18`)** | Railway `production` (`39d3635`) serves `200 OK` on `/` & `/health/ready` with Alembic head `b9c4e1a27d03` (`46` tables). **Open:** Verify backup/restore drill & Postgres CI migration check; merge synced PR cleanly |
| **External Generative AI** | **CONFIGURATION REQUIRED** | `mock` deterministic adapter & telemetry operational; `google`/`openai` accurately report `MISSING_API_KEY` (`"Configuration Required"`) until backend API keys & cost budgets are provisioned |
| **Data Ingestion & Provenance** | **PARTIAL** | 5-tier provenance & human review queue verified; **Open:** Replace substring bank-URL matching with hostname allowlisting ([DATA_SOURCES.md](DATA_SOURCES.md)) |
| **Payment Gateways & Mobile Stores** | **PROPOSED / DEFERRED** | No live payment initiation active ([PAYMENT_INTEGRATION.md](PAYMENT_INTEGRATION.md)); Flutter unit tests require SDK runner & physical Android/iOS device testing |
