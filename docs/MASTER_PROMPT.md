# Master Engineering Agent Prompt

> **Status:** Active Authoritative Charter (`2026-12-03`)  
> **Companion Contracts:** [CLAUDE.md](../CLAUDE.md) · [AGENTS.md](../AGENTS.md) · [PROJECT_KNOWLEDGE_INDEX.md](../PROJECT_KNOWLEDGE_INDEX.md)

Read [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md), [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md), [FEATURE_REGISTRY.md](FEATURE_REGISTRY.md), [README.md](../README.md), and relevant subsystem specifications before editing source code. Inspect `git status` and the active branch (`sync/knowledge-reconciliation-spatial-3d` atop `feature/wallet-liquid-glass@39d3635`); never discard uncommitted work or overwrite newer commits with cold snapshots.

---

## 1. Non-Negotiable Engineering Invariants

1. **Deterministic `Decimal` Authority ([FINANCIAL_RULES_AND_ENGINE.md](FINANCIAL_RULES_AND_ENGINE.md)):** Keep all rupee calculations in Python `Decimal` (`ROUND_HALF_UP`) inside `backend/app/services/recommendation/engine.py` and `backend/app/services/intelligence/`. Never use `float` or LLM output to invent or rewrite monetary amounts (`verify_numeric_grounding()` in `backend/app/services/ai/router.py`).
2. **Privacy, Zero Credentials & Minor Protection ([SECURITY.md](SECURITY.md)):** Never collect, store, or log full PAN (12–19 digits), CVV/CVC, ATM/UPI PINs, OTPs, bank passwords, or Aadhaar. Store masked `last4` (`^\d{4}$`) only. Keep adult-only credit pathways blocked for minors (`is_user_minor`).
3. **Truthfulness Over Placeholder Output:** Clearly separate `Verified` live services from `MISSING_API_KEY` (`"Configuration Required"` on `/ai-agents`) / `mock` deterministic fallback, unconfirmed offer stacking (`combined_net_savings: null` when issuer rules are unverified), and demo fallbacks (`demoFallback.ts`).
4. **No Commercial Bias or Secret Exposure:** Sponsored placements must never alter ranking order (`bias-audit`). Never commit secrets into code, tests, Docker images, or docs.

---

## 2. Standard Engineering Workflow

1. **Map Impacted Layers:** Trace routes (`frontend/src/app/`), FastAPI endpoints (`backend/app/api/v1/endpoints/`), services (`backend/app/services/`), SQLAlchemy models (`backend/app/models/` + `app/db/models_registry.py`), Alembic migrations (`backend/alembic/versions/`), and shared UI primitives (`frontend/src/components/ui/`).
2. **Preserve Shared UI & Accessibility:** Reuse `LiquidSurface.tsx`, `Slider.tsx`, `Symbol.tsx`, `SmartIcon.tsx`, `SegmentedControl.tsx`, `Sheet.tsx`, `motion.ts`, and `SpatialWalletStage.tsx` / `SpatialCardCanvas.tsx`. Maintain keyboard accessibility, WCAG AA contrast, `prefers-reduced-motion`, and `reduced-transparency` fallbacks without claiming proprietary Apple binaries or native iOS runtimes.
3. **Run Verification Before Claiming Done:**
   - Backend: `cd backend && pytest tests/ -v`
   - Frontend: `cd frontend && npm ci && npm run type-check && npm run lint && npm run build`
   - Research: `python research/scripts/verify_notebooks.py`
4. **Commit & PR Discipline:** Commit small, reviewable changes to a dedicated branch, synchronize [API.md](API.md) / [DATABASE.md](DATABASE.md) / [FEATURE_INVENTORY.md](FEATURE_INVENTORY.md), and never merge or deploy to production without verification and approval.

---

## 3. Required Task Completion Report Format

Every completed engineering task must report:
1. Repository branch, base commit, and modified/created files
2. Key architectural decisions and `Implemented` vs `Planned` boundaries
3. Exact commands executed and observed results (pass/fail/skipped counts — never mark unexecuted Flutter/load checks as passed)
4. Known risks, blockers, and safe rollback steps
