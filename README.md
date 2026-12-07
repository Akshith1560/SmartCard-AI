# SmartCard AI — Intelligent Universal Payment Optimisation Platform

> **One purchase. Every possible payment option. One intelligent recommendation.**  
> **Start Here:** **[START_HERE.md](START_HERE.md)** · **Live Production Web App:** https://frontend-production-aaf3eef2.up.railway.app  
> **Live Backend API & Swagger:** https://backend-production-2a4c75aa.up.railway.app/docs  
> **GitHub Repository:** https://github.com/Akshith1560/SmartCard-AI *(Authoritative Phase 1 branch: `sync/knowledge-reconciliation-spatial-3d` @ `ae776a0`; Railway `backend` tracks `39d3635` & `frontend` tracks `191b601`)*  
> **Target Milestones:** Private V1.0 Release **January 2, 2027** · First Mid Examination **January 5, 2027**

SmartCard AI is a transparent, privacy-first fintech platform for India that calculates **real net rupee savings** in `Decimal` precision before you pay—covering **Credit Cards, Debit Cards, UPI, RuPay-on-UPI, Net Banking, Digital Wallets, Gift Cards, Coupons, and EMI vs Full Payment**.

Unlike credit-card-only apps, SmartCard AI includes first-class pathways for **UPI-only users, debit-only users, students, no-card users, and under-18 educational accounts**, never stores CVV/PIN/OTP/full card numbers, and forbids commercial sponsorships from overriding net benefit rankings.

---

## Core Architecture & Status (`v2.0.0`, Reconciled `2026-12-05`)

- **Frontend:** Next.js `14.2.35` (`30` App Router page routes / `31` build targets), React 18, TypeScript 5 (`strict`), Tailwind CSS `3.4.1`, Framer Motion `11`, Recharts, Zustand, PWA (`public/manifest.json`), Apple-HIG-inspired Liquid Glass optical controls (canvas lens normal maps + SVG `<feDisplacementMap>`), and Adaptive WebGL2 Spatial 3D card stage with CSS 2.5D fallback.
- **Backend:** FastAPI `2.0.0` (async Python `3.11+`/`3.13`), SQLAlchemy 2.0, Pydantic v2, `6` Alembic migrations (head `b9c4e1a27d03`), `142` OpenAPI HTTP operations (`2` health + `140` `/api/v1/*`), JWT + bcrypt auth (`rounds=12`), bounded sliding-window rate limiter (`MAX_BUCKETS=2000`).
- **Database:** PostgreSQL 18 SSL on Railway (`46` ORM tables + `alembic_version`), PostgreSQL 16 in Docker Compose, and SQLite (`aiosqlite`) for local dev/tests.
- **Deterministic & AI Intelligence:** Authoritative Python `Decimal` `RecommendationEngine`, Features 71–134 across 6 intelligence labs, and a Multi-Model AI Router + 10 tool-grounded agents (`/ai-agents`) with 9-category PII masking and deterministic `mock` fallback.
- **Offline ML Lab & Mobile:** `research/` (`11` Jupyter notebooks + `3` zero-PII CSVs) mirrored in Google Drive `SmartCard_AI_Cloud`; `mobile/` Flutter MVVM client for Android & iOS.

---

## Quick Start

### Option A — Hosted Cloud URL (Zero Local Setup)
- Open **https://frontend-production-aaf3eef2.up.railway.app** (or inspect live OpenAPI at `https://backend-production-2a4c75aa.up.railway.app/docs`).

### Option B — Local Development (SQLite)
```bash
# 1. Backend
cd backend
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
python -m app.db.seed
uvicorn app.main:app --reload --port 8000

# 2. Frontend (new terminal)
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

### Option C — Docker Compose (PostgreSQL 16 + Redis + Backend + Frontend)
```bash
cp backend/.env.example backend/.env
docker-compose up -d --build
docker-compose exec backend alembic upgrade head
docker-compose exec backend python -m app.db.seed
```

### Seeded Demo Accounts (Local Dev & Staging Demo Only)
- **Standard User:** `demo@smartcard.ai` / `SmartCard@2024`
- **Admin User:** `admin@smartcard.ai` / `Admin@SmartCard2024`
- **UPI-Only Student:** `upi.student@smartcard.ai` / `Student@2024`

---

## Verification Commands

```bash
# Backend pytest suite (33 tests in checkout atop 39d3635)
cd backend && pytest tests/ -q

# Frontend checks
cd frontend && npm run type-check && npm run lint && npm run build

# Offline research validation
python research/scripts/verify_notebooks.py
```

---

## Documentation & Knowledge Hub

Start with **[START_HERE.md](START_HERE.md)** and the central map: **[PROJECT_KNOWLEDGE_INDEX.md](PROJECT_KNOWLEDGE_INDEX.md)** · Status: **[PROJECT_STATUS.md](PROJECT_STATUS.md)** · Roadmap: **[docs/ROADMAP.md](docs/ROADMAP.md)** · Test Results: **[TEST_RESULTS.md](TEST_RESULTS.md)** · Agent Guides: **[AGENTS.md](AGENTS.md)** · **[CLAUDE.md](CLAUDE.md)**

| Subject | Authoritative Document |
|---|---|
| System Architecture | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| API Contracts (`142` ops) | [docs/API.md](docs/API.md) |
| Database Schema (`46` ORM tables) | [docs/DATABASE.md](docs/DATABASE.md) |
| Deterministic Financial Rules | [docs/FINANCIAL_RULES_AND_ENGINE.md](docs/FINANCIAL_RULES_AND_ENGINE.md) |
| Feature Inventory (`1–134` + `v2.0`) | [docs/FEATURE_INVENTORY.md](docs/FEATURE_INVENTORY.md) |
| Multi-Model AI & 10 Agents | [docs/AI_AGENTS.md](docs/AI_AGENTS.md) |
| Apple Design, Liquid Glass & Motion | [docs/APPLE_DESIGN_AND_GLASS_SYSTEM.md](docs/APPLE_DESIGN_AND_GLASS_SYSTEM.md) |
| Testing, CI/CD & Bug Ledger | [docs/TESTING_AND_QUALITY.md](docs/TESTING_AND_QUALITY.md) |
| Security, Privacy & DPDP | [docs/SECURITY.md](docs/SECURITY.md) |
| Environment, Railway & GCP Deployment | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) |
| Connectors & Cost Optimization | [docs/COST_AND_TOOLS.md](docs/COST_AND_TOOLS.md) |
| Competitor Research Matrix | [docs/COMPETITOR_ANALYSIS.md](docs/COMPETITOR_ANALYSIS.md) |
| Innovation Lab Roadmap (`IL-01`–`IL-10`) | [docs/INNOVATION_LAB.md](docs/INNOVATION_LAB.md) |
| Flutter Mobile App | [docs/MOBILE_FLUTTER.md](docs/MOBILE_FLUTTER.md) |
| Google Colab Research Lab | [docs/COLAB_LAB.md](docs/COLAB_LAB.md) |
| Consumer User Guide | [docs/USER_GUIDE.md](docs/USER_GUIDE.md) |

## License

Released under the [MIT License](LICENSE).
