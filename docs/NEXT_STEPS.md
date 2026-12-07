# Next Engineering Steps (`NEXT_STEPS.md`)

> **Project Context:** [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) · **Full Knowledge Map:** [PROJECT_KNOWLEDGE_INDEX.md](../PROJECT_KNOWLEDGE_INDEX.md) · **Roadmap:** [ROADMAP.md](ROADMAP.md) (Private V1.0 **January 2, 2027** · First Mid Exam **January 5, 2027**)  
> **Reconciled:** 2026-12-05 (`sync/knowledge-reconciliation-spatial-3d` @ `ae776a0`+)

1. **Merge Sync Branch Cleanly & Align Railway:** Review `sync/knowledge-reconciliation-spatial-3d` (Phase 1 baseline `ae776a0`+ atop `39d3635`) via clean PR to `main` without force-pushing, then align Railway `production` `backend` (`39d3635e`) and `frontend` (`191b6012`) using the rollback-safe procedure in [DEPLOYMENT.md](DEPLOYMENT.md) & [PLATFORM_SYNC_STATUS.md](../PLATFORM_SYNC_STATUS.md).
2. **Resolve P0-Critical Hardening Items (Dec 8–12):**
   - Fix `/ai-agents` hard-reload static chunk 404 / React `#423` crash and mobile (`390x844`) clipping/overlap issues (`K-08`).
   - Replace substring bank domain matching in `backend/app/services/intelligence/data_pipeline.py` with parsed `urlparse(url).hostname` allowlisting (`K-02`).
   - Disable or rotate seeded demo login accounts (`demo@smartcard.ai`, etc.) before public traffic (`K-06`).
3. **Stabilize Backend, CI & Multi-Viewport UI (Dec 8–23):**
   - Add a PostgreSQL 16/18 Alembic + pytest job to `.github/workflows/ci-cd.yml` alongside Redis-backed rate limiting (`REDIS_URL`) (`K-03`, `K-05`).
   - Complete desktop (`1440×900`), tablet (`768×1024`), and mobile (`320×720`, `390×844`) Playwright & `axe` verification across `/`, `/wallet`, `/ai-agents`, and `/settings`.
4. **Provision Authorized AI Credentials & Cost Alerts (Dec 12–24, Optional):** Set `GEMINI_API_KEY` or `OPENAI_API_KEY` in Railway backend environment variables (with `AI_DAILY_BUDGET_INR` / vendor quota caps) if external generative models are enabled for V1.0.
5. **Prepare V1.0 Freeze (Dec 26), RC (Dec 31) & Academic Deliverables (Jan 1–5, 2027):** Enforce feature freeze Dec 26, complete security/regression QA Dec 23–30, finalize academic report & Google Slides deck Jan 1, verify Private V1.0 Jan 2, and prepare First Mid exam demo Jan 3–5.
