# Backup and Recovery Plan (`BACKUP_AND_RECOVERY_PLAN.md`)

> **Scope:** PostgreSQL 18 (`Postgres` service `0c6a9f66-6aa0-423f-a3cc-305ad788eb8b`) backup, encryption, and isolated restore strategy for SmartCard AI.  
> **Related Docs:** [DATABASE_HEALTH_REPORT.md](DATABASE_HEALTH_REPORT.md) · [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) · [docs/CLOUD_MIGRATION_PLAN.md](docs/CLOUD_MIGRATION_PLAN.md)  
> **Last Verified:** 2026-12-08 (Phase 4 Final Closure against `main @ b03e2168`)

---

## 1. Recovery Objectives & Current Plan Gap

| Metric / Property | Current State | V1.0 Target (Jan 2, 2027) |
|---|---|---|
| **Railway Plan** | `HOBBY` (zero automated managed DB backups) | Automated 3-hour `pg_dump -Fc` (`.github/workflows/postgres-backup.yml`) |
| **Configured Schedule & Retention** | `cron: "17 */3 * * *"` (every 3h UTC) + `90`-day artifact retention + GFS pruning | 90-day workflow artifact retention (or S3/R2 / private backup repo) |
| **Demonstrated Execution** | `workflow_dispatch` Run `47898324274` (`16094128219`) succeeded; `0` `schedule` runs observed yet | Verified recurring 3-hour `schedule` runs + fresh post-auth-migration backup |
| **Recovery Targets** | RPO target `<= 3h` (pending first observed cron run); RTO target `<= 30m` | Mandatory `sha256sum -c` + monthly isolated `pg_restore` drill |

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

---

## 4. Phase 4 Workflow Audit & Multi-Point Retention Proposal (2026-12-08)

- **Inspected Workflow (`333eab0`):** [`.github/workflows/postgres-backup.yml`](.github/workflows/postgres-backup.yml)
  - **Configured Schedule:** `cron: "17 */3 * * *"` (every 3 hours UTC) plus `workflow_dispatch`.
  - **Dump & Encryption:** Uses `postgres:18-alpine` (`pg_dump -Fc -Z 9` + `pg_restore --list` validation), encrypts with `gpg --symmetric --cipher-algo AES256`, shreds plaintext dump, and computes `sha256sum`.
  - **Configured Storage & Retention:** Uploads to S3/Cloudflare R2 (`BACKUP_S3_BUCKET`) or private GitHub backup repo (`BACKUP_GIT_REPO`) when configured, otherwise falls back to `actions/upload-artifact@v4` with **`retention-days: 90`** and GFS pruning (without deleting all prior artifacts).
  - **Mandatory Pre-Decryption Checksum:** Reconciled `.github/workflows/recovery-check.yml` fails closed if the `.gpg` archive or `.sha256` file is missing and runs `sha256sum -c` before `gpg --decrypt`.
- **Isolated Restoration Status (`16094128219`):** **PASSED** via GitHub Actions `Recovery fixture verification` (`workflow_dispatch`, Run [`48000375568`](https://github.com/Akshith1560/SmartCard-AI/actions/runs/48000375568), `main @ 333eab01af9dd074dc66d8693c41bf8466652dd1`):
  - `recovery-fixture` ([job 147253771276](https://github.com/Akshith1560/SmartCard-AI/actions/runs/48000375568/job/147253771276)): **Succeeded**.
  - `isolated-pg18-restore-drill` ([job 147253770954](https://github.com/Akshith1560/SmartCard-AI/actions/runs/48000375568/job/147253770954)): **Succeeded** — downloaded artifact `16094128219`, decrypted AES-256 GPG archive, and restored into isolated `postgres:18` (Alembic head `d7a4c2e8f103`, `51` tables in `public` schema, `users = 4`, `offers = 55`, `payment_methods = 6`).
- **Recommended Multi-Point Retention Policy (for S3/R2 or Private Backup Repo):**
  - **Daily:** Retain last **7** daily encrypted snapshots.
  - **Weekly:** Retain last **4** weekly (Sunday) encrypted snapshots.
  - **Monthly:** Retain last **3** monthly (1st-of-month) encrypted snapshots.
  - **Restore Verification Cadence:** Run an automated monthly non-destructive `pg_restore` into an ephemeral `postgres:18` service container verifying table counts, constraints, and `alembic current`.
