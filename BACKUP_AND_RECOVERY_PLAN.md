# Backup and Recovery Plan (`BACKUP_AND_RECOVERY_PLAN.md`)

> **Scope:** PostgreSQL 18 (`Postgres` service `0c6a9f66-6aa0-423f-a3cc-305ad788eb8b`) backup, encryption, and isolated restore strategy for SmartCard AI.  
> **Related Docs:** [DATABASE_HEALTH_REPORT.md](DATABASE_HEALTH_REPORT.md) · [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) · [docs/CLOUD_MIGRATION_PLAN.md](docs/CLOUD_MIGRATION_PLAN.md)  
> **Last Verified:** 2026-12-05 (from `#50` & `#54`)

---

## 1. Recovery Objectives & Current Plan Gap

| Metric / Property | Current State | V1.0 Target (Jan 2, 2027) |
|---|---|---|
| **Railway Plan** | `HOBBY` (zero automated managed DB backups) | Automated daily `pg_dump -Fc` (Option A) or Railway Pro backups (Option B) |
| **RPO (Recovery Point Objective)** | Unbounded (manual/cold Nov 30 SQLite dumps only) | `<= 24 hours` (pre-deploy mandatory snapshot + daily scheduled dump) |
| **RTO (Recovery Time Objective)** | Manual rebuild + re-seed | `<= 30 minutes` for `pg_restore` into isolated target |
| **Production Data Volume** | `111.65 MB / 500 MB` (`postgres-volume`, `postgres-ssl:18`) | Monitored `< 70%` utilization |

---

## 2. Backup & Restore Options

### Option A — Automated `pg_dump -Fc` + AES-256 + Isolated Restore *(Recommended Zero-Upgrade Path)*
1. **Extract (Non-Destructive):**
   ```bash
   pg_dump -Fc --no-owner --no-acl "$DATABASE_URL" -f smartcard_prod_$(date +%F).dump
   ```
2. **Encrypt at Rest (Zero Plaintext Uploads):**
   ```bash
   openssl enc -aes-256-cbc -pbkdf2 -salt -in smartcard_prod_$(date +%F).dump -out smartcard_prod_$(date +%F).dump.enc
   ```
   Upload only `.dump.enc` + `sha256sum` to `SmartCard_AI_Cloud/06_Database_Backups` (never commit dumps or passphrases to Git).
3. **Isolated Restore Drill Target:**
   - **Railway Non-Production Env:** `SmartCard-AI-pr-7` (`fe8cd6b0-5cb1-47fe-8a1e-a5469c9e9670`) has an active `Postgres` (`0c6a9f66-6aa0-423f-a3cc-305ad788eb8b`) deployment (`7b108497-e4ab-402b-ba74-1477ebcf1489`, volume `535d72f8-4054-4098-9d78-6088babd43e0` @ `106.18 MB / 500 MB`) (`#50`). *(Note: `SmartCard-AI-pr-6` has `latestDeployment: null`.)*
   - **Local / CI Target:** Ephemeral `postgres:18` Docker container or GitHub Actions service container.
   - **Restore Command:**
     ```bash
     pg_restore --clean --if-exists --no-owner --no-acl -d "$ISOLATED_DATABASE_URL" smartcard_prod_$(date +%F).dump
     alembic current
     ```

### Option B — Railway Pro Managed Backups *(Paid Upgrade)*
- Upgrading Railway from `HOBBY` to `PRO` enables native Railway volume snapshots/backups without custom `pg_dump` scripting. Not enabled under current zero-unapproved-spend rules.

---

## 3. Observed Execution Blocker (`#50`, `#54`)

- **Tested Command:** `railway ssh -p cf5d09a5-a070-4310-b7b8-d433bbf63802 -e 87791502-ca6c-4adf-9dfc-ca5c7e74c312 -s 0c6a9f66-6aa0-423f-a3cc-305ad788eb8b -- pg_dump --version`
- **Observed Result:** **Exit `1`** — `No SSH keys found in your SSH agent or ~/.ssh/` (`Generate one with: ssh-keygen -t ed25519`).
- **Local Tooling Gap:** `pg_dump`, `psql`, `pg_restore`, and `docker` are not installed on either Linux (`/usr/bin/`) or Windows (`/mnt/c/Program Files/PostgreSQL/*/bin/`) (`#50`, `#73`).
- **Resolution Path:** Run `pg_dump -Fc` / `pg_restore` from a host or CI runner with `postgresql-client` (v18) installed and either an SSH key configured in `~/.ssh/` for `railway ssh` or `railway connect Postgres --tunnel-only`.
