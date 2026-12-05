# SmartCard AI — Project Knowledge Discovery, Deduplication & Reconciliation Report

> **Audit Date:** `2026-12-03`  
> **Synced Branch:** `sync/knowledge-reconciliation-spatial-3d` *(built cleanly atop `feature/wallet-liquid-glass@39d3635`)*  
> **Upstream Branches Reconciled:**  
> - `main` (`3b082ff`, PRs #1–#3 merged, CI #1–#7 `success`)  
> - `feature/wallet-liquid-glass` (`39d3635`, Open PR #4 — live on Railway production)  
> - `docs/smartcard-intelligence-package` (`57188770e30175a3ac202c82502534f1737e92cd`, Open PR #5 against `main@3b082ff`)  
> **Live Production:** Frontend [`https://frontend-production-aaf3eef2.up.railway.app`](https://frontend-production-aaf3eef2.up.railway.app) · Backend [`https://backend-production-2a4c75aa.up.railway.app`](https://backend-production-2a4c75aa.up.railway.app)  
> **Pre-Sync Snapshot Backup:** Local `2026-11-30` cold scratch archived before sync (`backup-pre-sync-2026-12-03.tar.gz`)

---

## 1. Executive Summary & Reconciliation Metrics

| Deliverable Metric | Count / Value | Verification Notes |
|---|---:|---|
| **Pre-Existing + PR #5 Doc Resources Inspected** | **64+** | `4` root markdown docs (`README.md`, `AGENTS.md`, `CLAUDE.md`, `PROJECT_KNOWLEDGE_INDEX.md`), `45` files in `docs/` (`13` core + `32` expanded PR #5 companion specs), `3` sub-project READMEs, brain artifacts, scratch logs, downloads PDF, & `SmartCard_AI_Cloud` Drive workspace |
| **PR #5 (`57188770`) Diff Audited** | **33 files (`+384` / `-0`)** | Confirmed branched off stale `main@3b082ff` (lacking PR #4 `39d3635` fixes). Preserved all `32` distinct `docs/*` filenames + expanded every 6–18 line stub against verified `39d3635` + Spatial 3D source code; merged PR #5's root `CLAUDE.md` rules into our comprehensive `CLAUDE.md` & `AGENTS.md` without losing depth |
| **Reused Intact / Existing Core Docs** | **6** | `LICENSE`, `docs/COLAB_LAB.md`, `docs/COMPETITOR_ANALYSIS.md`, `docs/USER_GUIDE.md`, `research/README.md`, `infra/terraform/README.md` *(subordinate to `DEPLOYMENT.md`)* |
| **Reconciled Deep Engineering Docs** | **13** | `README.md`, `PROJECT_KNOWLEDGE_INDEX.md`, `CLAUDE.md`, `AGENTS.md`, `docs/{ARCHITECTURE,API,DATABASE,FEATURE_INVENTORY,FINANCIAL_RULES_AND_ENGINE,AI_AGENTS,APPLE_DESIGN_AND_GLASS_SYSTEM,TESTING_AND_QUALITY,SECURITY,DEPLOYMENT,COST_AND_TOOLS,MOBILE_FLUTTER,INNOVATION_LAB}.md` |
| **Expanded & Source-Validated PR #5 Companion Specs** | **32** | All 32 `docs/*` filenames created cleanly (`ACCESSIBILITY.md`, `AI_ARCHITECTURE.md`, `API_DOCUMENTATION.md`, `APPLE_DESIGN_SPECIFICATION.md`, `BUG_REPORT.md`, `CI_CD_PIPELINE.md`, `CLOUD_ARCHITECTURE.md`, `COST_ANALYSIS.md`, `DATABASE_SCHEMA.md`, `DATA_SOURCES.md`, `DESIGN_TOKENS.json`, `FEATURE_REGISTRY.md`, `FINANCIAL_RULES.md`, `INTERACTION_PHYSICS.md`, `KNOWN_ISSUES.md`, `LIQUID_GLASS_SPEC.md`, `MASTER_PROMPT.md`, `MOTION_SYSTEM.md`, `NEXT_STEPS.md`, `PAYMENT_INTEGRATION.md`, `PERFORMANCE_OPTIMIZATION.md`, `PRIVACY_ARCHITECTURE.md`, `PRODUCTION_READINESS.md`, `PRODUCT_REQUIREMENTS.md`, `PROJECT_CONTEXT.md`, `REALTIME_DATA_PIPELINE.md`, `RECOMMENDATION_ENGINE.md`, `ROADMAP.md`, `SF_SYMBOLS_SPEC.md`, `SPATIAL_3D_ENGINE.md`, `TESTING.md`, `VISUAL_ACCEPTANCE_CRITERIA.md`) |
| **Major Source-Code Drift Fixes Resolved in PR #5 Docs** | **6** | (1) `DESIGN_TOKENS.json` hex colors corrected (`#172033`/`#0058B5` -> actual `#1D1D1F`/`#0071E3` light & `#0B0B0D`/`#1C1C1E`/`#0A84FF` dark); (2) `LIQUID_GLASS_SPEC.md` updated from pre-PR#4 DOM-color estimate to real `<canvas>` bevel normal-map + `<feDisplacementMap>` + `Slider.tsx` (`39d3635`); (3) `SPATIAL_3D_ENGINE.md` & `FEATURE_REGISTRY.md` updated to distinguish implemented WebGL2 3D card stage + CSS 2.5D fallback from probe-only WebGPU; (4) `CI_CD_PIPELINE.md` & `TESTING.md` updated with observed GH Actions `#1–#7` + `33/33` pytest results; (5) `API.md` expanded so `0` of `142` OpenAPI ops go unlisted; (6) `KNOWN_ISSUES.md` updated cleanly for resolved vs open hardening items |
| **Connected Services Inspected / `ACCESS_REQUIRED`** | **16 / 4 (+ CLIs)** | GitHub, Railway, CodeRabbit, Google Drive/Docs/Sheets/Calendar/Gmail, Notion, Linear, Canva, ClickUp, Cloudflare, Clerk, Supabase, Vercel, Sentry, MongoDB Atlas inspected; `figma_figma`, `betterstack_betterstack`, `grafana-cloud-mcp_grafana-cloud`, `gslides`, and local `gh`/`flutter`/`docker`/`gcloud`/`firebase` CLIs marked `ACCESS_REQUIRED` |

---

## 2. Code & UI Improvements Integrated on `sync/knowledge-reconciliation-spatial-3d`

1. **Adaptive WebGL2 Spatial 3D Card Engine (`frontend/src/components/spatial/` & `spatialQualityStore.ts`):**
   - Procedural 3D chamfered rounded-card slab (`#version 300 es` WebGL2 shaders, dynamic orbiting/pointer key + rim lights, brushed metal micro-grain, EMV gold contact inlay, viewing-angle holographic band, studio environment reflections, and RGB chromatic bevel refraction dispersion on `High` tier).
   - Full spatial camera control via pointer drag (`touch-none` scoped to canvas), keyboard (`Arrow` orbit, `Enter`/`Space`/`F` front-back flip, `Home`/`0` reset), and accessible DOM preset buttons (`Tilt`, `Front`, `Edge`, `Flip`, `Reset`).
   - Battery/power & accessibility controls: `IntersectionObserver` + `document.visibilitychange` RAF pause when offscreen/hidden, frozen static pose under `prefers-reduced-motion: reduce`, rolling 45-frame FPS-budget auto-downgrade (`high` -> `balanced` -> `off`), `navigator.gpu?.requestAdapter()` hardware capability probe (probe-only; WebGL2 remains rendering engine), and automatic fallback to 2.5D CSS (`WalletArtwork.tsx`).
   - Controls wired into `/wallet` (`SpatialWalletStage`) and `/settings` (`Spatial 3D & Graphics Quality`), plus root transparency/spatial hydration in `Providers.tsx` and guest-mode `401` guard on `/settings` `getPersonalisation()`.
2. **Honest AI Provider Status Clarity (`/ai-agents`):**
   - Added human-readable `providerStatusLabel()` mapping (`MISSING_API_KEY` -> **`Configuration Required`** badge + explicit hint `"Missing API key on backend server — deterministic fallback remains active."`) without masking backend states or exposing keys.

---

## 3. Source-Backed Knowledge Validation Matrix

- **Backend Test Suite:** `pytest tests/ -v` -> **`33 passed, 3 warnings`** (`0` failed, `0` skipped — Python `3.13.1`, ephemeral SQLite across all 5 test suites including PR #4 canonical `SBI Cashback Card` exclusion test).
- **Frontend Static & Production Build:** `npm run type-check` (`0` errors), `npm run lint` (`0` warnings / `0` errors), `npm run build` (`31/31` pages generated cleanly via Node `v20.18.1` + Next.js `14.2.35`).
- **OpenAPI & Schema Parity:** `126` OpenAPI paths (`142` HTTP operations) matched in `docs/API.md` (`0` unlisted paths); `46` SQLAlchemy ORM tables (`6` Alembic migrations through `b9c4e1a27d03`) matched in `docs/DATABASE.md` (`0` missing tables).
- **Research Lab & Secret/Link Hygiene:** `research/scripts/verify_notebooks.py` -> `11/11` notebooks verified & zero PII in datasets; `52` Markdown files scanned -> `0` broken links, `0` secret token hits; `docs/DESIGN_TOKENS.json` parsed cleanly with verified hex values.
- **Responsive Browser Inspection:** Verified across `1440×900`, `768×1024`, `390×844`, and `320×720` on `/wallet` (`WebGL2 High/Balanced` <-> `CSS 2.5D` cycle, presets, keyboard orbit), `/settings` (Spatial tier switch + WebGPU probe), and `/ai-agents` (`Configuration Required` badge + `google/verify` live check) with `0` console errors, `0` `5xx` errors, and `0` page horizontal overflow. *(Note: the final 1-line `getPersonalisation()` guest `401` guard in `settings/page.tsx` passed full `tsc`/`lint`/`build` afterwards; automated follow-up browser re-check of that line paused cleanly when user took browser tab control.)*

---

## 4. Recommended Minimal Claude Project Knowledge Set

Upload these **11 authoritative files** into Claude Project Knowledge (avoid historical Nov 30 logs and unexpanded duplicates):
1. `CLAUDE.md` *(and/or `AGENTS.md`)*
2. `PROJECT_KNOWLEDGE_INDEX.md`
3. `docs/ARCHITECTURE.md`
4. `docs/FEATURE_INVENTORY.md` *(complemented by `docs/FEATURE_REGISTRY.md`)*
5. `docs/FINANCIAL_RULES_AND_ENGINE.md`
6. `docs/API.md`
7. `docs/DATABASE.md`
8. `docs/AI_AGENTS.md`
9. `docs/APPLE_DESIGN_AND_GLASS_SYSTEM.md`
10. `docs/TESTING_AND_QUALITY.md`
11. `docs/SECURITY.md` + `docs/DEPLOYMENT.md`
