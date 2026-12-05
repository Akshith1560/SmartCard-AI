# Security Audit (`SECURITY_AUDIT.md`)

> **Scope:** Live Railway `production` & repository security posture for SmartCard AI (`sync/knowledge-reconciliation-spatial-3d`).  
> **Security Rule:** Zero passwords, API keys, JWTs, or DB connection strings are printed in this document.  
> **Related Docs:** [docs/SECURITY.md](docs/SECURITY.md) · [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) (`K-02`, `K-03`, `K-06`) · [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md)  
> **Last Verified:** 2026-12-05 (from `#51`, `#53`, `#54`, `#73`, `#75`)

---

## 1. Live Production Authentication & Exposure Findings (`#73`)

| Check | Target / Account | Observed HTTP Status | Risk / Assessment |
|---|---|---:|---|
| **Default Seeded Login** | `POST https://backend-production-2a4c75aa.up.railway.app/api/v1/auth/login` (`demo@smartcard.ai`) | **HTTP `200`** | **P0-Critical (`K-06`):** Historical `seed.py` standard demo account is active in live `production`. |
| **Default Seeded Admin Login** | `POST https://backend-production-2a4c75aa.up.railway.app/api/v1/auth/login` (`admin@smartcard.ai`) | **HTTP `200`** | **P0-Critical (`K-06`):** Historical `seed.py` admin account is active in live `production` with known repo-history credentials. |
| **Default Seeded Student Login** | `POST https://backend-production-2a4c75aa.up.railway.app/api/v1/auth/login` (`upi.student@smartcard.ai`) | **HTTP `200`** | **P0-Critical (`K-06`):** Historical `seed.py` student account is active in live `production`. |
| **Frontend Dashboard Shell** | `GET https://frontend-production-aaf3eef2.up.railway.app/dashboard` | **HTTP `200`** | Publicly reachable Next.js route shell (client-side auth gate / offline fallback). |
| **Unauthenticated Wallet API** | `GET https://backend-production-2a4c75aa.up.railway.app/api/v1/payment-methods` | **HTTP `401`** | Properly rejects unauthenticated API requests. |
| **Non-Existent Cards Route** | `GET https://backend-production-2a4c75aa.up.railway.app/api/v1/cards` | **HTTP `404`** | Route does not exist. |
| **Health Endpoint** | `GET https://backend-production-2a4c75aa.up.railway.app/health` | **HTTP `200`** | Public liveness probe (returns non-sensitive service metadata). |

---

## 2. Phase 2 / 2.1 Security Hardening Applied in Code

- **Source Provenance Allowlisting (`K-02`, `#51`):** `classify_source_tier()` in `backend/app/services/intelligence/data_pipeline.py` now enforces `https` + parsed `urlparse().hostname` against `OFFICIAL_BANK_DOMAINS` / `AUTHORIZED_PROVIDER_DOMAINS`.
- **Rate Limiter (`K-03`, `#51`):** `SecurityAndRateLimitMiddleware` supports optional async Redis sliding-window rate limiting when `REDIS_URL` is configured, with `asyncio.Lock`-guarded fallback.
- **Production Bootstrap Gating (`#51`):** `_should_bootstrap_db()` skips `create_all_tables()` and `seed_if_empty()` when `ENVIRONMENT=production` unless `AUTO_BOOTSTRAP_DB` is explicitly truthy.
- **Frontend Demo Gating (`K-06`, `#53`, `#75`):** `isDemoModeEnabled` (`NODE_ENV !== 'production' || NEXT_PUBLIC_ENABLE_DEMO_MODE === 'true'`) gates demo triggers in `authStore.ts`, `auth/page.tsx`, `AppShell.tsx`, and `dashboard/page.tsx`.

---

## 3. Historical Git Commit Credential Remediation Options

Because historical `seed.py` and `README.md` commits remain in Git history (`Akshith1560/SmartCard-AI`):
1. **Immediate & Mandatory (No History Rewrite):** Rotate/disable all 3 seeded accounts (`demo@smartcard.ai`, `admin@smartcard.ai`, `upi.student@smartcard.ai`) in Railway `production` PostgreSQL and revoke any active refresh tokens so historical credentials cannot authenticate against live systems.
2. **Optional Git History Scrub (Requires Explicit Approval):** Run `git filter-repo` or BFG Repo-Cleaner to purge historical seeded credential strings from Git history, followed by coordinated force-push and re-clone across all contributors. **Do NOT rewrite shared Git history without explicit user approval.**

---

## 4. Explicit Approval Requests Required Before Execution

No destructive or live-auth mutations have been performed. The following actions require **explicit user approval** before execution:
1. **Production Credential Rotation:** Updating password hashes for `admin@smartcard.ai`, `demo@smartcard.ai`, and `upi.student@smartcard.ai` in Railway `production` PostgreSQL (`users` table).
2. **Demo Account Disabling:** Setting `is_active = false` (or deleting) `demo@smartcard.ai` and `upi.student@smartcard.ai` in Railway `production` PostgreSQL prior to Private V1.0 release.
3. **Active Session / Refresh Token Revocation:** Revoking/invalidating existing refresh tokens (or rotating `SECRET_KEY` in Railway `backend` Variables, which invalidates all outstanding JWTs).
4. **Optional Git History Rewrite:** Explicit approval before any `git filter-repo` / BFG rewrite of `Akshith1560/SmartCard-AI`.
