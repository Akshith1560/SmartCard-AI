# SmartCard AI — V1.0 Feature Freeze & Production Certification

**Branch:** `feat/phase3b-migration-and-ai-provider`  
**Baseline Production Tag:** `v2.0.0-phase2-baseline` (preserved for rollback)  
**Production `main` Pre-Phase III-B Commit:** `583acea16436a71c92f3a9cabb889414adc95730`  
**Target Milestones:**
- **Phase III-B Implementation Complete:** December 14, 2026
- **Mandatory V1.0 Feature Freeze:** December 26, 2026
- **Private V1.0 Release:** January 2, 2027
- **First Mid Examination:** January 5, 2027

---

## 1. Phase III-B Bundle Ledger (#55–#63)

| Bundle | Track | Scope | Commit (`feat/phase3b-migration-and-ai-provider`) |
| --- | --- | --- | --- |
| **#55** | Cloud Migration (P0) | `render.yaml`, Neon `asyncpg` URL normalization, `RENDER_GIT_COMMIT`, zero-card migration runbook | `711dcfd` |
| **#56** | Track 1 — AI Provider (P0) | Live Gemini 2.5 model routing, unseeded production runtime config, strict `is_generative_ai` provenance | `711dcfd` |
| **#57** | Track 1 — Privacy & PII (P0) | PAN, Aadhaar, CVV/PIN/OTP, IFSC, expanded UPI handles, mandatory production `AI_PII_REDACTION` | `e3d2993` |
| **#58** | Track 1 — Grounding (P0) | Zero-figure fact bypass fix, percentage & Indian `k`/`lakh`/`cr` grounding, mismatch diagnostics | `ebe8de0` |
| **#59** | Track 1 — Budget & Freshness (P0) | Pre-call daily INR budget enforcement (`BUDGET_EXCEEDED`), stale verified offer downgrade sweep | `41be18e` |
| **#60** | Track 2 — Liquid Glass (P1) | Deterministic `refraction`/`frosted`/`solid` modes, light/dark rims, `reduced-transparency`/`high-contrast` | `59db8ef` |
| **#61** | Track 2 — Spatial & Motion (P1) | Live `prefers-reduced-motion` reactivity, identity-preserving 2.5D `WalletArtwork`, touch-safe tilt | `df99120` |
| **#62** | Track 2 — A11y & Responsive (P1) | WCAG 2.1 AA/AAA token audit, skip link, keyboard Cmd+K search, 44px touch targets, 320px dock | `a244866` |
| **#63** | Release Gate (P0) | Full production regression certification, automated V1.0 freeze gate, cutover runbook | *This bundle* |

---

## 2. Verified Sandbox Regression Matrix

- **Backend `pytest` suite:** **216 passed, 0 failed, 0 warnings** (211 core + Track 1 tests + 5 V1.0 Feature Freeze gate assertions).
- **Frontend Vitest suite:** **61 passed, 0 failed** across 12 test files (43 core + 18 Track 2 optics, spatial/motion, and WCAG contrast/a11y tests).
- **TypeScript (`tsc --noEmit`):** 0 errors.
- **ESLint (`next lint`):** 0 errors.
- **Production Next.js Build (`next build`):** **33/33** routes compiled and prerendered cleanly.

---

## 3. GitHub Actions CI & Cross-Browser Gate (Before Merge to `main`)

Open the Phase III-B pull request (`feat/phase3b-migration-and-ai-provider` -> `main`) and verify all required checks pass before merging:
1. **SmartCard AI CI/CD Pipeline** (backend pytest + PostgreSQL 18 pytest + frontend unit + build).
2. **Automated Release Quality Gate** (Chromium E2E + WebKit E2E independently across 320px–1440px).
3. **CodeRabbit AI review** cleared with zero unresolved Major/Critical findings.

---

## 4. Zero-Card Cloud Cutover Checklist (Railway -> Neon + Render + Vercel)

Follow `docs/RENDER_VERCEL_NEON_MIGRATION.md` in order while keeping Railway untouched as rollback:
1. Create **Neon Free** PostgreSQL 18 project (no card required) and restore the latest verified encrypted PostgreSQL 18 backup.
2. Verify row counts and integrity against production tables (`users`, `banks`, `card_products`, `offers`, `payment_methods`).
3. Deploy **Render Free** backend web service via `render.yaml` with `ENVIRONMENT=production`, `AI_PII_REDACTION=true`, `DATABASE_URL` (Neon pooled URL), and `GEMINI_API_KEY`.
4. Deploy **Vercel Hobby** frontend (`frontend/` root) pointing `NEXT_PUBLIC_API_URL` to the Render backend URL.
5. Certify live HTTP 200 on `/health`, `/health/ready`, `/`, `/api/health`, and `/price-intel`, then run the **Scheduled Encrypted PostgreSQL 18 Backup** workflow against Neon.
6. Only after Neon + Render + Vercel pass full acceptance should Railway be retired.

---

## 5. V1.0 Feature Freeze Rules (Dec 26, 2026 – Jan 2, 2027)

- **No new features, schema expansions, or UI redesigns** after December 26, 2026.
- Only **P0 security, data-loss, crash, or CI/release-blocking regressions** may be merged during freeze.
- Preserve `v2.0.0-phase2-baseline` and the Railway rollback environment until Private V1.0 Release certification completes.
