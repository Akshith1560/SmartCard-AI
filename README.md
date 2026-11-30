# SmartCard AI — Intelligent Universal Payment Optimisation Platform

> **One purchase. Every possible payment option. One intelligent recommendation.**

SmartCard AI is a transparent, privacy-first fintech platform for India that calculates **real net rupee savings** before you pay—covering **Credit Cards, Debit Cards, UPI, RuPay-on-UPI, Net Banking, Digital Wallets, Gift Cards, Coupons, and EMI vs Full Payment**.

Unlike legacy credit-card-only apps, SmartCard AI includes dedicated pathways for **UPI-only users, debit-only users, students, no-card users, and under-18 educational accounts**, never stores CVV/PIN/OTP/full card numbers, and never allows commercial sponsorships to override recommendation rankings.

---

## Core Architecture

- **Frontend:** Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Framer Motion, Recharts, Zustand, PWA (`public/manifest.json`)
- **Backend:** FastAPI (async Python), SQLAlchemy 2.0, Pydantic v2, Alembic migrations, JWT + bcrypt auth, sliding-window rate limiting
- **Database:** PostgreSQL 16 (Docker / production) with portable SQLite (`aiosqlite`) support for zero-setup local development and automated tests
- **Intelligence Core:** Deterministic `Decimal`-exact financial calculation engine + Pluggable AI Assistant (`mock` deterministic NLP, `openai`, or `google`) grounded strictly in computed figures

---

## Key Capabilities & Screens

| Screen | Route | Purpose |
|---|---|---|
| Landing | `/` | Product overview, live example math, competitor comparison, FAQ |
| Authentication | `/auth` | Sign-in, registration with age check & DPDP consent, demo mode |
| Onboarding | `/onboarding` | 5-step setup (including UPI-only, debit-only, and under-18 safe mode) |
| Dashboard | `/dashboard` | Monthly savings metrics, wallet overview, active offers |
| Smart Payment Assistant | `/analyse` | Form & conversational assistant ranking every eligible payment rail |
| Purchase Audit Trail | `/analyse/[id]` | Step-by-step `Decimal` calculation audit log |
| Smart Wallet | `/wallet` & `/wallet/add` | Masked payment method inventory (zero CVV/PIN/PAN) |
| Offer Discovery & Details | `/offers` & `/offers/[id]` | Search, filter, sort, personalised wallet filtering, source & freshness |
| Rewards & Fee Intelligence | `/rewards` | Conservative 85% realisable point valuations & fee-waiver progress |
| EMI Intelligence | `/emi` | Full payment vs No-Cost EMI vs Regular reducing-balance EMI + 18% GST |
| Spending Analytics | `/analytics` | Category pie chart, monthly savings trend, payment-rail breakdown |
| Missed Savings Detector | `/analytics/missed` | Retrospective savings audit distinguishing estimates vs verified losses |
| Notifications | `/notifications` | Offer expiry, reward expiry, fee milestones, missed-savings alerts |
| Financial Education | `/learn` | Plain-English guides, interactive point calculator, financial glossary |
| Profile, Settings & Privacy | `/profile`, `/settings`, `/settings/privacy` | Personalisation Studio (134), DPDP & CSV/JSON Portability Centre (129), erasure |
| Checkout & Cart Intelligence | `/checkout-lab` | Offer stacking, acceptance predictor, FX/DCC trap, delivery & refund tools (71–75, 86–91) |
| Financial Intelligence Lab | `/financial-lab` | Break-even, devaluation tracker, compatibility matrix, calendar & forecasts (76–85) |
| Trust, Proof & Protection | `/trust` | Offer authenticity, T&C translator, Savings Proof, RBI disputes & bias audits (92–98) |
| Ecosystem Innovations | `/ecosystem` | Payment graph, shopping passport, marketplace, scoped API keys & FX guide (99–104) |
| Records & Payment Safety | `/records-safety` | Transaction decoder, invoice AI, searchable vault, QR/scam/mandates & health (105–116) |
| Price & Household Hub | `/price-intel` | Unit price, fake-discount check, bundles, SKU/regional prices, cash & family planner (117–125) |
| Platform Studio | `/platform-studio` | Rule change simulator, offer conflict resolver, MCC intel & integration health (130–133) |
| **Multi-Model AI & Agents Hub** | `/ai-agents` | Authorized AI provider routing (`mock`/`google`/`openai`/`ollama`), PII masking, 10 tool-grounded agents |
| Admin Operations | `/admin` | Role-gated (`is_admin`) offer verification, AI model router config, human review queue & card provenance |
| **Innovation Lab** | `/innovation-lab` | Living R&D backlog with 10-point feasibility & security specifications |

---

## Quick Start

### Option A: Docker Compose (PostgreSQL + Redis + Backend + Frontend)
```bash
cp backend/.env.example backend/.env
docker-compose up -d --build
docker-compose exec backend alembic upgrade head
docker-compose exec backend python -m app.db.seed
```
- Frontend: `http://localhost:3000`
- Backend API & Swagger Docs: `http://localhost:8000/docs`

### Option B: Local Development
#### 1. Backend
```bash
cd backend
pip install -r requirements.txt
cp .env.example .env
# Leave DATABASE_URL=sqlite+aiosqlite:///./smartcard_ai.db for local SQLite or configure PostgreSQL
alembic upgrade head
python -m app.db.seed
uvicorn app.main:app --reload --port 8000
```

#### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```

### Demo Credentials
- **Standard User:** `demo@smartcard.ai` / `SmartCard@2024`
- **Admin User:** `admin@smartcard.ai` / `Admin@SmartCard2024`
- **UPI-Only Student User:** `upi.student@smartcard.ai` / `Student@2024`

---

## Testing & Verification

```bash
# Backend unit, recommendation engine, security & API integration tests
cd backend && pytest tests/ -v

# Frontend TypeScript & production build check
cd frontend && npm run type-check && npm run build
```

---

## Documentation Index

- [Technical Architecture](docs/ARCHITECTURE.md)
- [Multi-Model AI & 10-Agent Architecture](docs/AI_AGENTS.md)
- [Google Colab Research Lab](docs/COLAB_LAB.md)
- [Flutter Mobile Companion (Android & iOS)](docs/MOBILE_FLUTTER.md)
- [Tool Availability & Cost Optimization](docs/COST_AND_TOOLS.md)
- [Database ER Schema & Tables](docs/DATABASE.md)
- [API Reference](docs/API.md)
- [Competitor Research & Feature Matrix](docs/COMPETITOR_ANALYSIS.md)
- [Innovation Lab & Continuous R&D](docs/INNOVATION_LAB.md)
- [Master Feature Inventory](docs/FEATURE_INVENTORY.md)
- [Security, Privacy & DPDP Governance](docs/SECURITY.md)
- [User Guide](docs/USER_GUIDE.md)
- [Deployment Guide](docs/DEPLOYMENT.md)

---

## License

Released under the [MIT License](LICENSE).
