# SmartCard AI — Zero-Card Permanent Free Migration (Railway → Neon + Render + Vercel)

This checklist migrates SmartCard AI off Railway's 30-day trial onto a permanent, non-expiring free stack that requires **no credit or debit card** and **never deletes your database or project**:

- **Database (PostgreSQL 18):** Neon Free (1 GB storage, 100 CU-hrs/mo, permanent, no card)
- **Backend (FastAPI Docker):** Render Free Web Service (750 hrs/mo, Singapore region, no card)
- **Frontend (Next.js 14):** Vercel Hobby (100 GB bandwidth/mo, Git auto-deploys, no card)

---

## 1. Export Your Current Railway PostgreSQL Database (Before 30-Day Cutoff)

Copy your Railway `DATABASE_PUBLIC_URL` (from Railway → Postgres → Variables) and run:

```bash
pg_dump --format=custom --no-owner --no-acl "$RAILWAY_DATABASE_PUBLIC_URL" -f smartcard_railway_backup.dump
```

*(You can also download the latest encrypted backup artifact from your GitHub Actions `Scheduled Encrypted PostgreSQL 18 Backup` workflow.)*

---

## 2. Create Neon Free PostgreSQL 18 Database

1. Sign up at [neon.tech](https://neon.tech) with GitHub (no card required).
2. Create a new project:
   - **Name:** `smartcard-ai`
   - **Postgres version:** `18`
   - **Region:** `AWS Asia Pacific (Singapore) ap-southeast-1` (matches Render Singapore for lowest DB latency).
3. Copy the **Direct** connection string (`NEON_DIRECT_URL`) and restore your Railway dump:

```bash
pg_restore --no-owner --no-acl --clean --if-exists -d "$NEON_DIRECT_URL" smartcard_railway_backup.dump
```

4. Copy the **Pooled** connection string (`NEON_POOLED_URL`) for the backend. `backend/app/core/config.py` automatically normalizes Neon's `sslmode=require&channel_binding=require` query parameters for `asyncpg`.

---

## 3. Deploy Backend on Render Free (via `render.yaml`)

1. Sign up at [render.com](https://render.com) with GitHub (no card required).
2. Click **New + → Blueprint**, connect `Akshith1560/SmartCard-AI`, and select `render.yaml` on `main`.
3. Fill in the two prompted environment variables:
   - `DATABASE_URL`: paste your Neon pooled connection string.
   - `FRONTEND_URL`: temporarily `https://localhost:3000` (you will update this to your Vercel URL in Step 4).
4. Wait for the build and startup (`alembic upgrade head` runs automatically before `uvicorn`).
5. Verify both endpoints return **HTTP 200**:
   - `https://<your-render-service>.onrender.com/health` (`git_sha` matches `main`)
   - `https://<your-render-service>.onrender.com/health/ready` (`database: connected`)

*(Note: Do **not** create a Render Free Postgres database — Render's free Postgres expires after 30 days. Always use Neon Free.)*

---

## 4. Deploy Frontend on Vercel Hobby

1. Sign up at [vercel.com](https://vercel.com) with GitHub (no card required).
2. Import `Akshith1560/SmartCard-AI`:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Next.js`
   - **Environment Variable:** `NEXT_PUBLIC_API_URL=https://<your-render-service>.onrender.com`
3. Deploy and copy your live Vercel URL (e.g., `https://smartcard-ai.vercel.app`).
4. Go back to **Render → `smartcard-ai-backend` → Environment**, update `FRONTEND_URL` to your exact Vercel URL, and trigger a redeploy so CORS allows your Vercel domain.

---

## 5. Update GitHub Actions Backup Secret & Verify

1. In GitHub (`Akshith1560/SmartCard-AI → Settings → Secrets and variables → Actions`), update `DATABASE_URL` to your **Neon Direct** connection string so `Scheduled Encrypted PostgreSQL 18 Backup` backs up Neon.
2. Trigger a manual run of `Scheduled Encrypted PostgreSQL 18 Backup` and confirm it passes.
3. Open `https://<your-vercel-domain>/price-intel`, add and delete a test cash expense, and verify `/api/health` returns HTTP 200.
4. Once verified, you can safely leave Railway behind with zero data loss.
