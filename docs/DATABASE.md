# SmartCard AI — Database Design & ER Documentation

> **Engine:** PostgreSQL 16 (production) · SQLite `aiosqlite` (compatible local/test variant via dialect-agnostic SQLAlchemy 2.0 column types)  
> **Migrations:** Alembic (`backend/alembic/`)

---

## 1. Entity Relationship Diagram (Normalised Relational Schema)

```
+------------------------+       1:1       +---------------------------+
|         users          |-----------------|     user_preferences      |
+------------------------+                 +---------------------------+
| PK id (UUID)           |                 | PK id (UUID)              |
|    email (unique)      |                 | FK user_id (unique)       |
|    phone (unique)      |                 |    theme (light/dark/sys) |
|    hashed_password     |                 |    preferred_categories   |
|    full_name           |                 |    notify_offer_expiry    |
|    date_of_birth       |                 |    notify_reward_expiry   |
|    is_active/verified  |                 |    notify_annual_fee      |
|    is_admin            |                 |    upi_only_mode          |
|    consent_*           |                 +---------------------------+
+-----------+------------+
            | 1:N
            +----------------------------------------+---------------------------------------+
            |                                        |                                       |
            v                                        v                                       v
+------------------------+               +------------------------+              +------------------------+
|    payment_methods     |               |    purchase_queries    |              |   user_transactions    |
+------------------------+               +------------------------+              +------------------------+
| PK id (UUID)           |               | PK id (UUID)           |              | PK id (UUID)           |
| FK user_id             |               | FK user_id (nullable)  |              | FK user_id             |
|    type (ENUM)         |               |    amount (Numeric)    |              |    amount (Numeric)    |
|    nickname            |               | FK merchant_id         |              | FK merchant_id         |
| FK bank_id             |               |    merchant_name_raw   |              | FK payment_method_id   |
| FK card_product_id     |               | FK category_id         |              | FK category_id         |
|    last4 (masked only) |               |    product_url         |              |    cashback_earned     |
|    network (ENUM)      |               |    coupon_code         |              |    reward_points_earned|
|    annual_spend_ytd    |               +-----------+------------+              |    discount_received   |
+-----------+------------+                           | 1:N                       +------------------------+
            |                                        v
            | N:1                        +------------------------+       1:N    +---------------------------+
            v                            |    recommendations     |--------------|recommendation_calculations|
+------------------------+               +------------------------+              +---------------------------+
|     card_products      |               | PK id (UUID)           |              | PK id (UUID)              |
+------------------------+               | FK query_id            |              | FK recommendation_id      |
| PK id (UUID)           |               | FK payment_method_id   |              |    step_order (int)       |
| FK bank_id             |               | FK offer_id            |              |    step_name              |
|    name, category      |               |    rank, is_recommended|              |    input_value / output   |
|    network             |               |    instant_discount    |              |    formula_note           |
|    annual_fee          |               |    cashback_amount     |              +---------------------------+
|    annual_fee_waiver   |               |    reward_points/value |
|    reward_type / rate  |               |    charges / gst / emi |
|    reward_point_value  |               |    net_benefit         |
+----+--------------+----+               |    final_payable       |
     | 1:N          | N:1                |    confidence_level    |
     v              v                    +-----------+------------+
+-------------+  +-------------+                     | N:1
|card_benefits|  |    banks    |                     v
+-------------+  +-------------+         +------------------------+       1:N    +------------------------+
| PK id       |  | PK id       |         |         offers         |--------------|  verification_records  |
| FK card_id  |  |    name     |         +------------------------+              +------------------------+
|    category |  |    short    |         | PK id (UUID)           |              | PK id (UUID)           |
|    benefit  |  +-------------+         | FK bank_id             |              | FK offer_id            |
+-------------+                          | FK merchant_id         |              | FK admin_user_id       |
                                         |    offer_type / disc   |              |    status              |
+-------------------+                    |    min_txn / max_disc  |              |    source_checked_url  |
| reward_programmes |                    |    valid_from / until  |              |    notes               |
+-------------------+                    |    verification_status |              +------------------------+
| PK id             |                    +------+----------+------+
| FK bank_id        |                           | 1:N      | 1:N
|    name           |                           v          v
|    expiry_months  |                +----------------+  +------------------+
+---------+---------+                |offer_eligibility| | offer_conditions |
          | 1:N                      +----------------+  +------------------+
          v                          | PK id          |  | PK id            |
+-------------------+                | FK offer_id    |  | FK offer_id      |
| reward_valuations |                | FK card_id     |  |    condition_type|
+-------------------+                |    network     |  |    description   |
| PK id             |                +----------------+  +------------------+
| FK programme_id   |
|    redemption_mode|   Also: merchants, merchant_categories, savings_records,
|    inr_per_point  |         notifications, admin_users, audit_logs, innovation_proposals
+-------------------+
```

---

## 2. Table Inventory (45 Tables)

1. `users` — Authenticated user accounts, DOB (for age compliance), DPDP consents.
2. `user_preferences` — UI theme, notification preferences, spend alerts, payment mode, `student_mode`, `preferred_language`, `voice_guide_enabled`, `high_contrast_mode`, `recommendation_priority`, and `dashboard_widgets` preferences.
3. `banks` — Indian issuing banks & payment providers (15+ seeded).
4. `card_products` — Card product catalog with annual fees, fee waivers, base reward rates, and caps (30+ seeded).
5. `card_benefits` — Category-specific benefits, lounge access, milestone perks per card product.
6. `payment_methods` — User's wallet items (credit, debit, UPI, net banking, wallet). Masked `last4` only; **zero CVV/PIN/PAN**.
7. `merchant_categories` — Hierarchical MCC-style shopping categories (Electronics, Food Delivery, Travel, Groceries, Fashion, Fuel, Utilities, Entertainment).
8. `merchants` — Merchant directory with alias arrays for fuzzy matching and MCC category links.
9. `offers` — Centralised offer catalog with bank/merchant scopes, discount rules, caps, min spends, validity windows, source URLs, and verification status.
10. `offer_eligibility` — Relational eligibility rules linking offers to specific card products, networks, or minimum tiers.
11. `offer_conditions` — Normalised structured exclusions, redemption caps, and fine-print clauses.
12. `reward_programmes` — Bank reward point programmes (e.g., HDFC Reward Points, Axis EDGE REWARDS, Amex Membership Rewards).
13. `reward_valuations` — Conversion values by redemption mode (Statement Credit vs Flights/Hotels vs Gift Vouchers) with realisability ratios.
14. `purchase_queries` — Logged recommendation requests (amount, merchant, category, coupon, URL).
15. `recommendations` — Ranked payment recommendations per query with complete benefit/charge breakdown.
16. `recommendation_calculations` — Granular step-by-step calculation audit trail per recommendation.
17. `user_transactions` — Optional user-logged or consented spend records.
18. `savings_records` — Monthly aggregated spend, cashback, reward value, discounts, and missed-savings estimates.
19. `notifications` — Offer expiry, reward expiry, annual fee due, fee-waiver milestone, billing due, and missed savings alerts.
20. `verification_records` — Immutable verification audit trail per offer check.
21. `admin_users` — Admin roles (`SUPER_ADMIN`, `OFFER_REVIEWER`, `ANALYST`) linked to `users`.
22. `audit_logs` — Security & admin audit trail (action, resource, IP, user-agent, JSON delta).
23. `innovation_proposals` — Live Innovation Lab backlog tracking proposals across the 10-point evaluation rubric.
24. `merchant_payment_acceptance` — Verified acceptance per payment rail, delivery thresholds, platform fees & DCC risk.
25. `benefit_change_logs` — Historical reward devaluations, cap reductions, and fee changes.
26. `promo_calendar_events` — Verified promotional periods, bank sale windows & cap reset dates.
27. `loyalty_programmes` — Merchant loyalty memberships, earn rates & bank-offer stacking notes.
28. `shopping_passports` — Portable checkout preferences with field-level sharing consents.
29. `api_access_grants` — Scoped SHA-256 hashed tokens for Merchant & Personal Intelligence APIs.
30. `receipt_reconciliations` — Saved receipt-to-offer shortfall audit records and dispute drafts.
31. `recommendation_bias_audits` — Immutable sort-integrity audits proving non-commercial benefit ordering.
32. `payment_records_vault` — Searchable Unified Records Vault for invoices, receipts, confirmations & promo proof.
33. `payment_mandates` — Recurring UPI AutoPay, e-NACH & Card SI mandates with cancellation instructions.
34. `provider_health_statuses` — Payment rail, issuing bank & platform service availability/latency telemetry.
35. `product_catalog_items` — Canonical SKUs, specifications & measurement units (`g`, `kg`, `ml`, `l`, `unit`).
36. `price_history_records` — Cross-merchant & regional pricing with 30-day average & 90-day low benchmarks.
37. `cash_expense_records` — User-logged offline cash transactions bridging digital spend totals.
38. `household_groups` — Shared household workspaces (`owner_user_id`, `invite_code`).
39. `household_members` — Consenting family members & preferred payment rail summaries.
40. `household_planned_purchases` — Planned household buys with optimal payer rail assignments & savings.
41. `offer_conflicts` — Conflicting offer claims routed for Admin verification and resolution.
42. `ai_model_configs` — Multi-Model AI Router provider/model registry with complexity tiers, priority & fallback configuration.
43. `ai_model_invocations` — Telemetry and quality audit log per agent call (`latency_ms`, `fallback_used`, `grounding_verified`, `pii_redacted`).
44. `financial_data_review_queue` — Section 7 Human-in-the-Loop review queue for unverified/secondary card, offer & reward claims.
45. `sync_checkpoints` — Cross-platform device state checkpoints (`WEB`, `ANDROID`, `IOS`).
   *(Also extends `card_products` with `effective_from`, `effective_until`, `source_tier`, `source_url`, `verified_at`, `data_confidence_status`, `fx_markup_pct`, `foreign_txn_fee_note`.)*

---

## 3. Financial Precision & Indexing Guarantees

- **Exact Arithmetic:** All INR amounts, discounts, fees, GST, and interest values use `Numeric(14, 2)` / `Numeric(8, 4)` in SQL and Python `Decimal`—never IEEE-754 floating-point.
- **Hot-Path Indexes:** Composite/individual indexes on `users.email`, `payment_methods.user_id`, `offers.valid_from`, `offers.valid_until`, `offers.verification_status`, `offers.is_active`, `merchants.name`, `recommendations.query_id`, and `audit_logs.action`.
