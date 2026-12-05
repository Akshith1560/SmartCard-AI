# CLAUDE.md — SmartCard AI Engineering & Knowledge Contract

> **Role:** Authoritative operating instructions for Claude Code, Claude Projects, and AI coding assistants working on **SmartCard AI**.  
> **Onboarding Entry:** [START_HERE.md](START_HERE.md) · **Sibling Agent & Package Entry Guides:** [AGENTS.md](AGENTS.md) · [docs/PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md) · [docs/MASTER_PROMPT.md](docs/MASTER_PROMPT.md) · **Central Knowledge Index:** [PROJECT_KNOWLEDGE_INDEX.md](PROJECT_KNOWLEDGE_INDEX.md)  
> **Target Milestones:** Private V1.0 Release **January 2, 2027** · First Mid Examination **January 5, 2027** ([docs/ROADMAP.md](docs/ROADMAP.md))

---

## 1. Repository & Live Environment State (Read First)

- **GitHub Repository (`https://github.com/Akshith1560/SmartCard-AI`):**
  - `main` (`3b082ff`): Merged PRs #1–#3 (CI runs `#1`–`#7` all `success`).
  - `feature/wallet-liquid-glass` (`39d3635`, Open PR #4): Currently deployed on **Railway Production**:
    - Frontend (`Next.js 14.2.35`): `https://frontend-production-aaf3eef2.up.railway.app`
    - Backend (`FastAPI 2.0.0`): `https://backend-production-2a4c75aa.up.railway.app`
    - Database: Railway `postgres-ssl:18` (Alembic head `b9c4e1a27d03`, `46` ORM tables + `alembic_version`)
  - `docs/smartcard-intelligence-package` (`57188770`, Open PR #5 against `main@3b082ff`): Contributed 33 intelligence-package specs (expanded and source-validated during reconciliation).
  - `sync/knowledge-reconciliation-spatial-3d`: Authoritative sync branch (`ae776a0`+) built cleanly atop `39d3635` uniting PR #4 runtime/glass fixes, all 32 expanded PR #5 `docs/*` specs, `START_HERE.md`, `AGENTS.md`, `PROJECT_KNOWLEDGE_INDEX.md`, `PROJECT_STATUS.md`, `TEST_RESULTS.md`, `PLATFORM_SYNC_STATUS.md`, `CONNECTED_PLATFORM_REGISTRY.md`, `SESSION_HANDOFF.md`, `docs/CLOUD_MIGRATION_PLAN.md`, provider `"Configuration Required"` polish, and adaptive WebGL2 Spatial 3D card rendering (`SpatialCardCanvas.tsx`).
- **Pre-Sync Snapshot Backup:** Local `2026-11-30` cold scratch copy archived safely in tarball before syncing into Git (`backup-pre-sync-2026-12-03.tar.gz`).
- **Google Drive Cold Archive (`SmartCard_AI_Cloud`, ID `1qdJmuQVBrcDqA8zP4T8ryUIQuRXlrj6G`):**
  - Holds `2026-11-30` cold source archives (`smartcard-ai-v2-ecosystem-src.tar.gz`) & SQLite seed backups (cold backup only, no runtime workloads).

---

## 2. Non-Negotiable Architecture & Product Invariants

1. **Deterministic Decimal Money Math First (`docs/FINANCIAL_RULES_AND_ENGINE.md`):**
   - ALL monetary figures (`net_benefit`, `final_payable_amount`, caps, GST `0.18`, fuel surcharge `0.01`, point realisability `0.85`) execute in Python `Decimal` (`ROUND_HALF_UP`) inside [`engine.py`](backend/app/services/recommendation/engine.py) and `backend/app/services/intelligence/`.
   - **Never** use IEEE-754 `float` in financial calculations, and **never** let an LLM invent or alter rupee amounts (`verify_numeric_grounding()` in [`router.py`](backend/app/services/ai/router.py)).
   - Base rewards calculate strictly on `amount - instant_discount` (zero double-counting).
   - Card exclusions (e.g., `Excludes SBI Cashback Card`) must match canonical `CardProduct.name`, never mutable user nicknames.
2. **Strict Zero-Credential Security (`docs/SECURITY.md`):**
   - Never collect, transmit, log, or store full PAN (12–19 digits), CVV/CVC, ATM/UPI PINs, OTPs, bank passwords, or Aadhaar. Store optional masked `last4` (`^\d{4}$`) only.
   - All external LLM prompts must pass through `inspect_and_redact_pii()` (9 PII classes masked; INR amounts preserved).
   - Under-18 users (`is_user_minor`) must remain blocked from credit-card pathways.
   - Sponsored or affiliate bias in recommendations is permanently forbidden.
3. **Truthfulness Over Placeholder Output:**
   - Never mark external LLM providers (`google`, `openai`, `ollama`) `OPERATIONAL` unless runtime keys verify live (`MISSING_API_KEY` is currently expected on Railway until `GEMINI_API_KEY`/`OPENAI_API_KEY` are configured; `mock` is explicitly labeled a non-generative deterministic fallback).
   - Never fake confirmed multi-offer stacking totals when issuer combinability rules are unverified (`combined_net_savings: null`).
4. **Apple-Inspired Liquid Glass & Accessibility Discipline (`docs/APPLE_DESIGN_AND_GLASS_SYSTEM.md`):**
   - Apply Liquid Glass / SVG refraction to **navigation chrome, sheets, segmented controls, and sliders only**—keep financial tables and data cards crisp and legible (`.inset-panel`).
   - Respect `prefers-reduced-motion`, `prefers-contrast: more`, `prefers-reduced-transparency`, and `tabular-nums`.

---

## 3. Common Development & Verification Commands

- **Backend Tests (`33` passed cleanly atop `39d3635`):**
  ```bash
  cd backend && pytest tests/ -q
  ```
- **Alembic Migrations:** Always update models in `backend/app/models/`, import in `app/db/models_registry.py`, generate/verify reversible migrations in `backend/alembic/versions/` (compatible with both PostgreSQL & SQLite), and keep `docs/DATABASE.md` synchronized.
- **API & Frontend Checks:**
  ```bash
  cd frontend && npm run type-check && npm run lint && npm run build
  ```
- **Research Notebook Validation:**
  ```bash
  python research/scripts/verify_notebooks.py
  ```

---

## 4. Recommended Claude Project Knowledge Upload Pack (Minimal Nonredundant Set)

When configuring a Claude Project for SmartCard AI, upload **only these 11 authoritative files** (avoid uploading historical migration logs or duplicate PDFs):
1. `CLAUDE.md`
2. `PROJECT_KNOWLEDGE_INDEX.md`
3. `docs/ARCHITECTURE.md`
4. `docs/FEATURE_INVENTORY.md`
5. `docs/FINANCIAL_RULES_AND_ENGINE.md`
6. `docs/API.md`
7. `docs/DATABASE.md`
8. `docs/AI_AGENTS.md`
9. `docs/APPLE_DESIGN_AND_GLASS_SYSTEM.md`
10. `docs/TESTING_AND_QUALITY.md`
11. `docs/SECURITY.md` + `docs/DEPLOYMENT.md` *(include both if 12 slots fit; combine only if constrained)*
