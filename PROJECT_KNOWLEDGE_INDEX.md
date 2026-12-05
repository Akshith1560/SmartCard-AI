# SmartCard AI — Project Knowledge Index (`PROJECT_KNOWLEDGE_INDEX.md`)

> **Central Authoritative Navigation Hub** for the SmartCard AI repository, cloud infrastructure, design system, financial rules, testing, and Claude knowledge configuration.  
> **Onboarding Entry:** [START_HERE.md](START_HERE.md) · **Target Milestones:** Private V1.0 **January 2, 2027** · First Mid Exam **January 5, 2027** ([docs/ROADMAP.md](docs/ROADMAP.md))  
> **Last Reconciled:** 2026-12-05 (`sync/knowledge-reconciliation-spatial-3d` @ `ae776a0`+)  
> **Live Production:** [`https://frontend-production-aaf3eef2.up.railway.app`](https://frontend-production-aaf3eef2.up.railway.app) · **API Swagger:** [`https://backend-production-2a4c75aa.up.railway.app/docs`](https://backend-production-2a4c75aa.up.railway.app/docs) · **GitHub:** [`Akshith1560/SmartCard-AI`](https://github.com/Akshith1560/SmartCard-AI)

**Status Legend:** `existing` (reused verified) · `updated` (reconciled against live code/infra) · `consolidated` (merged duplicate/scattered truths) · `newly created` (added where no equivalent existed) · `inaccessible` (`ACCESS_REQUIRED` / unauthenticated plugin)

---

## Single Source of Truth Registry (All 16 Core Subjects)

| # | Core Subject | Authoritative Document / Resource | Status |
|---:|---|---|---|
| 1 | **Product requirements** | [docs/FEATURE_INVENTORY.md](docs/FEATURE_INVENTORY.md) & [docs/INNOVATION_LAB.md](docs/INNOVATION_LAB.md) | `updated` |
| 2 | **Architecture** | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | `updated` |
| 3 | **API contracts (`142` ops)** | [docs/API.md](docs/API.md) (+ live `/openapi.json`) | `updated` |
| 4 | **Database schema (`46` ORM tables)** | [docs/DATABASE.md](docs/DATABASE.md) | `updated` |
| 5 | **Environment configuration** | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) §1 (+ `.env.example`, `config.py`) | `consolidated` |
| 6 | **Financial rules (`Decimal` math)** | [docs/FINANCIAL_RULES_AND_ENGINE.md](docs/FINANCIAL_RULES_AND_ENGINE.md) | `newly created` |
| 7 | **Feature registry (`1–134` + `v2.0`)** | [docs/FEATURE_INVENTORY.md](docs/FEATURE_INVENTORY.md) | `updated` |
| 8 | **Design system** | [docs/APPLE_DESIGN_AND_GLASS_SYSTEM.md](docs/APPLE_DESIGN_AND_GLASS_SYSTEM.md) §1 | `consolidated` |
| 9 | **Liquid Glass engine** | [docs/APPLE_DESIGN_AND_GLASS_SYSTEM.md](docs/APPLE_DESIGN_AND_GLASS_SYSTEM.md) §2 *(GitHub `39d3635`)* | `newly created` |
| 10 | **Spatial 3D engine (2.5D + Adaptive WebGL2)** | [docs/APPLE_DESIGN_AND_GLASS_SYSTEM.md](docs/APPLE_DESIGN_AND_GLASS_SYSTEM.md) §3 | `updated` |
| 11 | **Motion system** | [docs/APPLE_DESIGN_AND_GLASS_SYSTEM.md](docs/APPLE_DESIGN_AND_GLASS_SYSTEM.md) §4 (+ `motion.ts`) | `newly created` |
| 12 | **Security** | [docs/SECURITY.md](docs/SECURITY.md) | `updated` |
| 13 | **Testing** | [docs/TESTING_AND_QUALITY.md](docs/TESTING_AND_QUALITY.md) | `newly created` |
| 14 | **Deployment** | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) §§2–4 | `updated` |
| 15 | **Production readiness** | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) §5 | `consolidated` |
| 16 | **Development roadmap** | [docs/ROADMAP.md](docs/ROADMAP.md) · [PROJECT_STATUS.md](PROJECT_STATUS.md) · [docs/INNOVATION_LAB.md](docs/INNOVATION_LAB.md) | `updated` |

---

## 01 — Project Intelligence

| Resource | Authoritative Location | Status | Notes |
|---|---|---|---|
| Platform Entry Guide | [START_HERE.md](START_HERE.md) · [README.md](README.md) | `updated` | Onboarding entry, quickstart, live URLs, verified test/build summary |
| Project Status & Handoff | [PROJECT_STATUS.md](PROJECT_STATUS.md) · [SESSION_HANDOFF.md](SESSION_HANDOFF.md) | `newly created` | Measurable gate status, Jan 2 / Jan 5 milestones, and session handoff |
| Connected Platforms & Sync | [CONNECTED_PLATFORM_REGISTRY.md](CONNECTED_PLATFORM_REGISTRY.md) · [PLATFORM_SYNC_STATUS.md](PLATFORM_SYNC_STATUS.md) | `newly created` | Authoritative platform inventory, commit drift, and Drive file IDs |
| Phase 1 & 2 Test Results | [TEST_RESULTS.md](TEST_RESULTS.md) | `updated` | `67/67` backend pytest (`0` warnings), `31/31` Next.js build, `research/.venv`, live browser baseline |
| Phase 2 Audit & Resilience Reports | [BACKUP_AND_RECOVERY_PLAN.md](BACKUP_AND_RECOVERY_PLAN.md) · [DATABASE_HEALTH_REPORT.md](DATABASE_HEALTH_REPORT.md) · [UI_QUALITY_AUDIT.md](UI_QUALITY_AUDIT.md) | `newly created` | Postgres 18 backup/restore options, SSL/pool/bootstrap hardening, and `30`-route UI audit |
| Master Feature Inventory | [docs/FEATURE_INVENTORY.md](docs/FEATURE_INVENTORY.md) | `updated` | Features `1–134`, `v2.0` ecosystem modules, PR #1–#4 state, exclusions |
| Innovation Lab R&D Specs | [docs/INNOVATION_LAB.md](docs/INNOVATION_LAB.md) | `updated` | `IL-01`–`IL-10` 10-point specs + live PostgreSQL voting note (`a4d8e2c19f01`) |
| Competitor Research Matrix | [docs/COMPETITOR_ANALYSIS.md](docs/COMPETITOR_ANALYSIS.md) | `existing` | CRED, CheQ, Kiwi, super.money, SaveSage, CardKhata, MaxRewards, CardPointers, Kudos, Curve, Snoop |
| Consumer User Guide | [docs/USER_GUIDE.md](docs/USER_GUIDE.md) | `existing` | UPI/no-card/minor onboarding, `/analyse`, `/emi`, `/rewards`, DPDP controls |
| Connector & Cost Governance | [docs/COST_AND_TOOLS.md](docs/COST_AND_TOOLS.md) | `updated` | Inspected services, unauthenticated plugins, zero-spend fallback policy |
| Colab & ML Research Lab | [docs/COLAB_LAB.md](docs/COLAB_LAB.md) · [research/README.md](research/README.md) | `existing` | 11 nbformat v4.5 notebooks + 3 zero-PII CSVs; strict production isolation |
| License | [LICENSE](LICENSE) | `existing` | MIT License (2026 SmartCard AI) |
| Legacy PDF Snapshot *(Historical)* | `/mnt/c/Users/panen/Downloads/SmartCard AI.pdf` (Drive `15dDGXZ8NztYmmWrcyy0-l17TocJpHHpy`) | `existing` *(OUTDATED snapshot)* | Early 11-page scaffold summary ("23 tables, 21 screens, Building") — do not use as spec |
| Knowledge Reconciliation Audit | [knowledge-reconciliation-report.md](knowledge-reconciliation-report.md) | `newly created` | Complete 12-column inventory, cross-service audit & sync ledger |

---

## 02 — Engineering and Source Code

| Resource | Authoritative Location | Status | Notes |
|---|---|---|---|
| System Architecture | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | `updated` | FastAPI modular monolith, Next.js 14 client state, Railway + GitHub `39d3635` sync |
| API Contract Reference (`142` ops) | [docs/API.md](docs/API.md) | `updated` | Matches live Railway `/openapi.json` & verified FastAPI auth dependencies |
| Database Schema & Migrations | [docs/DATABASE.md](docs/DATABASE.md) | `updated` | `46` ORM tables + `alembic_version`, `6` migrations through `b9c4e1a27d03`, exact seed counts |
| Flutter Mobile Architecture | [docs/MOBILE_FLUTTER.md](docs/MOBILE_FLUTTER.md) · *(overlaps [mobile/README.md](mobile/README.md))* | `updated` / `consolidated` | MVVM client, Apple HIG theme tokens & `SmartCardGlassSurface` (`39d3635`); iOS requires macOS |
| GitHub Repository & Branches | `https://github.com/Akshith1560/SmartCard-AI` (`main` @ `3b082ff`, PR #4 `feature/wallet-liquid-glass` @ `39d3635`) | `existing` | Latest UI/engine code live on `39d3635`; `main` + CI #1–#7 `success` |
| Backend Core Source | `backend/app/` (`main.py`, `core/`, `models/`, `api/v1/endpoints/`, `services/`) | `existing` | Async Python FastAPI + SQLAlchemy 2.0 + 19 endpoint modules |
| Frontend Web Source (`30` routes) | `frontend/src/` (`app/`, `components/`, `lib/`, `styles/`) + PR #4 UI updates on GitHub `39d3635` | `existing` | Next.js `14.2.35` (`30` App Router page routes / `31` build targets) |

---

## 03 — Apple and Spatial Design

| Resource | Authoritative Location | Status | Notes |
|---|---|---|---|
| Apple HIG, Liquid Glass, Spatial 3D & Motion Spec | [docs/APPLE_DESIGN_AND_GLASS_SYSTEM.md](docs/APPLE_DESIGN_AND_GLASS_SYSTEM.md) | `consolidated` / `updated` | Covers light/OLED dark tokens, canvas `<feDisplacementMap>` optics (`LiquidSurface`), CSS 2.5D `WalletArtwork`, Adaptive WebGL2 3D (`SpatialCardCanvas`, `SpatialWalletStage`, `spatialQualityStore`), WebGPU probe honesty, `Symbol`/`SmartIcon`, `LiveActivityCapsule`, `SPRING_*` motion, & Flutter `SmartCardGlassSurface` |
| Motion Presets Source | [frontend/src/lib/motion.ts](frontend/src/lib/motion.ts) | `existing` | `SPRING_SNAPPY`, `SPRING_SMOOTH`, `SPRING_GENTLE`, `EASE_APPLE` |
| Tailwind & CSS Tokens | [frontend/tailwind.config.ts](frontend/tailwind.config.ts) · `frontend/src/styles/{globals,workspace}.css` (`39d3635`) | `existing` | `:root` / `.dark`, `.high-contrast`, `.reduced-transparency`, `.inset-panel`, `.shell-underlay` |
| Figma Design Files | Figma Plugin (`figma_figma`) | `inaccessible` | `ACCESS_REQUIRED` — OAuth sign-in not completed by user |

---

## 04 — Financial Intelligence

| Resource | Authoritative Location | Status | Notes |
|---|---|---|---|
| Deterministic Financial Rules & Formulas | [docs/FINANCIAL_RULES_AND_ENGINE.md](docs/FINANCIAL_RULES_AND_ENGINE.md) | `newly created` | `Decimal` `ROUND_HALF_UP`, `GST=0.18`, `FUEL=0.01`, `0.85` realisability, net-spend base rewards, canonical `CardProduct.name` exclusion fix (`39d3635`), unconfirmed stacking honesty, Feature 130 caps & `is_net_cost`, EMI formula |
| Recommendation Engine Source | [backend/app/services/recommendation/engine.py](backend/app/services/recommendation/engine.py) | `existing` | Enhanced in `39d3635` for canonical card exclusion matching |
| Intelligence Domain Services | `backend/app/services/intelligence/` (`payment_intel`, `financial_intel`, `shopping_intel`, `trust_intel`, `ecosystem_intel`, `transaction_safety`, `price_intel`, `experience_platform`, `data_pipeline`) | `existing` | Implements Features `71–134` & Section 7 data provenance |
| Offline Benchmark Experiments | `research/experiments/baseline_benchmark.json` + `research/datasets/*.csv` | `existing` | `11` notebooks verified; `0` PII in CSV benchmarks |

---

## 05 — Bugs, Testing and Security

| Resource | Authoritative Location | Status | Notes |
|---|---|---|---|
| Testing, CI/CD & Bug Ledger | [docs/TESTING_AND_QUALITY.md](docs/TESTING_AND_QUALITY.md) | `newly created` | `33/33` backend pytest verified, GH Actions `#1–#7`, Bugs 01–06 + PR #1–#4 ledger, unexecuted Flutter test caveat |
| Security, Privacy & DPDP Governance | [docs/SECURITY.md](docs/SECURITY.md) | `updated` | Zero CVV/PIN/PAN, `bcrypt` 12, HS256 JWT, `MAX_BUCKETS=2000` limiter, 9-category PII masking, `validate_production_safety`, DPDP export/erasure |
| Automated Test Suites | `backend/tests/` (`5` test suites + `conftest.py`) & `mobile/test/payment_models_test.dart` | `existing` | Backend async SQLite fixtures; Flutter awaiting Dart SDK |
| Better Stack Telemetry Logs | Better Stack Plugin (`betterstack_betterstack`) | `inaccessible` | `ACCESS_REQUIRED` — sign-in needed if external alerting logs are connected |

---

## 06 — Cloud and Production

| Resource | Authoritative Location | Status | Notes |
|---|---|---|---|
| Deployment, Env Contract & Prod Readiness | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | `updated` / `consolidated` | Complete env var contract, live Railway prod services & URLs, Docker/SQLite quickstarts, Terraform `enable_cloud_sql=false`, honest gaps |
| Railway Production Services | Project `cf5d09a5-a070-4310-b7b8-d433bbf63802` (`production`: `frontend`, `backend`, `Postgres`) | `existing` (Live) | Deployed `2026-12-03T01:53:58Z` from `39d3635`; sleep-on-idle enabled |
| Google Drive Workspace (`SmartCard_AI_Cloud`) | Drive Folder [`1qdJmuQVBrcDqA8zP4T8ryUIQuRXlrj6G`](https://drive.google.com/drive/folders/1qdJmuQVBrcDqA8zP4T8ryUIQuRXlrj6G) | `existing` (Nov 30 backup) | Folders `00`–`09`, `v1`+`v2` tarballs & SQLite seed dumps; needs sync for Dec 1–3 GitHub PR #1–#4 & doc reconciliation |
| Build & Container Configs | `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml`, `.github/workflows/ci-cd.yml`, `Makefile` | `existing` | Multi-stage Next standalone image & unprivileged dynamic-`$PORT` FastAPI container |
| Planned GCP Terraform Blueprint | [infra/terraform/main.tf](infra/terraform/main.tf) · [variables.tf](infra/terraform/variables.tf) · [infra/cloudbuild.yaml](infra/cloudbuild.yaml) · [infra/terraform/README.md](infra/terraform/README.md) | `existing` *(Planned/Unapplied)* | Scale-to-zero Cloud Run + Secret Mgr + GCS + BigQuery in `asia-south1` |
| Grafana Cloud Metrics | Grafana Cloud Plugin (`grafana-cloud-mcp_grafana-cloud`) | `inaccessible` | `ACCESS_REQUIRED` — OAuth sign-in not completed |

---

## 07 — Claude Configuration and Agent Intelligence

| Resource | Authoritative Location | Status | Notes |
|---|---|---|---|
| Claude & Agent Operating Contracts | [CLAUDE.md](CLAUDE.md) · [AGENTS.md](AGENTS.md) | `newly created` | Invariants, branch rules, commands & minimal 11-file Claude Knowledge upload list |
| Multi-Model AI Router & 10 Agents Spec | [docs/AI_AGENTS.md](docs/AI_AGENTS.md) | `updated` (expanded from 33-line stub) | 4 providers, live probing (`MISSING_API_KEY` on Railway), 9 PII masks, strict amount gating, telemetry |
| AI Services Source | `backend/app/services/ai/{router.py,agents.py,assistant.py}` · `backend/app/api/v1/endpoints/ai_ecosystem.py` · `frontend/src/app/ai-agents/page.tsx` | `existing` | Persistent `ai_model_invocations` telemetry & 10 grounded agents |
| Windows Claude Host Settings | `/mnt/c/Users/panen/.claude.json` | `existing` (Unlinked to SmartCard) | Contains unrelated global keys (`mcpServers: ["blender"]`, `projects: ["C:/Users/panen"]`) |
| Google Slides Presentations | Google Slides Plugin (`gslides`) | `inaccessible` | `ACCESS_REQUIRED` — Google OAuth not connected for Slides |

---

## 08 — Focused Companion Specs (`docs/` Reconciled from PR #5 `57188770`, Expanded Against Source)

| Domain | Reconciled Companion Documents |
|---|---|
| **Governance & Planning** | [docs/MASTER_PROMPT.md](docs/MASTER_PROMPT.md) · [docs/PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md) · [docs/PRODUCT_REQUIREMENTS.md](docs/PRODUCT_REQUIREMENTS.md) · [docs/FEATURE_REGISTRY.md](docs/FEATURE_REGISTRY.md) · [docs/ROADMAP.md](docs/ROADMAP.md) · [docs/NEXT_STEPS.md](docs/NEXT_STEPS.md) |
| **Apple HIG, Glass & Spatial 3D** | [docs/APPLE_DESIGN_SPECIFICATION.md](docs/APPLE_DESIGN_SPECIFICATION.md) · [docs/DESIGN_TOKENS.json](docs/DESIGN_TOKENS.json) · [docs/LIQUID_GLASS_SPEC.md](docs/LIQUID_GLASS_SPEC.md) · [docs/SPATIAL_3D_ENGINE.md](docs/SPATIAL_3D_ENGINE.md) · [docs/MOTION_SYSTEM.md](docs/MOTION_SYSTEM.md) · [docs/SF_SYMBOLS_SPEC.md](docs/SF_SYMBOLS_SPEC.md) · [docs/INTERACTION_PHYSICS.md](docs/INTERACTION_PHYSICS.md) · [docs/VISUAL_ACCEPTANCE_CRITERIA.md](docs/VISUAL_ACCEPTANCE_CRITERIA.md) |
| **Finance, Data & AI Guardrails** | [docs/FINANCIAL_RULES.md](docs/FINANCIAL_RULES.md) · [docs/RECOMMENDATION_ENGINE.md](docs/RECOMMENDATION_ENGINE.md) · [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md) · [docs/REALTIME_DATA_PIPELINE.md](docs/REALTIME_DATA_PIPELINE.md) · [docs/AI_ARCHITECTURE.md](docs/AI_ARCHITECTURE.md) · [docs/PAYMENT_INTEGRATION.md](docs/PAYMENT_INTEGRATION.md) |
| **Engineering, Privacy & Quality** | [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) · [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) · [docs/PRIVACY_ARCHITECTURE.md](docs/PRIVACY_ARCHITECTURE.md) · [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md) · [docs/TESTING.md](docs/TESTING.md) · [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) · [docs/BUG_REPORT.md](docs/BUG_REPORT.md) · [docs/PERFORMANCE_OPTIMIZATION.md](docs/PERFORMANCE_OPTIMIZATION.md) |
| **Cloud, Cost & CI/CD** | [docs/CLOUD_ARCHITECTURE.md](docs/CLOUD_ARCHITECTURE.md) · [docs/COST_ANALYSIS.md](docs/COST_ANALYSIS.md) · [docs/CI_CD_PIPELINE.md](docs/CI_CD_PIPELINE.md) · [docs/PRODUCTION_READINESS.md](docs/PRODUCTION_READINESS.md) |

---

## Superseded / Historical Snapshots (Preserved Intact — Do Not Upload to Claude Knowledge)

- Brain session reports in `/home/akshith/.gemini/antigravity/brain/025c0917-4b6a-4f1c-ae95-27055cbe9d00/`:
  `ecosystem-upgrade-plan.md`, `ecosystem-deliverables-report.md`, `smartcard-ai-overview.md`, `how-to-run.md`, `migration-report.md`, `migration-inventory.md`, and `scratch/{inv.md,README_CLOUD_WORKSPACE.md}` -> All reflect earlier `Nov 30` migration/build checkpoints superseded by the reconciled docs above.
