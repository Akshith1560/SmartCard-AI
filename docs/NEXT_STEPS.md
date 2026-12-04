# Next Engineering Steps (`NEXT_STEPS.md`)

> **Project Context:** [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) · **Full Knowledge Map:** [PROJECT_KNOWLEDGE_INDEX.md](../PROJECT_KNOWLEDGE_INDEX.md)  
> **Reconciled:** 2026-12-03

1. **Review & Merge Sync Branch Cleanly:** Review `sync/knowledge-reconciliation-spatial-3d` (which integrates `39d3635` + reconciled PR #5 docs + adaptive WebGL2 Spatial 3D stage + `"Configuration Required"` provider clarity) via clean PR without force-pushing or overwriting `feature/wallet-liquid-glass` history, and reconcile/close stale PR #4 / PR #5 cleanly once reviewed.
2. **Complete Live Browser & Responsive Verification:** Capture and verify desktop (`1440×900`), tablet (`768×1024`), and small mobile (`320×720`, `390×844`) responsive renders on `/wallet` (`WebGL2 High/Balanced` + `2.5D CSS` toggle + keyboard presets), `/settings` (graphics quality & WebGPU probe badge), and `/ai-agents` (`Configuration Required` badges + live connectivity probe).
3. **Resolve Open P0/P1 Production Hardening Items:**
   - Replace substring bank domain matching in `backend/app/services/intelligence/data_pipeline.py` with parsed `hostname` allowlisting (`K-02`).
   - Disable or guard seeded demo login accounts (`demo@smartcard.ai`, etc.) outside dev/sandbox environments.
   - Add a PostgreSQL 16/18 Alembic + pytest job to `.github/workflows/ci-cd.yml` alongside Redis-backed rate limiting for multi-worker deployments.
4. **Provision Authorized AI Credentials & Cost Alerts (Optional):** Set `GEMINI_API_KEY` or `OPENAI_API_KEY` in Railway backend environment variables (and enable `AI_DAILY_BUDGET_INR` / vendor quota caps) to transition AI providers from `MISSING_API_KEY` to verified `OPERATIONAL`.
5. **Execute Mobile & Cloud Archive Sync:** Run `flutter analyze && flutter test` on an environment with Flutter SDK installed, and upload an updated snapshot archive to Google Drive `SmartCard_AI_Cloud` (`1qdJmuQVBrcDqA8zP4T8ryUIQuRXlrj6G`) after PR approval.
