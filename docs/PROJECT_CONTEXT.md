# SmartCard AI — Project Context & Reconciled Baseline

> **Status:** Reconciled Authoritative Overview (`2026-12-03`)  
> **Central Knowledge Hub:** [PROJECT_KNOWLEDGE_INDEX.md](../PROJECT_KNOWLEDGE_INDEX.md) · **Full Audit Report:** [knowledge-reconciliation-report.md](../knowledge-reconciliation-report.md)

---

## 1. Mission

SmartCard AI is an India-first, web/PWA and Flutter payment comparison and financial education platform. It compares eligible payment rails—Credit Cards, Debit Cards, Direct UPI, RuPay-on-UPI, Net Banking, Digital Wallets, Gift Cards, and Reducing-Balance vs No-Cost EMI—on **transparent net INR benefit** rather than advertised percentages. No-card and UPI-only users receive first-class evaluations, and minors (`< 18`) remain restricted to educational non-credit pathways.

---

## 2. Reconciled Repository & Infrastructure Baseline

Unlike earlier `main`-only documentation snapshots (`3b082ff`), the reconciled codebase combines:
- **Upstream `main` (`3b082ff`):** PRs #1–#3 (rebuilt Checkout & Price Intelligence modules, adaptive Liquid Glass base system, 7/7 passing CI runs `#1–#7`).
- **Live Production (`feature/wallet-liquid-glass` @ `39d3635`, PR #4):** Actively running on Railway (`https://frontend-production-aaf3eef2.up.railway.app` & `https://backend-production-2a4c75aa.up.railway.app`) with PostgreSQL 18 (`b9c4e1a27d03`, `46` ORM tables), adding canonical `CardProduct.name` exclusion regex matching (`test_recommendation_engine.py` 33rd test), honest unconfirmed stacking (`combined_net_savings: null`), `<feDisplacementMap>` bevel lens refraction (`LiquidSurface.tsx`), `Slider.tsx`, `Symbol.tsx`, `WalletArtwork.tsx`, and Flutter `SmartCardGlassSurface`.
- **Reconciled Sync Branch (`sync/knowledge-reconciliation-spatial-3d`):** Built atop `39d3635` with all consolidated & PR #5 (`57188770`) documentation, `AGENTS.md`, `PROJECT_KNOWLEDGE_INDEX.md`, provider `"Configuration Required"` UI clarity on `/ai-agents`, and the adaptive WebGL2 Spatial 3D card stage (`SpatialCardCanvas.tsx`, `SpatialWalletStage.tsx`, `spatialQualityStore.ts`).

### Core Stack Anchors
- **Frontend (`frontend/`):** Next.js `14.2.35`, React 18, TypeScript 5 (`strict`), Tailwind CSS `3.4.1`, Framer Motion `11`, Zustand, Recharts, `30` App Router page routes (`31` build targets).
- **Backend (`backend/`):** FastAPI `2.0.0`, async SQLAlchemy 2.0, Pydantic v2, `6` Alembic migrations, `126` OpenAPI paths / `142` HTTP operations, `33` pytest suites.
- **Mobile (`mobile/`), Infra (`infra/`), Research (`research/`):** Flutter MVVM client (`payment_models_test.dart` unexecuted locally without Flutter SDK), Docker Compose + GCP Terraform (`asia-south1`, unapplied blueprint), and `11` zero-PII research notebooks.

---

## 3. Core Decisions & Evidence Convention

- **Decision Boundary:** Deterministic `Decimal` math owns all monetary figures; AI explains without altering INR amounts; source provenance tiers and unconfirmed eligibility are surfaced explicitly; spatial 3D is progressive with instant CSS 2.5D fallback.
- **Package Navigation:** Look in [PROJECT_KNOWLEDGE_INDEX.md](../PROJECT_KNOWLEDGE_INDEX.md) for the map across all canonical docs (`ARCHITECTURE.md`, `API.md`, `DATABASE.md`, `FEATURE_INVENTORY.md`, `FINANCIAL_RULES_AND_ENGINE.md`, `APPLE_DESIGN_AND_GLASS_SYSTEM.md`, `AI_AGENTS.md`, `SECURITY.md`, `DEPLOYMENT.md`, `TESTING_AND_QUALITY.md`) and companion focused specifications (`PRODUCT_REQUIREMENTS.md`, `FEATURE_REGISTRY.md`, `SPATIAL_3D_ENGINE.md`, `LIQUID_GLASS_SPEC.md`, etc.).
- **Evidence Convention:** `Implemented` = source code exists and builds; `Verified` = observed passing test/probe/runtime evidence on exact commit; `Planned / Proposed` = architectural intent without production execution or external certification claim.
