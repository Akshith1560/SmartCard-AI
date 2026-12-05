# Platform Sync Status (`PLATFORM_SYNC_STATUS.md`)

> **Purpose:** Tracks exact commit, schema, and artifact synchronization across local workspaces, GitHub, Railway, Google Drive, and GCP.  
> **Rule:** No platform is marked `SYNCED` without direct verification.  
> **Last Verified:** 2026-12-05 (from `#5`, `#7`, `#12`)

---

## 1. Cross-Platform Synchronization Matrix

| Platform / Target | Current State / Ref / Timestamp | Sync Status vs Authoritative Branch | Drift / Gap Details |
|---|---|---|---|
| **Local Authoritative Repo** (`/home/akshith/.gemini/antigravity/scratch/smartcard-ai-sync-checkout`) | Branch `sync/knowledge-reconciliation-spatial-3d` @ `c632525d944f83163839532e2f1e6f02564bf6af` | **AUTHORITATIVE WORKING COPY** | Contains reconciled docs, Spatial 3D WebGL2 stage, and Phase 1 documentation updates (uncommitted until Phase 1 review). |
| **Local Snapshot Dir** (`/home/akshith/.gemini/antigravity/scratch/smartcard-ai`) | No `.git` directory (`2026-11-30` snapshot) | **STALE / UNTRACKED** | Missing `AGENTS.md`, `32+` docs, `LiquidSurface.tsx`, `SpatialCardCanvas.tsx`, `SpatialWalletStage.tsx`, and `39d3635`/`c632525` updates. Do not edit. |
| **GitHub `main`** | `3b082ff5` | **BEHIND** | Behind `feature/wallet-liquid-glass` (`39d3635e`) and `sync/knowledge-reconciliation-spatial-3d` (`c632525d`). |
| **GitHub `feature/wallet-liquid-glass`** | `39d3635e` (PR #4) | **BEHIND `sync`** | Base of `sync/knowledge-reconciliation-spatial-3d`; lacks `9a4529d` + `c632525` + Phase 1 docs. |
| **Railway `backend` (`production`)** | `feature/wallet-liquid-glass` @ `39d3635e` (Deployment `a041a482-f5e2-4757-ae70-d3997f1e6048`) | **LIVE, BEHIND `sync`** | `/health` & `/health/ready` return `HTTP 200` (`ai_default_provider: "mock"`). `repoTriggers` do NOT include `sync/knowledge-reconciliation-spatial-3d` or `main`. |
| **Railway `frontend` (`production`)** | `design/smartcard-spatial-craft` @ `191b6012` (Deployment `521bbd98-7a16-4492-a0cc-e020f66e2802`) | **LIVE, BEHIND `39d3635` & `sync`** | Returns `HTTP 200`. Currently lags both `feature/wallet-liquid-glass` (`39d3635e`) and `sync` (`c632525d`). |
| **Railway `Postgres` (`production`)** | `postgres-ssl:18`, Alembic head `b9c4e1a27d03` (`46` tables) | **SCHEMA SYNCED** | Matches Alembic head `b9c4e1a27d03` in `sync/knowledge-reconciliation-spatial-3d`. |
| **Google Drive (`SmartCard_AI_Cloud`)** | Cold archive (`2026-11-30`, ID `1qdJmuQVBrcDqA8zP4T8ryUIQuRXlrj6G`) | **STALE (Nov 30)** | `00_Project_Management` & `05_Documentation` hold Nov 30 files; must be updated with Phase 1 & V1.0 docs after verification. |
| **Google Cloud Platform (GCP)** | `infra/terraform/` (`asia-south1`) | **NOT PROVISIONED** | Terraform not applied; `gcloud` unauthenticated; `vars.ENABLE_GCP_DEPLOY` not enabled. |

---

## 2. Auto-Deploy Safety Check (Verified `#12`)

- **Pushing to `sync/knowledge-reconciliation-spatial-3d` will NOT trigger any automatic deployment:**
  - `.github/workflows/ci-cd.yml` triggers only on `main`, `develop`, and PRs to `main`.
  - Railway `backend` and `frontend` `repoTriggers` do NOT watch `sync/knowledge-reconciliation-spatial-3d` or `main`.

---

## 3. Railway Alignment & Rollback Plan (Ready for Approved Release Window)

1. **Pre-Deploy:** Merge verified release candidate to `main`, then update Railway `production` `repoTriggers` for both `backend` (`d32a6a41-e0fc-417d-a30f-56d34a6e751c8`) and `frontend` (`4362e66e-d8d9-4a22-83d1-849e1096fb6d`) to `main`.
2. **Ordered Rollout:** Deploy `backend` first (runs `alembic upgrade head`; verify `/health` and `/health/ready` `200 OK`), then deploy `frontend` (verify `NEXT_PUBLIC_API_URL` and `/` `200 OK`).
3. **Rollback Target:**
   - `backend`: Deployment `a041a482-f5e2-4757-ae70-d3997f1e6048` (`39d3635e`) + `alembic downgrade <prev_rev>` if schema changed.
   - `frontend`: Deployment `521bbd98-7a16-4492-a0cc-e020f66e2802` (`191b6012`).

---

## 4. Google Drive Update Map (Exact File IDs to Update, Not Duplicate)

When syncing updated docs to `SmartCard_AI_Cloud` (`1qdJmuQVBrcDqA8zP4T8ryUIQuRXlrj6G`), update existing file IDs in place:
- `00_Project_Management/Architecture_Decisions/ARCHITECTURE.md` -> `1GDg0pgxn2ERpEf0PsFz6_sU1sM8LMeNi`
- `00_Project_Management/Project_Overview/FEATURE_INVENTORY.md` -> `1ytMLdzTNLu3gZf4zyy-WZXDUGCpe2tSi`
- `00_Project_Management/Roadmap/INNOVATION_LAB.md` -> `1-3IXvCer64_cIyQP5PCQ4fZwO9PB_Qcn`
- `05_Documentation/API_Documentation/API.md` -> `1eOxKyzXrpKxjeI7o8A8O7mUfrxsfyPu8`
- `05_Documentation/Competitor_Analysis/COMPETITOR_ANALYSIS.md` -> `1gs06CsfX0nGaKKH_FievtX1d-1RuDl_u`
- `05_Documentation/Technical_Documentation/DEPLOYMENT.md` -> `16_HkhPG3LriQ0DDdjIE7XTYthc3aSFH2`
- `05_Documentation/Technical_Documentation/README.md` -> `143-At3fldA6v-5-H3-MGxOycl_UKNUtE`
- `05_Documentation/User_Guides/USER_GUIDE.md` -> `1aN_LdOTsTD7Y-GYJTcl-ePXfR1r1_ogV`
