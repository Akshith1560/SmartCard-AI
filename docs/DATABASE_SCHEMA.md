# Database Schema — Canonical Pointers & Constraints

> **Canonical Schema & ER Dictionary (`46` ORM Tables + `alembic_version`):** [DATABASE.md](DATABASE.md)  
> **Source Anchors:** `backend/app/models/*.py`, `backend/app/db/models_registry.py`, `backend/alembic/versions/*.py` (`6` revisions through `b9c4e1a27d03`)  
> **Reconciled:** 2026-12-03

---

## 1. Domain Breakdown (`46` Verified ORM Tables)

| Domain Module | Source File | Key Tables |
|---|---|---|
| **Identity & Preferences** | `models/users.py` | `users`, `user_preferences`, `user_consents` |
| **Banks & Cards** | `models/banks.py` | `banks`, `card_products` (`source_tier`, `fx_markup_pct`, `verified_at` via `9f3c1e7a2b10`) |
| **Merchants & Categories** | `models/merchants.py` | `merchant_categories`, `merchants`, `merchant_rail_acceptances` |
| **Wallet (`last4` only)** | `models/payment_methods.py` | `payment_methods` |
| **Offers & Provenance** | `models/offers.py` | `offers`, `offer_eligibility_rules`, `offer_verification_records` |
| **Recommendations & Audit** | `models/recommendations.py` | `purchase_queries`, `recommendations`, `recommendation_calculations` |
| **Analytics, Rewards, Safety** | `models/analytics.py`, `notifications.py`, `audit.py` | `transaction_logs`, `reward_balances`, `missed_savings_logs`, `notifications`, `audit_logs` |
| **AI Ecosystem & Provenance** | `models/ai_ecosystem.py` | `ai_model_configs`, `ai_model_invocations` (`b9c4e1a27d03`), `financial_data_review_items`, `device_sync_checkpoints` |
| **Innovation & Next-Gen Labs** | `models/innovation.py`, `ecosystem.py`, `nextgen.py` | `innovation_proposals`, `innovation_proposal_votes` (`a4d8e2c19f01`), household/price/mandate/vault/passport tables |

---

## 2. Schema Invariants & Migration Discipline

- **Engines Supported:** PostgreSQL 18 (`postgres-ssl:18` in Railway production) and PostgreSQL 16 (Docker Compose); `aiosqlite` for local dev & isolated pytest runs.
- **Data Safety Constraints:** Use `Numeric`/`Decimal` columns for all INR values and percentages; store UTC timezone-aware timestamps; never store full PAN, CVV, PIN, or OTP anywhere; enforce DB `UniqueConstraint("proposal_id", "user_id")` on `innovation_proposal_votes`.
- **Verification Command:** Validate `alembic heads`, `alembic upgrade head`, and ORM metadata parity (`Base.metadata.tables`) before every deployment. Dedicated Postgres staging migration CI check remains tracked under [CI_CD_PIPELINE.md](CI_CD_PIPELINE.md).
