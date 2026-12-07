# SmartCard AI — Authoritative API Contract Reference

> **Derived Authoritatively From:** [`backend/app/api/v1/endpoints/*.py`](../backend/app/api/v1/endpoints/), [`backend/app/main.py`](../backend/app/main.py), and live OpenAPI specification `https://backend-production-2a4c75aa.up.railway.app/openapi.json` (`version=2.0.0`)  
> **Reconciled:** 2026-12-03 (`126` URL paths · **`142` HTTP operations**: `2` root health checks + `140` `/api/v1/*` operations)  
> **Production Base URL (Railway):** `https://backend-production-2a4c75aa.up.railway.app` · **Local Dev:** `http://localhost:8000`  
> **Interactive Specs:** `GET /docs` (Swagger UI) · `GET /redoc` · `GET /openapi.json`

**Auth Legend (Verified Against Endpoint FastAPI Dependencies):**
- `Public` — No Authorization header required
- `Optional Bearer` — `get_optional_current_user`: works unauthenticated, personalises when Bearer JWT supplied
- `Bearer` — `get_current_user`: requires valid `Authorization: Bearer <access_token>` (`401` otherwise)
- `Admin Bearer` — `get_current_admin_user`: requires `is_admin=True` (`403` otherwise)
- `X-SmartCard-Key` — Scoped API key verified via SHA-256 hash against `api_access_grants`

---

## 0. Service Health (`2` Routes — `app/main.py`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Liveness check (`status`, `service`, `version: "2.0.0"`, `environment`) |
| `GET` | `/health/ready` | Public | Executes `SELECT 1` DB readiness probe and returns `ai_default_provider` |

---

## 1. Authentication & DPDP Controls (`/api/v1/auth` — `8` Routes)

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Public | Register user with DOB minor check & DPDP consents; returns access + refresh JWTs |
| `POST` | `/api/v1/auth/login` | Public | Authenticate email + password; returns access + refresh JWTs |
| `POST` | `/api/v1/auth/refresh` | Public | Exchange refresh JWT for new access/refresh token pair |
| `POST` | `/api/v1/auth/logout` | Bearer | Audit-logs session sign-out |
| `GET` | `/api/v1/auth/me` | Bearer | Current user profile, minor flag, and preferences |
| `PUT` | `/api/v1/auth/me` | Bearer | Update profile, consents, theme, and notification flags |
| `GET` | `/api/v1/auth/me/export` | Bearer | DPDP personal data portability JSON export |
| `DELETE` | `/api/v1/auth/me` | Bearer | Permanently erase user personal data and deactivate account |

---

## 2. Smart Wallet & Financial Catalog (`8` Routes — `payment_methods.py`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/payment-methods` | Bearer | List user's active payment methods |
| `POST` | `/api/v1/payment-methods` | Bearer | Add card/UPI/wallet (`CREDIT_CARD` blocked if age < 18; `last4` `^\d{4}$` only) |
| `PUT` | `/api/v1/payment-methods/{method_id}` | Bearer | Update nickname, YTD spend, points balance, or statement day |
| `DELETE` | `/api/v1/payment-methods/{method_id}` | Bearer | Soft-delete payment method |
| `GET` | `/api/v1/banks` | Public | List supported issuing banks |
| `GET` | `/api/v1/card-products` | Public | List card products (optional `?bank_id=`) |
| `GET` | `/api/v1/merchants` | Public | List/search verified merchants (`?search=`) |
| `GET` | `/api/v1/merchant-categories` | Public | List MCC-style categories |

---

## 3. Core Recommendations, Offers, Rewards, Analytics & Education (`19` Routes)

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/recommendations/query` | Optional Bearer | Calculate & rank every eligible payment rail deterministically |
| `POST` | `/api/v1/recommendations/emi-compare` | Public | Compare Full Pay vs No-Cost EMI vs Regular reducing-balance EMI + 18% GST |
| `GET` | `/api/v1/recommendations/history` | Bearer | List past purchase queries for current user |
| `GET` | `/api/v1/recommendations/{query_id}` | Optional Bearer | Fetch calculation audit trail for a saved query |
| `GET` | `/api/v1/offers` | Optional Bearer | Filter/sort active offers (`?verified_only=true` excludes unverified; expired excluded) |
| `GET` | `/api/v1/offers/for-merchant/{merchant_id}` | Public | List active offers for a specific merchant |
| `GET` | `/api/v1/offers/{offer_id}` | Public | Full offer conditions, exclusions, source URL & verification details |
| `POST` | `/api/v1/offers/submit` | Bearer | Submit user offer (flagged `UNVERIFIED` pending admin review) |
| `GET` | `/api/v1/rewards/overview` | Bearer | Point balances, 85% conservative INR value, waiver progress & expiry alerts |
| `GET` | `/api/v1/analytics/dashboard` | Bearer | Monthly spend, savings, cashback, discounts & missed-savings summary |
| `GET` | `/api/v1/analytics/spending-by-category` | Bearer | Category spend & savings breakdown |
| `GET` | `/api/v1/analytics/payment-method-breakdown` | Bearer | Payment rail breakdown, trend & top merchants |
| `GET` | `/api/v1/analytics/missed-savings` | Bearer | Retrospective missed-savings analysis |
| `POST` | `/api/v1/analytics/transactions` | Bearer | Log a user-consented transaction |
| `GET` | `/api/v1/notifications` | Bearer | List user notifications |
| `PUT` | `/api/v1/notifications/{notification_id}/read` | Bearer | Mark notification read |
| `POST` | `/api/v1/notifications/mark-all-read` | Bearer | Mark all notifications read |
| `DELETE` | `/api/v1/notifications/{notification_id}` | Bearer | Delete notification |
| `GET` | `/api/v1/education/guides` | Public | Educational guides (`source_name`, `source_url`, `last_verified`, `assumptions`, `limitations`) & glossary |

---

## 4. Assistant, Innovation Lab & Admin (`15` Routes)

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/assistant/chat` | Optional Bearer | Grounded natural-language payment query assistant |
| `GET` | `/api/v1/innovation/proposals` | Optional Bearer | List Innovation Lab R&D proposals (`has_upvoted`, `vote_status` per authenticated user) |
| `POST` | `/api/v1/innovation/proposals` | Admin Bearer | Create a new Innovation Lab proposal |
| `POST` | `/api/v1/innovation/proposals/{proposal_id}/upvote` | Bearer | Idempotent savepoint-protected upvote (`innovation_proposal_votes`) |
| `DELETE` | `/api/v1/innovation/proposals/{proposal_id}/upvote` | Bearer | Remove current user's upvote atomically |
| `GET` | `/api/v1/admin/analytics` | Admin Bearer | Platform counts & offer health statistics |
| `GET` | `/api/v1/admin/offers` | Admin Bearer | List all offers regardless of verification status |
| `POST` | `/api/v1/admin/offers` | Admin Bearer | Create verified offer |
| `PUT` | `/api/v1/admin/offers/{offer_id}` | Admin Bearer | Edit offer |
| `DELETE` | `/api/v1/admin/offers/{offer_id}` | Admin Bearer | Deactivate offer |
| `POST` | `/api/v1/admin/offers/{offer_id}/verify` | Admin Bearer | Verify/flag offer & append `VerificationRecord` |
| `POST` | `/api/v1/admin/offers/expire-sweep` | Admin Bearer | Auto-mark past-due offers inactive |
| `POST` | `/api/v1/admin/banks` | Admin Bearer | Add issuing bank |
| `POST` | `/api/v1/admin/merchants` | Admin Bearer | Add verified merchant |
| `GET` | `/api/v1/admin/audit-logs` | Admin Bearer | View security & admin audit trail |

---

## 5. Multi-Model AI Router, 10 Agents, Provenance & Sync (`17` Routes — `ai_ecosystem.py`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/ecosystem-ai/providers/status` | Public | Truthful provider configuration & optional `?probe=true` live HTTP check (`mock`/`google`/`openai`/`ollama`) |
| `POST` | `/api/v1/ecosystem-ai/providers/{provider}/verify` | Public | Active live connectivity check for one provider without leaking credentials |
| `GET` | `/api/v1/ecosystem-ai/live-status` | Public | Real-time backend, DB (`SELECT 1` + latency), router, deterministic engine, agent count & last run status |
| `POST` | `/api/v1/ecosystem-ai/parse-query` | Public | Real-time Query -> Form parser (`amount`, `merchant_name`, `category_code`, PII mask preview, missing-field warnings) |
| `GET` | `/api/v1/ecosystem-ai/models` | Public | List model configs across `LOW`/`MEDIUM`/`HIGH` complexity tiers |
| `PUT` | `/api/v1/ecosystem-ai/models/{model_config_id}` | Admin Bearer | Toggle enabled state, priority, or complexity tier |
| `POST` | `/api/v1/ecosystem-ai/route-preview` | Public | Preview candidate fallback chain and PII redaction for sample prompt |
| `GET` | `/api/v1/ecosystem-ai/agents` | Public | Inspect all 10 specialized agents, tools, default complexity & strict amount requirements |
| `POST` | `/api/v1/ecosystem-ai/agents/{agent_name}/run` | Optional Bearer | Run specialized agent (`complexity_override`, `selected_model_id`, `allow_fallback`, `timeout_ms_override`; returns `400` if required purchase amount missing) |
| `GET` | `/api/v1/ecosystem-ai/invocations` | Public | Paginated, searchable, filterable/sortable invocation telemetry ledger |
| `GET` | `/api/v1/ecosystem-ai/provenance/cards` | Public | Card catalog with `source_tier`, `source_url`, `verified_at`, `fx_markup_pct` |
| `GET` | `/api/v1/ecosystem-ai/provenance/quality-audit` | Public | Catalog completeness score, missing provenance & pending reviews |
| `GET` | `/api/v1/ecosystem-ai/review-queue` | Admin Bearer | List human-in-the-loop financial data review items (contain users' raw research queries) |
| `POST` | `/api/v1/ecosystem-ai/review-queue` | Bearer | Stage unverified/conflicting card/offer claim for review |
| `PATCH` | `/api/v1/ecosystem-ai/review-queue/{item_id}` | Admin Bearer | Approve or reject queued data item |
| `GET` | `/api/v1/ecosystem-ai/sync/checkpoints` | Bearer | Retrieve Web/Android/iOS sync checkpoints |
| `POST` | `/api/v1/ecosystem-ai/sync/checkpoint` | Bearer | Record client device sync checkpoint |

---

## 6. Intelligence Suites 71–104 (`34` Routes)

### Payment, Financial & Shopping Intelligence (Features 71–91 — `17` Routes)
| Method | Path | Auth | Features |
|---|---|---|---|
| `POST` | `/api/v1/intelligence/payment/checkout-analyze` | Optional Bearer | 71, 74 Checkout & unconfirmed stacking analysis (`payment_intel.py`) |
| `POST` | `/api/v1/intelligence/payment/acceptance-predict` | Optional Bearer | 72 Merchant rail acceptance predictor |
| `POST` | `/api/v1/intelligence/payment/failure-recovery` | Optional Bearer | 73 Failure recovery & TAT advisor |
| `POST` | `/api/v1/intelligence/payment/currency-trap` | Public | 75 Forex markup, 18% GST & INR DCC trap detector |
| `POST` | `/api/v1/intelligence/financial/break-even` | Public | 76 Annual fee vs spend waiver break-even calculator |
| `GET` | `/api/v1/intelligence/financial/devaluation-and-changes` | Optional Bearer | 77, 84 Devaluation alerts & benefit change log |
| `GET` | `/api/v1/intelligence/financial/compatibility-matrix` | Public | 78 Payment stacking compatibility matrix |
| `POST` | `/api/v1/intelligence/financial/cost-timeline` | Public | 79 Immediate vs delayed cost timeline |
| `GET` | `/api/v1/intelligence/financial/opportunity-calendar` | Public | 80 Sale cycles & cap reset calendar |
| `POST` | `/api/v1/intelligence/financial/small-purchase` | Public | 81 Small-ticket fee vs reward erosion check |
| `GET` | `/api/v1/intelligence/financial/hidden-costs` | Public | 82 Gateway, platform & delivery fee benchmark |
| `POST` | `/api/v1/intelligence/financial/forecast` | Public | 83 Hypothetical annual category-spend savings forecast |
| `GET` | `/api/v1/intelligence/financial/efficiency-report` | Bearer | 85 Portfolio habit efficiency score |
| `POST` | `/api/v1/intelligence/shopping/checkout-simulate` | Optional Bearer | 86, 87, 90 Cart threshold, delivery & fee simulator |
| `POST` | `/api/v1/intelligence/shopping/receipt-reconcile` | Optional Bearer | 88 Receipt-to-offer shortfall audit |
| `POST` | `/api/v1/intelligence/shopping/refund-impact` | Public | 89 Partial/full refund clawback calculator |
| `GET` | `/api/v1/intelligence/shopping/loyalty-overlaps` | Optional Bearer | 91 Loyalty programme + card stacking matrix |

### Trust & Ecosystem Innovations (Features 92–104 — `17` Routes)
| Method | Path | Auth | Features |
|---|---|---|---|
| `GET` | `/api/v1/trust/offer-authenticity` | Public | 92, 98 Batch offer verification & freshness audit |
| `GET` | `/api/v1/trust/offer-authenticity/{offer_id}` | Public | 92 Single offer authenticity breakdown |
| `POST` | `/api/v1/trust/terms-translate` | Public | 93 Plain-English promotional T&C translator |
| `GET` | `/api/v1/trust/savings-proof` | Optional Bearer | 94 Deterministic savings proof breakdown |
| `POST` | `/api/v1/trust/dispute-prepare` | Public | 95 3-tier escalation path & RBI Ombudsman draft |
| `GET` | `/api/v1/trust/privacy-footprint` | Bearer | 96 User stored record counts & privacy verification |
| `GET` | `/api/v1/trust/bias-audit` | Public | 97 Ranking neutrality & bias audit log |
| `GET` / `PUT` | `/api/v1/ecosystem/passport` | Bearer | 99 Portable Universal Shopping Passport |
| `GET` | `/api/v1/ecosystem/marketplace` | Public | 101 Verified offers & loyalty marketplace |
| `GET` | `/api/v1/ecosystem/payment-graph` | Optional Bearer | 102 Banks, cards, merchants & wallet graph |
| `GET` / `POST` / `DELETE` | `/api/v1/ecosystem/api-grants`, `DELETE /api/v1/ecosystem/api-grants/{grant_id}` | Bearer | 100, 103 Scoped API grant management |
| `POST` | `/api/v1/ecosystem/merchant-intelligence/evaluate` | X-SmartCard-Key | 100 Privacy-preserving merchant checkout intelligence |
| `POST` | `/api/v1/ecosystem/personal-intelligence/calculate` | X-SmartCard-Key | 103 Personal savings calculation via scoped grant |
| `GET` | `/api/v1/ecosystem/global-translator` | Public | 104 Global rail educational comparison (SEPA, FPS, PIX, PayNow) |

---

## 7. Next-Gen Intelligence 105–134 (`39` Routes — `transaction_safety.py` & `price_platform.py`)

### Transaction Understanding & Payment Safety (105–116 — `17` Routes)
- `POST /api/v1/nextgen/transactions/decode` (`Public` — 105)
- `POST /api/v1/nextgen/transactions/invoice-parse` (`Optional Bearer` — 106)
- `GET /api/v1/nextgen/transactions/patterns` (`Bearer` — 107)
- `POST /api/v1/nextgen/safety/merchant-crosscheck` (`Public` — 108)
- `GET` / `POST` `/api/v1/nextgen/vault` & `DELETE /api/v1/nextgen/vault/{item_id}` (`Bearer` — 109)
- `POST /api/v1/nextgen/safety/qr-verify` (`Public` — 110)
- `POST /api/v1/nextgen/safety/payment-request-explain` (`Public` — 111)
- `GET` / `/api/v1/nextgen/safety/duplicate-charges` (`Bearer` — 112)
- `GET /api/v1/nextgen/safety/network-health` (`Public` — 113 curated feed)
- `POST /api/v1/nextgen/safety/status-reconcile` (`Public` — 114)
- `GET` / `POST` `/api/v1/nextgen/mandates` & `PATCH /api/v1/nextgen/mandates/{mandate_id}` (`Bearer` — 115)
- `GET /api/v1/nextgen/safety/scam-education` & `POST /api/v1/nextgen/safety/scam-education/quiz` (`Public` — 116)

### Price, Experience & Platform Studio (117–134 — `22` Routes)
- `POST /api/v1/nextgen/price/unit-compare` (`Public` — 117)
- `POST /api/v1/nextgen/price/promo-authenticity` (`Public` — 118)
- `POST /api/v1/nextgen/price/bundle-value` (`Public` — 119)
- `POST /api/v1/nextgen/price/tax-fee-breakdown` (`Public` — 120)
- `GET /api/v1/nextgen/price/product-match` (`Public` — 121, 122)
- `GET /api/v1/nextgen/experience/student-mode` (`Public` — 123)
- `GET` / `POST` `/api/v1/nextgen/experience/cash-digital-bridge` (`Bearer` — 124)
- `GET` / `POST` `/api/v1/nextgen/experience/household`, `POST /api/v1/nextgen/experience/household/members`, `POST /api/v1/nextgen/experience/household/purchases` (`Bearer` — 125)
- `GET /api/v1/nextgen/experience/localize` (`Public` — 126, 128) & `GET /api/v1/nextgen/experience/glossary` (`Public` — 127)
- `GET /api/v1/nextgen/experience/portability-export` (`Bearer` — 129 JSON/CSV bundle)
- `POST /api/v1/nextgen/platform/rule-simulate` (`Optional Bearer` — 130 Per-txn/monthly cap, GST & fee sensitivity simulator)
- `GET` (`Public`) / `POST` (`Bearer`) `/api/v1/nextgen/platform/offer-conflicts` & `PATCH` (`Admin Bearer`) `/api/v1/nextgen/platform/offer-conflicts/{conflict_id}` (131)
- `GET /api/v1/nextgen/platform/merchant-category` (`Public` — 132)
- `GET /api/v1/nextgen/platform/integration-health` (`Public` — 133 live internal status + disclosed curated external telemetry)
- `GET` / `PUT` `/api/v1/nextgen/platform/personalisation` (`Bearer` — 134)
