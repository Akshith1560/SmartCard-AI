# SmartCard AI — Technical Architecture

> **Version:** 2.0.0 (Reconciled against source code, GitHub `Akshith1560/SmartCard-AI`, and live Railway production)  
> **Reconciled:** 2026-12-03  
> **Authoritative Code References:**  
> - Live Railway Backend (`feature/wallet-liquid-glass` @ `39d3635`): `https://backend-production-2a4c75aa.up.railway.app`  
> - GitHub Repository: `https://github.com/Akshith1560/SmartCard-AI` (`main` @ `3b082ff`, PR #4 `feature/wallet-liquid-glass` @ `39d3635`)  
> - Local Workspace Mirror (`2026-11-30` snapshot): `/home/akshith/.gemini/antigravity/scratch/smartcard-ai/`

---

## 1. System Architecture Overview

SmartCard AI is a **modular monolith** web, API, and mobile-companion platform designed to answer one consumer question in exact Indian Rupee (`Decimal`) terms before checkout:

> *"I am about to spend money at Merchant Y. Which payment rail yields the highest genuine Net Benefit after caps, processing/convenience fees, 18% GST, fuel surcharge, and conservative 85% reward-point realisability?"*

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  PRESENTATION TIER                                                          │
│                                                                             │
│  Web / PWA (Next.js 14.2.35 App Router, React 18, TypeScript 5, Tailwind)   │
│  ├── 30 App Router Page Routes ('use client' + Zustand + SWR/Fetch + RHF)  │
│  ├── Adaptive Liquid Glass Optics (Canvas lens map + SVG feDisplacementMap)│
│  ├── LiveActivityCapsule + SF-Inspired Symbol / SmartIcon Rendering Modes   │
│  └── Mobile Companion (Flutter MVVM + Repository in mobile/lib/, Dart)      │
└───────────────────────────────┬─────────────────────────────────────────────┘
                                │  HTTPS / JSON + JWT Bearer Auth
┌───────────────────────────────▼─────────────────────────────────────────────┐
│  APPLICATION TIER (FastAPI 2.0.0 — Async Python 3.11+ / 3.13)               │
│                                                                             │
│  Middleware: CORSMiddleware + SecurityAndRateLimitMiddleware                │
│   ├── In-memory bounded sliding-window rate limiter (MAX_BUCKETS = 2000)    │
│   └── Security headers (X-Frame-Options: DENY, nosniff, Referrer-Policy)    │
│                                                                             │
│  APIRouter (/api/v1 — 140 routes) + /health & /health/ready (142 total)     │
│   ├── Auth & DPDP (/auth — bcrypt cost 12, HS256 JWT, export & erasure)    │
│   ├── RecommendationEngine (Authoritative Decimal MONEY MATH engine)        │
│   ├── Intelligence Suites (Features 71–134 across 6 intelligence modules)    │
│   ├── MultiModelRouter (mock / google / openai / ollama + PII masking)       │
│   └── AgentOrchestrator (10 tool-grounded specialized agents)               │
└───────────────────────────────┬─────────────────────────────────────────────┘
                                │  SQLAlchemy 2.0 Async (asyncpg / aiosqlite)
┌───────────────────────────────▼─────────────────────────────────────────────┐
│  DATA TIER                                                                  │
│                                                                             │
│  PostgreSQL 18 SSL (Railway Production) · PostgreSQL 16 (Docker Compose)    │
│  SQLite aiosqlite (Zero-setup Local Dev & Ephemeral Test Fixtures)          │
│  46 Application ORM Tables + alembic_version (Alembic Head: b9c4e1a27d03)   │
│                                                                             │
│  Note on Redis: REDIS_URL config slot & docker-compose redis:7-alpine exist,│
│  but active rate limiting and session tokens currently execute statelessly  │
│  via signed JWTs and process-local memory buckets (no Redis dependency in   │
│  active Railway production).                                                │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Verified Implementation Facts vs Historical Draft Claims
This document replaces earlier November 2024 architectural assumptions:
- **Client Rendering:** All 30 Next.js page routes use client components (`'use client'`) backed by Zustand stores (`authStore`, `walletStore`, `recommendationStore`, and `activityStore` on GitHub `39d3635`) and REST calls to FastAPI rather than React Server Components querying Postgres directly.
- **Sessions & Tokens:** Access tokens (`HS256`, default `60` minutes via `ACCESS_TOKEN_EXPIRE_MINUTES`) and refresh tokens (`30` days via `REFRESH_TOKEN_EXPIRE_DAYS`) are stateless signed JWTs verified in [`backend/app/core/security.py`](../backend/app/core/security.py); there is no `refresh_tokens` table or Redis token store in the active application code.
- **Rate Limiting:** Implemented in [`SecurityAndRateLimitMiddleware`](../backend/app/middleware/security_headers.py) using per-`{client_ip}:{bucket_scope}` sliding-window deques with stale eviction above `MAX_BUCKETS = 2000` (not Redis).
- **Audit Storage:** Security and admin audit events write to **`audit_logs`** (`AuditLog`); offer verification actions append to **`verification_records`** (`VerificationRecord`). There are no `analytics_events` or `admin_audit_log` tables.

---

## 2. Backend Module & Service Structure

- **`app/main.py`:** Initializes FastAPI (`version="2.0.0"`), runs `Settings.validate_production_safety()` on startup, calls `create_all_tables()` and `seed_if_empty()`, mounts `CORSMiddleware` + `SecurityAndRateLimitMiddleware`, and exposes `/health` + `/health/ready`.
- **`app/api/v1/` (19 Endpoint Modules, 140 `@router` routes):**
  - Core: `auth`, `payment_methods`, `offers`, `recommendations`, `rewards`, `analytics`, `notifications`, `education`, `innovation`, `assistant`, `admin`.
  - Feature Suites (71–134): `payment_intel`, `financial_intel`, `shopping_intel`, `trust`, `ecosystem`, `transaction_safety`, `price_platform`.
  - AI & Provenance (`v2.0`): `ai_ecosystem` (`/api/v1/ecosystem-ai/*`).
- **`app/services/recommendation/engine.py`:** Deterministic calculation engine using `Decimal` (`ROUND_HALF_UP`). See [FINANCIAL_RULES_AND_ENGINE.md](FINANCIAL_RULES_AND_ENGINE.md) for the exact implemented formulas.
- **`app/services/ai/` (`router.py`, `agents.py`, `assistant.py`):** Multi-model complexity routing (`LOW`/`MEDIUM`/`HIGH`), 9-category PII redaction (`inspect_and_redact_pii`), numeric invariant verification (`verify_numeric_grounding`), and 10 specialized agents. See [AI_AGENTS.md](AI_AGENTS.md).
- **`app/services/intelligence/`:** Domain services implementing Features 71–134 (`payment_intel.py`, `financial_intel.py`, `shopping_intel.py`, `trust_intel.py`, `ecosystem_intel.py`, `transaction_safety.py`, `price_intel.py`, `experience_platform.py`, `data_pipeline.py`).

---

## 3. Repository & Deployment Divergence Notice

Active source history currently spans **three synchronized milestones**:
1. **Live Production & Latest Code (`39d3635` — `2026-12-02` / deployed `2026-12-03`):** GitHub PR #4 branch `feature/wallet-liquid-glass` (matching `development/project-reality`). Powers live Railway `frontend` and `backend` services; adds canvas-generated SVG displacement Liquid Glass (`LiquidSurface.tsx`, `Slider.tsx`, `Symbol.tsx`), 2.5D card artwork (`WalletArtwork.tsx`), Flutter `SmartCardGlassSurface`, SBI Cashback canonical `card_product.name` exclusion hardening, `payment_intel.py` unconfirmed-stacking disclosure, and 33 backend test functions.
2. **GitHub `main` (`3b082ff` — `2026-12-01`):** Includes merged PRs #1–#3 (UI feature-number cleanup, adaptive glass optics) ahead of local scratch. All 7 GitHub Actions CI runs (`#1`–`#7`) completed with `conclusion=success`.
3. **Local Workspace (`2026-11-30`):** Contains all backend migrations through `b9c4e1a27d03`, `/ai-agents` full rebuild, and 32 passing local `pytest` tests (`32 passed, 3 warnings in 28.11s` verified `2026-12-03`), without PR #1–#4 commits pulled locally yet.

---

## 4. Offline Research & Multi-Platform Architecture

- **Offline Research Lab (`research/`):** 11 `.ipynb` notebooks (nbformat v4.5), 3 anonymized zero-PII benchmark CSV datasets (`indian_cards_catalog.csv`, `mcc_merchant_samples.csv`, `synthetic_spend_scenarios.csv`), and [`verify_notebooks.py`](../research/scripts/verify_notebooks.py). Strictly isolated from live production traffic and databases.
- **Flutter Mobile Client (`mobile/`):** Shared Dart MVVM + Repository client mirroring Apple HIG & SmartCard tokens ([`smartcard_theme.dart`](../mobile/lib/ui/core/theme/smartcard_theme.dart) + [`smartcard_glass_surface.dart`](MOBILE_FLUTTER.md) on `39d3635`). Compiles via Android SDK (`adb.exe` present on Windows host after Flutter SDK install) or macOS + Xcode for iOS.
- **Cloud Topologies:**
  - **Active Hosted Cloud (Railway):** `frontend`, `backend`, and `Postgres` (PostgreSQL 18 + `500 MB` volume) in Railway `production`. See [DEPLOYMENT.md](DEPLOYMENT.md).
  - **Planned / Unapplied Cloud IaC (`infra/terraform/`):** Modular Google Cloud Run v2 + Artifact Registry + Secret Manager + GCS + BigQuery + opt-in Cloud SQL (`enable_cloud_sql = false`) blueprint for `asia-south1`.

---

## 5. Scalability & Evolution Constraints

- **Stateless Horizontal Scaling Ready (except Rate Limiter):** Application logic and JWT auth are stateless; migrating `SecurityAndRateLimitMiddleware._buckets` to Redis is required if scaling beyond 1 uvicorn worker/replica with shared per-IP rate limits.
- **Zero Sensitive Credential Policy:** Platform architecture deliberately excludes full PANs, CVVs, PINs, OTPs, Aadhaar, and bank passwords from collection, schemas, and logs to stay out of PCI-DSS Cardholder Data Environment (CDE) scope.
- **International Expansion Path:** Core math is decimal/percentage-based, with `Feature 104` (`/api/v1/ecosystem/global-translator`) providing informational rail educational comparisons (SEPA, FPS, PIX, PayNow) ahead of multi-currency ledger migrations.
