# SmartCard AI — Database Schema, Models & Migrations

> **Derived Authoritatively From:** [`backend/app/models/*.py`](../backend/app/models/), [`backend/alembic/versions/*.py`](../backend/alembic/versions/), and [`backend/app/db/seed.py`](../backend/app/db/seed.py)  
> **Reconciled:** 2026-12-03  
> **Engines Supported:** PostgreSQL 18 SSL (Live Railway Production) · PostgreSQL 16 (Docker Compose) · SQLite `aiosqlite` (Local Dev & Ephemeral Pytest Suite) via dialect-agnostic `app/db/types.py` (`GUID`, `StringList`)

---

## 1. Alembic Migration Chain (`6` Revisions)

Verified head revision in both local backend and live Railway PostgreSQL (`alembic upgrade head`):

| Order | Revision ID | Down Revision | Migration File | Purpose & Key Changes |
|---:|---|---|---|---|
| 1 | `4d50e2b7c029` | `None` | `4d50e2b7c029_initial_schema.py` | Initial 23 core tables (`users`, `banks`, `card_products`, `payment_methods`, `offers`, `recommendations`, `analytics`, `notifications`, `audit`, `innovation_proposals`, etc.) |
| 2 | `b4493497f391` | `4d50e2b7c029` | `b4493497f391_add_ecosystem_intelligence_tables.py` | Adds 8 Ecosystem & Trust tables (`merchant_payment_acceptance`, `benefit_change_logs`, `promo_calendar_events`, `loyalty_programmes`, `shopping_passports`, `api_access_grants`, `receipt_reconciliations`, `recommendation_bias_audits`) |
| 3 | `270f082e1986` | `b4493497f391` | `270f082e1986_add_nextgen_features_105_134.py` | Adds 10 Next-Gen tables (`payment_records_vault` through `offer_conflicts`) + extends `user_preferences` (`student_mode`, `preferred_language`, `voice_guide_enabled`, `high_contrast_mode`, `recommendation_priority`, `dashboard_widgets`) |
| 4 | `9f3c1e7a2b10` | `270f082e1986` | `9f3c1e7a2b10_add_ai_router_provenance_and_sync.py` | Adds 4 AI & provenance tables (`ai_model_configs`, `ai_model_invocations`, `financial_data_review_queue`, `sync_checkpoints`) + adds provenance & FX columns (`effective_from`, `effective_until`, `source_tier`, `source_url`, `verified_at`, `data_confidence_status`, `fx_markup_pct`, `foreign_txn_fee_note`) to `card_products` |
| 5 | `a4d8e2c19f01` | `9f3c1e7a2b10` | `a4d8e2c19f01_harden_innovation_votes_and_fix_seed_offer.py` | Creates `innovation_proposal_votes` with `UniqueConstraint("proposal_id", "user_id")` + `ON DELETE CASCADE`; updates seeded `[Demo] Yes Bank 7.5% Travel EMI Discount` from erroneous `14` to `7.5` |
| 6 | `b9c4e1a27d03` | `a4d8e2c19f01` | `b9c4e1a27d03_expand_ai_telemetry_and_model_fields.py` | **HEAD.** Expands `ai_model_invocations` with `requested_provider`, `success`, `error_category`, `prompt_tokens`, `completion_tokens`, `total_tokens`, `tools_executed` |

*(Engineering note: `app/db/models_registry.py` imports `AuditLog` and `InnovationProposal` from `app.models.audit`, which executes the module and registers `InnovationProposalVote` in `Base.metadata` even though `InnovationProposalVote` is not yet listed explicitly in `models_registry.py`'s `__all__`-style import tuple.)*

---

## 2. Verified Entity Relationship Diagram (Core & v2.0 Domains)

```
users ──1:1──▶ user_preferences
  │
  ├──1:N──▶ payment_methods ──N:1──▶ banks ──1:N──▶ card_products ──1:N──▶ card_benefits
  │             │                                       │
  │             └── (card_product_id FK) ───────────────┘
  ├──1:N──▶ purchase_queries ──1:N──▶ recommendations ──1:N──▶ recommendation_calculations
  │             │                             │
  │             └── (merchant_id / category)  └── (offer_id) ──▶ offers ──1:N──▶ verification_records
  │                                                                 ├──1:N──▶ offer_eligibility
  │                                                                 └──1:N──▶ offer_conditions
  ├──1:N──▶ user_transactions / savings_records / notifications / admin_users / audit_logs
  ├──1:N──▶ innovation_proposal_votes ◀──N:1── innovation_proposals
  ├──1:1──▶ shopping_passports · 1:N ──▶ api_access_grants · receipt_reconciliations
  ├──1:N──▶ payment_records_vault · payment_mandates · cash_expense_records
  ├──1:N──▶ household_groups ──1:N──▶ household_members / household_planned_purchases
  └──1:N──▶ sync_checkpoints · ai_model_configs / ai_model_invocations / financial_data_review_queue
```

---

## 3. Complete Table Inventory (`46` ORM Tables + `alembic_version` = `47` DB Tables)

### A. Users, Preferences & RBAC (`app/models/users.py`) — 3 Tables
1. **`users`** (`User`): Accounts (`id` UUID PK, unique `email` & nullable `phone`, `hashed_password`, `full_name`, `date_of_birth`, `is_active`, `is_verified`, `is_admin`, `consent_data_processing`, `consent_marketing`, timestamps).
2. **`user_preferences`** (`UserPreferences`): Per-user theme, `preferred_categories`, notification toggles (`notify_offer_expiry`, `notify_reward_expiry`, `notify_annual_fee`), `upi_only_mode`, `student_mode`, `preferred_language`, `voice_guide_enabled`, `high_contrast_mode`, `recommendation_priority`, `dashboard_widgets`.
3. **`admin_users`** (`AdminUser`): Role assignments (`SUPER_ADMIN`, `OFFER_REVIEWER`, `ANALYST`) linked 1:1 to `users`.

### B. Banks, Cards & Reward Programmes (`app/models/banks.py`) — 5 Tables
4. **`banks`** (`Bank`): Indian issuing banks (`name`, `short_name`, `website_url`, `is_active`).
5. **`card_products`** (`CardProduct`): Cards with fees (`annual_fee`, `joining_fee`, `annual_fee_waiver_spend`), reward structure (`reward_type`, `reward_rate`, `reward_cap_monthly`, `reward_point_value`, `fuel_surcharge_waiver`, `is_lifetime_free`), plus **Section 7 provenance & FX columns** (`effective_from`, `effective_until`, `source_tier`, `source_url`, `verified_at`, `data_confidence_status`, `fx_markup_pct`, `foreign_txn_fee_note`).
6. **`card_benefits`** (`CardBenefit`): Partner/category multipliers, caps & milestone perks.
7. **`reward_programmes`** (`RewardProgramme`): Bank reward programmes (`point_currency_name`, `expiry_months`, `min_redemption_points`, `redemption_fee_inr`).
8. **`reward_valuations`** (`RewardValuation`): Point conversion modes (`inr_per_point`, `realisability_factor`, `limitations`).

### C. Merchants & Payment Wallet (`app/models/merchants.py`, `payment_methods.py`) — 3 Tables
9. **`merchant_categories`** (`MerchantCategory`): Hierarchical MCC-aligned categories (`name`, `code`, optional `parent_id`).
10. **`merchants`** (`Merchant`): Merchant catalog (`name`, `aliases` JSON/array, `category_id`, `website_url`, `is_verified`).
11. **`payment_methods`** (`PaymentMethod`): User wallet rails (`type`: credit/debit/UPI/netbanking/wallet, `nickname`, `bank_id`, `card_product_id`, optional masked `last4` `^\d{4}$`, `network`, `annual_spend_ytd`, `reward_points_balance`, `is_active`). **Zero full PAN, CVV, PIN, or OTP columns exist.**

### D. Offers & Verification (`app/models/offers.py`) — 4 Tables
12. **`offers`** (`Offer`): Offer metadata (`offer_type`, `discount_type`, `discount_value`, `max_discount_amount`, `min_transaction_amount`, `applicable_categories`, `eligible_card_product_ids`, `exclusions`, `valid_from`, `valid_until`, `coupon_code`, `source_url`, `is_conditional`, `verification_status`, `verified_at`, `is_user_submitted`, `is_active`).
13. **`offer_eligibility`** (`OfferEligibility`): Relational card/network eligibility rules per offer.
14. **`offer_conditions`** (`OfferCondition`): Normalized exclusion and terms clauses.
15. **`verification_records`** (`VerificationRecord`): Immutable admin verification audit trail per offer.

### E. Recommendation Engine & Analytics (`app/models/recommendations.py`, `analytics.py`, `notifications.py`) — 6 Tables
16. **`purchase_queries`** (`PurchaseQuery`): Logged recommendation queries (`amount`, `merchant_id`, `merchant_name_raw`, `category_id`, `product_url`, `coupon_code`).
17. **`recommendations`** (`Recommendation`): Ranked options (`rank`, `is_recommended`, `instant_discount`, `cashback_amount`, `reward_points_earned`, `reward_monetary_value`, `processing_fee`, `convenience_fee`, `fuel_surcharge`, `gst_on_charges`, `emi_interest`, `net_benefit`, `final_payable_amount`, `confidence_level`, `explanation`).
18. **`recommendation_calculations`** (`RecommendationCalculation`): Ordered calculation audit trail steps (`step_order`, `step_name`, `amount_inr`, `formula_note`).
19. **`user_transactions`** (`UserTransaction`): Consented user transaction logs (`amount`, `merchant_id`, `payment_method_id`, `category_id`, earned savings).
20. **`savings_records`** (`SavingsRecord`): Aggregated monthly savings & missed-savings metrics.
21. **`notifications`** (`Notification`): User alerts (offer expiry, point expiry, fee waivers, due reminders, missed savings).

### F. Governance, Audit & Innovation Lab (`app/models/audit.py`) — 3 Tables
22. **`audit_logs`** (`AuditLog`): Action, resource type/ID, IP, user-agent, and JSON details for sensitive actions & admin operations.
23. **`innovation_proposals`** (`InnovationProposal`): Living R&D catalog (`IL-01`..`IL-10`) storing all 10+ R&D specification fields & aggregated `upvotes`.
24. **`innovation_proposal_votes`** (`InnovationProposalVote`): Per-user idempotent vote ledger with `UniqueConstraint("proposal_id", "user_id", name="uq_innovation_vote_proposal_user")` and `ON DELETE CASCADE` FKs (added in `a4d8e2c19f01`).

### G. Ecosystem & Trust Suites (`app/models/ecosystem.py`) — 8 Tables
25. **`merchant_payment_acceptance`** (`MerchantPaymentAcceptance`)
26. **`benefit_change_logs`** (`BenefitChangeLog`)
27. **`promo_calendar_events`** (`PromoCalendarEvent`)
28. **`loyalty_programmes`** (`LoyaltyProgramme`)
29. **`shopping_passports`** (`ShoppingPassport`)
30. **`api_access_grants`** (`ApiAccessGrant` — SHA-256 hashed scoped keys)
31. **`receipt_reconciliations`** (`ReceiptReconciliation`)
32. **`recommendation_bias_audits`** (`RecommendationBiasAudit`)

### H. Next-Gen Intelligence 105–134 (`app/models/nextgen.py`) — 10 Tables
33. **`payment_records_vault`** (`PaymentRecordVaultItem`)
34. **`payment_mandates`** (`PaymentMandate`)
35. **`provider_health_statuses`** (`ProviderHealthStatus`)
36. **`product_catalog_items`** (`ProductCatalogItem`)
37. **`price_history_records`** (`PriceHistoryRecord`)
38. **`cash_expense_records`** (`CashExpenseRecord`)
39. **`household_groups`** (`HouseholdGroup`)
40. **`household_members`** (`HouseholdMember`)
41. **`household_planned_purchases`** (`HouseholdPlannedPurchase`)
42. **`offer_conflicts`** (`OfferConflictRecord`)

### I. Multi-Model AI, Provenance & Sync (`app/models/ai_ecosystem.py`) — 4 Tables
43. **`ai_model_configs`** (`AIModelConfig`): Provider/model registry (`provider`, `model_id`, `display_name`, `model_version`, `complexity_tier`, `priority`, `is_enabled`, `cost_per_1k_tokens_inr`, `max_latency_ms`, `supports_structured_output`).
44. **`ai_model_invocations`** (`AIModelInvocation`): Persistent AI telemetry (`agent_name`, `task_complexity`, `provider`, `requested_provider`, `model_id`, `model_version`, `fallback_used`, `fallback_reason`, `success`, `error_category`, `latency_ms`, `prompt_tokens`, `completion_tokens`, `total_tokens`, `quality_score`, `grounding_verified`, `pii_redacted`, `tools_executed`, `summary`, `created_at`).
45. **`financial_data_review_queue`** (`FinancialDataReviewItem`): Human-in-the-loop staging queue (`entity_type`, `source_tier`, `conflict_reason`, `candidate_payload`, `status`, reviewer metadata).
46. **`sync_checkpoints`** (`SyncCheckpoint`): Cross-platform state markers (`WEB`, `ANDROID`, `IOS`).

---

## 4. Verified Seed Dataset (`backend/app/db/seed.py`)

Idempotent `seed_if_empty()` runs on initial app startup or via `python -m app.db.seed`:
- **Demo Users:** `3` accounts (`demo@smartcard.ai`, `admin@smartcard.ai`, `upi.student@smartcard.ai`).
- **Issuers & Products:** `15` Indian banks (`bank_defs`), `4` reward programmes (`prog_specs`), `32` card products (`card_specs`) tagged with `TIER_1_OFFICIAL_BANK` provenance.
- **Merchants & Categories:** `9` MCC categories (`cat_defs`) and `22` verified merchants (`merch_defs` — Amazon India, Flipkart, Myntra, Ajio, Meesho, Swiggy, Zomato, Blinkit, BigBasket, JioMart, DMart, MakeMyTrip, Cleartrip, Goibibo, IRCTC, Yatra, BookMyShow, Disney+ Hotstar, IndianOil, HPCL, BPCL, Croma).
- **Offers & Innovation Lab:** `55` demonstration offers (`demo_offers`, including expired & verified items; Yes Bank travel EMI fixed to `7.5%`), `10` Innovation Lab proposals (`IL-01`..`IL-10`).
- **AI Router & Review Queue:** `6` seeded `AIModelConfig` entries (`mock:smartcard-grounded-v1`, Google `gemini-3.5-flash-lite` / `gemini-4-hydrogen` / `gemini-4-neon`, OpenAI `gpt-4o-mini`, disabled Ollama `llama3.2`) + `2` sample `FinancialDataReviewItem` records.
