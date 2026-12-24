# AGENTS.md — SmartCard AI Agent Operating Guide

> **Onboarding Entry:** [START_HERE.md](START_HERE.md) · **Canonical Sibling Instructions:** [CLAUDE.md](CLAUDE.md) · **Central Knowledge Hub:** [PROJECT_KNOWLEDGE_INDEX.md](PROJECT_KNOWLEDGE_INDEX.md)  
> **Roadmap & Targets:** [docs/ROADMAP.md](docs/ROADMAP.md) (Private V1.0 **January 2, 2027**; First Mid Exam **January 5, 2027**) · **Reconciliation Ledger:** [knowledge-reconciliation-report.md](knowledge-reconciliation-report.md)

---

## 1. Repository & Sync Rules

- **Authoritative Upstream:** `https://github.com/Akshith1560/SmartCard-AI`
  - `main`: Authoritative production baseline (`1c8196d` as of 2026-12-24; V1.0 Feature Freeze **2026-12-26**, Private V1.0 Release **2027-01-02**; Alembic head `73c9e2a41054`)
  - **Primary Zero-Card Production Stack:** Vercel Hobby (`frontend/`), Render Free Web Service (`backend/`, Docker `sh /app/start.sh`), and Neon Free PostgreSQL 18 (`neondb`, AWS Singapore `ap-southeast-1`)
  - **Rollback Stack:** Railway (`backend`, `frontend`, Postgres 18) retained untouched as rollback until full V1.0 certification
  - **Active Open PR:** `#23` (`test/cross-device-release-hardening` → `main`, deferred post-V1.0 freeze)
- **History Discipline:** Never force-push shared branches, overwrite newer upstream code with older cold backups, or silently drop existing comments/tests.
- **Zero-Secret Discipline:** Never commit `.env`, API keys (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `SECRET_KEY`), DB credentials, or internal session tokens to Git, docs, frontend code, or logs.

---

## 2. Hard Financial & Privacy Invariants

1. **Python `Decimal` Authority:** Every INR metric (`net_benefit`, `final_payable_amount`, caps, GST `0.18`, fuel surcharge `0.01`, point realisability `0.85`, EMI interest) runs deterministically inside `backend/app/services/recommendation/engine.py` and `backend/app/services/intelligence/` using `Decimal` (`ROUND_HALF_UP`). Never substitute `float` or LLM-generated numbers.
2. **Canonical Card Matching:** Card exclusions (e.g., `Excludes SBI Cashback Card`) must evaluate canonical `CardProduct.name`, not mutable user nicknames.
3. **Honest Offer Stacking:** Never report synthetic combined net savings across coupon + bank offers without verified issuer combinability (`combined_net_savings: null` when `UNCONFIRMED`).
4. **Zero Sensitive Credentials:** Never store, transmit, or log full PAN (12–19 digits), CVV/CVC, ATM/UPI PINs, OTPs, bank passwords, or Aadhaar. Store optional masked `last4` (`^\d{4}$`) only.
5. **Minor & Sponsorship Guardrails:** Under-18 users (`is_user_minor`) remain blocked from credit-card flows; commercial sponsorship never alters net benefit ranking.

---

## 3. Multi-Model AI Router & Provider Honesty (`/ai-agents`)

- **PII Gate:** Every prompt routed to external providers must pass through `inspect_and_redact_pii()` (9 PII classes masked; INR amounts preserved) followed by `verify_numeric_grounding()`.
- **Honest Provider Status:** Unconfigured external LLMs (`google`, `openai`, `ollama`) must display `MISSING_API_KEY` (`"Configuration Required"`) / `UNAVAILABLE` unless verified live. Never fabricate operational LLM status or hide failures when `allow_fallback=False`.
- **Fallback Label:** `mock` (`smartcard-grounded-v1`) is explicitly disclosed as a non-generative deterministic fallback adapter.

---

## 4. Apple HIG, Liquid Glass & Adaptive Spatial 3D

- **Material Hierarchy (`docs/APPLE_DESIGN_AND_GLASS_SYSTEM.md`):** Keep refractive Liquid Glass (`LiquidSurface`, `Slider`, `SegmentedControl`) on floating navigation chrome and controls; keep financial data cards crisp and legible.
- **Adaptive Spatial 3D (`SpatialWalletStage`, `SpatialCardCanvas`, `spatialQualityStore`):**
  - Default `auto` probes WebGL2 + WebGPU adapter readiness (`navigator.gpu?.requestAdapter()`), respects `prefers-reduced-motion`, applies low-power device heuristics, and auto-downgrades if rolling frame times exceed budget.
  - Provide persistent per-device quality control (`Auto` / `High` / `Balanced` / `Off (2.5D CSS)`) inside `/wallet` and `/settings`, keyboard spatial camera navigation (`Arrow` keys, `Enter`/`F` flip, `Home` reset), and automatic fallback to 2.5D CSS (`WalletArtwork`) if WebGL2 fails.
  - Never claim proprietary Apple binaries (SF Symbols `.ttf`) or native iOS hardware runtimes (`ActivityKit` / `RealityKit` / `ARKit`) exist inside web code.

---

## 5. Mandatory Verification Before Merging or Deploying

```bash
# Backend unit & integration tests
cd backend && pytest tests/ -v

# Frontend strict type-check, lint & production bundle
cd frontend && npm ci && npm run type-check && npm run lint && npm run build

# Research notebook audit (no PII, valid nbformat)
python research/scripts/verify_notebooks.py
```

Always check database model changes in `backend/app/db/models_registry.py` + Alembic migrations (`backend/alembic/versions/`) and keep `docs/DATABASE.md` and `docs/API.md` synchronized.
