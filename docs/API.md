# SmartCard AI — API Reference (`v1`)

> **Base URL:** `http://localhost:8000/api/v1` (development) · `https://api.smartcard.ai/api/v1` (production)  
> **Health Check:** `GET /health`  
> **Interactive Docs:** `GET /docs` (Swagger UI) · `GET /redoc` · `GET /openapi.json`

---

## 1. Authentication & DPDP Privacy (`/auth`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Public | Register user (captures DOB for minor safeguard & DPDP consents); returns access + refresh JWTs |
| `POST` | `/api/v1/auth/login` | Public | Authenticate with email + password; returns access + refresh JWTs |
| `POST` | `/api/v1/auth/refresh` | Public | Exchange refresh token for new token pair |
| `POST` | `/api/v1/auth/logout` | Bearer | Audit-logs session sign-out |
| `GET` | `/api/v1/auth/me` | Bearer | Retrieve current user profile, minor status, and preferences |
| `PUT` | `/api/v1/auth/me` | Bearer | Update profile, consent flags, theme, and notification preferences |
| `GET` | `/api/v1/auth/me/export` | Bearer | Download DPDP data portability JSON snapshot |
| `DELETE` | `/api/v1/auth/me` | Bearer | Permanently erase user personal data and deactivate account |

---

## 2. Smart Wallet & Financial Catalog

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/payment-methods` | Bearer | List user's active payment methods |
| `POST` | `/api/v1/payment-methods` | Bearer | Add credit card (blocked if user < 18), debit card, UPI, wallet, or net banking; accepts `last4` (`^\d{4}$`) only |
| `PUT` | `/api/v1/payment-methods/{method_id}` | Bearer | Update nickname, YTD spend, points balance, or billing day |
| `DELETE` | `/api/v1/payment-methods/{method_id}` | Bearer | Soft-delete payment method |
| `GET` | `/api/v1/banks` | Public | List supported banks |
| `GET` | `/api/v1/card-products` | Public | List card products (optional `?bank_id=`) |
| `GET` | `/api/v1/merchants` | Public | List/search verified merchants (`?search=`) |
| `GET` | `/api/v1/merchant-categories` | Public | List MCC-style categories |

---

## 3. Recommendation & EMI Engine (`/recommendations`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/recommendations/query` | Optional Bearer | Calculate & rank every eligible payment method (`amount`, `merchant_name`, `category`, `coupon_code`, `purchase_date`) |
| `POST` | `/api/v1/recommendations/emi-compare` | Public | Compare Full Payment vs No-Cost EMI vs Regular reducing-balance EMI including 18% GST & foregone benefits |
| `GET` | `/api/v1/recommendations/history` | Bearer | List past purchase queries for current user |
| `GET` | `/api/v1/recommendations/{query_id}` | Optional Bearer | Fetch full calculation audit trail for a saved query |

---

## 4. Offer Discovery (`/offers`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/offers` | Public / Optional Bearer | Filter by `bank_id`, `merchant_id`, `category`, `offer_type`, `payment_method_type`, `min_amount_lte`, `search`, `personalised`, `sort_by`, `page`, `limit` |
| `GET` | `/api/v1/offers/for-merchant/{merchant_id}` | Public | List active offers applicable to a merchant |
| `GET` | `/api/v1/offers/{offer_id}` | Public | Full offer conditions, exclusions, source URL & verification timestamp |
| `POST` | `/api/v1/offers/submit` | Bearer | Submit a community offer (flagged `UNVERIFIED` until admin review) |

---

## 5. Rewards, Analytics, Notifications & Education

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/rewards/overview` | Bearer | Points balances, conservative realisable INR values, fee-waiver progress & expiry alerts |
| `GET` | `/api/v1/analytics/dashboard` | Bearer | Monthly spent, savings, cashback, discounts, missed-savings summary |
| `GET` | `/api/v1/analytics/spending-by-category` | Bearer | Category spend & savings breakdown |
| `GET` | `/api/v1/analytics/payment-method-breakdown` | Bearer | Payment rail breakdown, monthly trend, top merchants |
| `GET` | `/api/v1/analytics/missed-savings` | Bearer | Retrospective missed-savings estimate with transparent disclaimer |
| `POST` | `/api/v1/analytics/transactions` | Bearer | Log a consented transaction |
| `GET` | `/api/v1/notifications` | Bearer | List user notifications |
| `PUT` | `/api/v1/notifications/{notification_id}/read` | Bearer | Mark notification read |
| `POST` | `/api/v1/notifications/mark-all-read` | Bearer | Mark all notifications read |
| `DELETE` | `/api/v1/notifications/{notification_id}` | Bearer | Delete notification |
| `GET` | `/api/v1/education/guides` | Public | Financial Knowledge Centre articles & glossary |

---

## 6. AI Assistant & Innovation Lab

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/assistant/chat` | Optional Bearer | Natural-language payment query grounded strictly in `RecommendationEngine` |
| `GET` | `/api/v1/innovation/proposals` | Public | List Innovation Lab feature proposals |
| `POST` | `/api/v1/innovation/proposals` | Admin | Create new Innovation Lab proposal |
| `POST` | `/api/v1/innovation/proposals/{proposal_id}/upvote` | Public | Upvote an Innovation Lab proposal |

---

## 7. Admin Operations (`/admin` — Requires `is_admin = True`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/admin/analytics` | Admin | Platform totals (users, verified/unverified/expired/stale offers, queries) |
| `GET` | `/api/v1/admin/offers` | Admin | List all offers |
| `POST` | `/api/v1/admin/offers` | Admin | Create verified offer |
| `PUT` | `/api/v1/admin/offers/{offer_id}` | Admin | Edit offer |
| `DELETE` | `/api/v1/admin/offers/{offer_id}` | Admin | Deactivate offer |
| `POST` | `/api/v1/admin/offers/{offer_id}/verify` | Admin | Verify/flag offer & append `VerificationRecord` |
| `POST` | `/api/v1/admin/offers/expire-sweep` | Admin | Auto-mark expired offers inactive |
| `POST` | `/api/v1/admin/banks` | Admin | Add issuing bank |
| `POST` | `/api/v1/admin/merchants` | Admin | Add verified merchant |
| `GET` | `/api/v1/admin/audit-logs` | Admin | View security & admin audit trail |

---

## 8. Intelligence Suites (Features 71–91)

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/intelligence/payment/checkout-analyze` | Optional Bearer | Checkout & offer-stacking analysis (Features 71, 74) |
| `POST` | `/api/v1/intelligence/payment/acceptance-predict` | Public | Merchant acceptance prediction across rails & wallets (72) |
| `POST` | `/api/v1/intelligence/payment/failure-recovery` | Optional Bearer | Failure cause analysis, reversal TAT & safe alternatives (73) |
| `POST` | `/api/v1/intelligence/payment/currency-trap` | Public | Foreign FX markup, 18% GST & INR DCC trap detector (75) |
| `POST` | `/api/v1/intelligence/financial/break-even` | Public | Fee waiver / spend threshold break-even calculator (76) |
| `GET` | `/api/v1/intelligence/financial/devaluation-and-changes` | Public | Reward devaluation alerts & benefit change history (77, 84) |
| `GET` | `/api/v1/intelligence/financial/compatibility-matrix` | Public | Compatible vs conditional vs incompatible stacking matrix (78) |
| `POST` | `/api/v1/intelligence/financial/cost-timeline` | Public | Present vs delayed fee/interest timeline projection (79) |
| `GET` | `/api/v1/intelligence/financial/opportunity-calendar` | Public | Verified sales, cap resets & expiry calendar (80) |
| `POST` | `/api/v1/intelligence/financial/small-purchase` | Public | Small-ticket fee vs reward erosion check (81) |
| `GET` | `/api/v1/intelligence/financial/hidden-costs` | Public | Convenience, PG & delivery fee benchmark across merchants (82) |
| `POST` | `/api/v1/intelligence/financial/forecast` | Public | Hypothetical annual category-spend savings scenarios (83) |
| `GET` | `/api/v1/intelligence/financial/efficiency-report` | Bearer | Unused benefits, avoidable fees & habit efficiency score (85) |
| `POST` | `/api/v1/intelligence/shopping/checkout-simulate` | Optional Bearer | Delivery, platform fee & cart threshold simulation (86, 87, 90) |
| `POST` | `/api/v1/intelligence/shopping/receipt-reconcile` | Bearer | Reconcile uploaded/pasted receipts vs expected offer savings (88) |
| `POST` | `/api/v1/intelligence/shopping/refund-impact` | Public | Calculate refund clawback on threshold breach (89) |
| `GET` | `/api/v1/intelligence/shopping/loyalty-overlaps` | Public | Overlap matrix across merchant loyalty & bank cards (91) |

---

## 9. Trust, Transparency & Ecosystem Innovations (Features 92–104)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/trust/offer-authenticity` | Public | Verified/Conditional/Partially Verified/Expired/Estimated audit (92, 98) |
| `POST` | `/api/v1/trust/terms-translate` | Public | Plain-English promotional T&C translator preserving source links (93) |
| `GET` | `/api/v1/trust/savings-proof` | Optional Bearer | Deterministic Savings Proof Breakdown report (94) |
| `POST` | `/api/v1/trust/dispute-prepare` | Public | 3-tier escalation path, checklist & RBI Ombudsman complaint draft (95) |
| `GET` | `/api/v1/trust/privacy-footprint` | Bearer | Stored record counts, consents & zero-PAN/CVV guarantees (96) |
| `GET` | `/api/v1/trust/bias-audit` | Public | Recommendation neutrality & non-commercial sort verification log (97) |
| `GET` / `PUT` | `/api/v1/ecosystem/passport` | Bearer | Portable Universal Shopping Passport & granular sharing toggles (99) |
| `GET` | `/api/v1/ecosystem/marketplace` | Public | Verified offers & loyalty schemes marketplace (101) |
| `GET` | `/api/v1/ecosystem/payment-graph` | Optional Bearer | Banks, cards, merchants, offers & wallet entity graph (102) |
| `GET` / `POST` / `DELETE` | `/api/v1/ecosystem/api-grants` | Bearer | Scoped SHA-256 Merchant & Personal API key management (100, 103) |
| `POST` | `/api/v1/ecosystem/merchant-intelligence/evaluate` | `X-SmartCard-Key` | Privacy-preserving merchant checkout intelligence endpoint (100) |
| `POST` | `/api/v1/ecosystem/personal-intelligence/calculate` | `X-SmartCard-Key` | Scoped personal savings calculation with zero PII exposure (103) |
| `GET` | `/api/v1/ecosystem/global-translator` | Public | International payment rails (SEPA, FPS, PIX, PayNow) & glossary (104) |

---

## 10. Next-Generation Intelligence Expansion (Features 105–134)

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/nextgen/transactions/decode` | Public | Decode cryptic card/UPI narrations to merchant, MCC & purpose (105) |
| `POST` | `/api/v1/nextgen/transactions/invoice-parse` | Optional Bearer | Extract GST/items/fees/discounts from invoice text & optionally save to Vault (106) |
| `GET` | `/api/v1/nextgen/transactions/patterns` | Bearer | Analyse authorised digital & cash recurring patterns & spikes (107) |
| `POST` | `/api/v1/nextgen/safety/merchant-crosscheck` | Public | Cross-check claimed merchant, descriptor, domain & VPA (108) |
| `GET` / `POST` / `DELETE` | `/api/v1/nextgen/vault` | Bearer | Unified Payment Records Vault searchable CRUD (109) |
| `POST` | `/api/v1/nextgen/safety/qr-verify` | Public | Inspect UPI QR payload, VPA type, MCC & receive-scam indicators (110) |
| `POST` | `/api/v1/nextgen/safety/payment-request-explain` | Public | Plain-English explanation & red-flag audit for collect/mandate asks (111) |
| `GET` | `/api/v1/nextgen/safety/duplicate-charges` | Bearer | Detect same-merchant near-identical charges within 48 hours (112) |
| `GET` | `/api/v1/nextgen/safety/network-health` | Public | Verified payment rail, issuing bank & switch latency/outage telemetry (113) |
| `POST` | `/api/v1/nextgen/safety/status-reconcile` | Public | Compare initiation, gateway & bank settlement legs vs RBI T+1/T+5 TAT (114) |
| `GET` / `POST` / `PATCH` | `/api/v1/nextgen/mandates` | Bearer | Recurring UPI AutoPay / e-NACH / Card SI transparency & cancellation steps (115) |
| `GET` / `POST` | `/api/v1/nextgen/safety/scam-education` | Public | Payment scam education scenarios & interactive defence quizzes (116) |
| `POST` | `/api/v1/nextgen/price/unit-compare` | Public | Normalise prices per 100g, 100ml, or unit using `Decimal` math (117) |
| `POST` | `/api/v1/nextgen/price/promo-authenticity` | Public | Detect inflated banner discounts vs 30d average & 90d low (118) |
| `POST` | `/api/v1/nextgen/price/bundle-value` | Public | Evaluate bundle vs standalone needed component costs (119) |
| `POST` | `/api/v1/nextgen/price/tax-fee-breakdown` | Public | Deconstruct pre-tax base, GST slab, fee + 18% fee GST & net payable (120) |
| `GET` | `/api/v1/nextgen/price/product-match` | Public | Cross-merchant SKU identity matching & regional landed price compare (121, 122) |
| `GET` | `/api/v1/nextgen/experience/student-mode` | Public | Student Safe 55/25/20 budget guidance & zero-debt habits (123) |
| `GET` / `POST` | `/api/v1/nextgen/experience/cash-digital-bridge` | Bearer | Log offline cash purchases alongside digital transactions (124) |
| `GET` / `POST` | `/api/v1/nextgen/experience/household` | Bearer | Consent-explicit Shared Household Purchase Planner, members & assignments (125) |
| `GET` | `/api/v1/nextgen/experience/localize` | Public | Financial terms in `en`, `hi`, `ta`, `te`, `mr` with contextual examples (126, 128) |
| `GET` | `/api/v1/nextgen/experience/glossary` | Public | Searchable personal financial terminology glossary (127) |
| `GET` | `/api/v1/nextgen/experience/portability-export` | Bearer | Portable JSON / CSV archive export (vault, cash, txns, mandates) (129) |
| `POST` | `/api/v1/nextgen/platform/rule-simulate` | Optional Bearer | Sensitivity simulator for hypothetical caps, point values & fees (130) |
| `GET` / `POST` / `PATCH` | `/api/v1/nextgen/platform/offer-conflicts` | Public / Bearer / Admin | Flag conflicting offer sources & route to Admin verification (131) |
| `GET` | `/api/v1/nextgen/platform/merchant-category` | Public | MCC classification impact & uncertain-classification disclosure (132) |
| `GET` | `/api/v1/nextgen/platform/integration-health` | Public | Internal service latencies, sync flags & moderation queues (133) |
| `GET` / `PUT` | `/api/v1/nextgen/platform/personalisation` | Bearer | Priority strategy, student mode, language, voice guide & widgets (134) |

---

## 11. Multi-Model AI Router, 10 Agents, Provenance & Cross-Platform Sync (`/api/v1/ecosystem-ai/*`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/ecosystem-ai/providers/status` | Public | Truthful live credential & authorization status per AI provider (`mock`/`google`/`openai`/`ollama`) |
| `GET` | `/api/v1/ecosystem-ai/models` | Public | List configured models across `LOW`/`MEDIUM`/`HIGH` complexity tiers |
| `PUT` | `/api/v1/ecosystem-ai/models/{id}` | Admin Bearer | Enable/disable models, adjust routing priority or complexity tier |
| `POST` | `/api/v1/ecosystem-ai/route-preview` | Public | Preview authorized fallback chain & PII redaction mask result |
| `GET` | `/api/v1/ecosystem-ai/agents` | Public | Inspect all 10 specialized AI agents, controlled tools & output schemas |
| `POST` | `/api/v1/ecosystem-ai/agents/{agent_name}/run` | Optional Bearer | Execute any tool-grounded specialized agent cleanly |
| `GET` | `/api/v1/ecosystem-ai/invocations` | Public | Recent model invocations with latency, fallback, and grounding status |
| `GET` | `/api/v1/ecosystem-ai/provenance/cards` | Public | Card catalog with source tiers, official URLs, verified timestamps & FX markup |
| `GET` | `/api/v1/ecosystem-ai/provenance/quality-audit` | Public | Catalog completeness score, missing sources & pending human reviews |
| `GET` / `POST` / `PATCH` | `/api/v1/ecosystem-ai/review-queue` | Public / Bearer / Admin | Submit secondary claims for review & admin Approve/Reject escalation |
| `GET` / `POST` | `/api/v1/ecosystem-ai/sync/checkpoints` | Bearer | Record and retrieve Web / Android / iOS state sync checkpoints |
