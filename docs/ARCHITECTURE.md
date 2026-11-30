# SmartCard AI — Technical Architecture

> **Version:** 1.0  
> **Last Updated:** November 2024  
> **Audience:** Engineers, architects, and technical contributors

---

## Table of Contents

1. [System Architecture Overview](#1-system-architecture-overview)
2. [Database Architecture](#2-database-architecture)
3. [Recommendation Engine Architecture](#3-recommendation-engine-architecture)
4. [Security Architecture](#4-security-architecture)
5. [AI Assistant Architecture](#5-ai-assistant-architecture)
6. [Data Infrastructure](#6-data-infrastructure)
7. [Scalability Considerations](#7-scalability-considerations)

---

## 1. System Architecture Overview

SmartCard AI is a three-tier web application with a clear separation of concerns:

```
┌────────────────────────────────────────────────────────────────────────┐
│  PRESENTATION TIER                                                     │
│                                                                        │
│  Next.js 14 (App Router)                                               │
│  ┌────────────┐  ┌─────────────┐  ┌──────────────┐  ┌─────────────┐  │
│  │  RSC Pages │  │  Streaming  │  │  Client Comps│  │  API Routes │  │
│  │  (SSR/ISR) │  │  Suspense   │  │  (React 18)  │  │  (Edge Fn.) │  │
│  └─────┬──────┘  └──────┬──────┘  └──────┬───────┘  └──────┬──────┘  │
└────────┼─────────────────┼────────────────┼─────────────────┼─────────┘
         │   HTTPS/REST+JWT│                │                 │
┌────────▼─────────────────▼────────────────▼─────────────────▼─────────┐
│  APPLICATION TIER                                                      │
│                                                                        │
│  FastAPI (Python 3.11, async)                                          │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │  Routing Layer (APIRouter)                                       │  │
│  │  /auth  /payment-methods  /recommendations  /offers  /assistant │  │
│  └──────────────────────────┬───────────────────────────────────────┘  │
│                              │                                         │
│  ┌──────────────┐  ┌────────▼────────┐  ┌──────────────────────────┐  │
│  │  Auth &      │  │  Recommendation │  │  AI Assistant            │  │
│  │  Session Svc │  │  Engine         │  │  (OpenAI/Google/Mock)    │  │
│  └──────────────┘  └─────────────────┘  └──────────────────────────┘  │
│                                                                        │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │  Middleware: Rate Limiting │ CORS │ Request Logging │ Auth Guard │  │
│  └──────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────┘
         │  asyncpg / aioredis
┌────────▼──────────────────────────────────────────────────────────────┐
│  DATA TIER                                                             │
│                                                                        │
│  ┌────────────────────────────┐    ┌────────────────────────────────┐  │
│  │  PostgreSQL 16             │    │  Redis 7                       │  │
│  │  Primary data store        │    │  Session cache                 │  │
│  │  - Users & auth            │    │  Rate limit counters           │  │
│  │  - Payment methods         │    │  Offer data cache (1h TTL)     │  │
│  │  - Offers & eligibility    │    │  Recommendation cache (5m TTL) │  │
│  │  - Recommendations log     │    │                                │  │
│  │  - Analytics events        │    └────────────────────────────────┘  │
│  └────────────────────────────┘                                        │
└───────────────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Technology |
|-----------|---------------|------------|
| Next.js App | UI rendering, routing, client state | Next.js 14, React 18, TypeScript |
| FastAPI Backend | Business logic, auth, API surface | FastAPI, Python 3.11, Pydantic v2 |
| Recommendation Engine | Deterministic payment recommendation | Custom Python service |
| AI Assistant | Natural language interface, intent parsing | OpenAI GPT-4o / Google Gemini / Mock |
| PostgreSQL | Persistent storage for all domain data | PostgreSQL 16, asyncpg |
| Redis | Cache, session store, rate limiting | Redis 7 |

### Key Design Decisions

**Why FastAPI over Django REST Framework?**  
FastAPI is async-first, which matters for high-concurrency AI API calls. Its automatic OpenAPI generation and Pydantic integration reduce boilerplate significantly.

**Why Next.js 14 App Router?**  
React Server Components let us render recommendation results on the server (no client JS for the critical path), reducing Time-to-Interactive. Streaming Suspense gives progressive loading without layout shift.

**Why asyncpg over psycopg2?**  
asyncpg is 3-5x faster than psycopg2 for concurrent queries, written in C, and supports PostgreSQL-specific features like `COPY` protocol natively.

**Why pluggable AI?**  
We serve Indian users whose data must comply with DPDP Act constraints. Having a mock provider allows full functionality without sending PII to external AI services. The deterministic engine remains the source of truth; AI is an interface layer only.

---

## 2. Database Architecture

### Entity Relationship Diagram

```
┌─────────────────────┐
│       users         │
├─────────────────────┤
│ id (UUID, PK)       │
│ email (unique)      │
│ hashed_password     │
│ full_name           │
│ phone_number        │
│ is_active           │
│ is_admin            │
│ created_at          │
│ updated_at          │
└──────────┬──────────┘
           │ 1:N
┌──────────▼──────────────────────────┐
│          payment_methods            │
├─────────────────────────────────────┤
│ id (UUID, PK)                       │
│ user_id (FK → users.id)             │
│ type (ENUM: credit/debit/upi/wallet)│
│ nickname                            │
│ bank_name                           │
│ network (Visa/MC/Rupay/Amex/UPI)    │
│ last_four_digits                    │
│ card_variant (e.g. "Infinia")       │
│ annual_fee_inr                      │
│ reward_rate_pct                     │
│ monthly_spend_inr                   │
│ statement_cycle_day                 │
│ is_active                           │
│ created_at                          │
│ updated_at                          │
└──────────┬──────────────────────────┘
           │ N:M (via recommendation_payment_methods)
┌──────────▼──────────────────────────┐
│          recommendations            │
├─────────────────────────────────────┤
│ id (UUID, PK)                       │
│ user_id (FK → users.id)             │
│ merchant_name                       │
│ merchant_category (MCC)             │
│ transaction_amount_inr              │
│ recommended_method_id (FK)          │
│ net_benefit_inr                     │
│ confidence_score (0.0 - 1.0)        │
│ explanation_json                    │
│ applied_offer_ids (UUID[])          │
│ created_at                          │
└──────────┬──────────────────────────┘
           │
┌──────────▼──────────────────────────┐
│             offers                  │
├─────────────────────────────────────┤
│ id (UUID, PK)                       │
│ title                               │
│ description                         │
│ merchant_name                       │
│ merchant_category                   │
│ bank_name                           │
│ card_networks (TEXT[])              │
│ card_variants (TEXT[])              │
│ discount_type (ENUM)                │
│ discount_value                      │
│ max_discount_inr                    │
│ min_transaction_inr                 │
│ max_transaction_inr                 │
│ valid_from                          │
│ valid_until                         │
│ terms_conditions                    │
│ source_url                          │
│ verified_at                         │
│ verified_by_admin_id (FK → users.id)│
│ confidence_score                    │
│ is_active                           │
│ created_at                          │
│ updated_at                          │
└─────────────────────────────────────┘

┌─────────────────────────────────────┐
│          analytics_events           │
├─────────────────────────────────────┤
│ id (UUID, PK)                       │
│ user_id (FK → users.id)             │
│ event_type                          │
│ event_data (JSONB)                  │
│ session_id                          │
│ created_at                          │
└─────────────────────────────────────┘

┌─────────────────────────────────────┐
│         refresh_tokens              │
├─────────────────────────────────────┤
│ id (UUID, PK)                       │
│ user_id (FK → users.id)             │
│ token_hash                          │
│ expires_at                          │
│ revoked_at                          │
│ device_fingerprint                  │
│ created_at                          │
└─────────────────────────────────────┘
```

### Table Relationships

| Relationship | Type | Notes |
|---|---|---|
| users → payment_methods | 1:N | Cascade delete on user deletion |
| users → recommendations | 1:N | Retained for analytics after deletion (anonymized) |
| recommendations → offers | N:M | Via `applied_offer_ids` UUID array (denormalized for query speed) |
| offers → users (admin) | N:1 | `verified_by_admin_id` nullable; NULL = unverified |
| users → refresh_tokens | 1:N | Multiple devices; cascade delete on user deletion |
| users → analytics_events | 1:N | Partitioned by month; older data archived |

### Indexing Strategy

```sql
-- Auth lookups (hot path)
CREATE UNIQUE INDEX idx_users_email ON users(email);
CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens(user_id);

-- Payment method lookups
CREATE INDEX idx_payment_methods_user_id ON payment_methods(user_id);
CREATE INDEX idx_payment_methods_active ON payment_methods(user_id, is_active)
  WHERE is_active = true;

-- Offer matching (critical path for recommendation engine)
CREATE INDEX idx_offers_merchant ON offers(merchant_name, merchant_category);
CREATE INDEX idx_offers_bank_network ON offers(bank_name, card_networks);
CREATE INDEX idx_offers_valid ON offers(valid_until, is_active)
  WHERE is_active = true;
CREATE INDEX idx_offers_active_valid ON offers(merchant_category, is_active, valid_until)
  WHERE is_active = true AND valid_until > NOW();

-- Analytics
CREATE INDEX idx_analytics_user_created ON analytics_events(user_id, created_at);
CREATE INDEX idx_analytics_event_type ON analytics_events(event_type, created_at);

-- Recommendation history
CREATE INDEX idx_recommendations_user_created
  ON recommendations(user_id, created_at DESC);
```

### Data Retention Policy

| Table | Retention | Action on Expiry |
|---|---|---|
| `users` | Indefinite (until deletion requested) | GDPR/DPDP erasure within 72h of request |
| `payment_methods` | Retained while user is active | Deleted with user (cascade) |
| `recommendations` | 2 years | Anonymized (user_id → NULL) after 2 years |
| `analytics_events` | 1 year | Table partitioned monthly; old partitions dropped |
| `offers` | 90 days after expiry | Soft-deleted, purged quarterly |
| `refresh_tokens` | Until expiry or revocation | Purged nightly via scheduled job |

---

## 3. Recommendation Engine Architecture

The recommendation engine is **fully deterministic** — it never uses AI to infer benefit amounts. AI is only used for natural language I/O. This guarantees auditability and prevents hallucinated savings claims.

### Input Processing Pipeline

```
User Request
     │
     ▼
┌─────────────────────────────┐
│  1. INPUT NORMALIZATION     │
│  - Parse merchant name      │
│  - Classify MCC category    │
│  - Validate amount > 0      │
│  - Resolve payment methods  │
└─────────────┬───────────────┘
              │
              ▼
┌─────────────────────────────┐
│  2. ELIGIBILITY FILTER      │
│  For each payment method:   │
│  - Is card active?          │
│  - Meets min spend?         │
│  - Not blocked merchant?    │
│  - Not over daily limit?    │
└─────────────┬───────────────┘
              │  (eligible methods only)
              ▼
┌─────────────────────────────┐
│  3. OFFER MATCHING          │
│  For each eligible method:  │
│  - Query active offers      │
│  - Filter by merchant/MCC   │
│  - Filter by card network   │
│  - Filter by card variant   │
│  - Filter by date range     │
│  - Filter by min txn amount │
└─────────────┬───────────────┘
              │
              ▼
┌─────────────────────────────┐
│  4. NET BENEFIT CALCULATION │
│  For each method+offer combo│
│  (see formula below)        │
└─────────────┬───────────────┘
              │
              ▼
┌─────────────────────────────┐
│  5. CONFIDENCE SCORING      │
│  - Offer data freshness     │
│  - Verification status      │
│  - Historical match rate    │
└─────────────┬───────────────┘
              │
              ▼
┌─────────────────────────────┐
│  6. RANKING & OUTPUT        │
│  - Sort by net_benefit DESC │
│  - Format explanation       │
│  - Return top 5 options     │
└─────────────────────────────┘
```

### Offer Eligibility Matching Algorithm

For a payment method M to be eligible for offer O on transaction T:

```python
def is_eligible(method: PaymentMethod, offer: Offer, txn: Transaction) -> bool:
    checks = [
        # Temporal validity
        offer.valid_from <= txn.timestamp <= offer.valid_until,
        offer.is_active,

        # Amount constraints
        txn.amount >= offer.min_transaction_inr,
        (offer.max_transaction_inr is None or
         txn.amount <= offer.max_transaction_inr),

        # Merchant matching (case-insensitive, MCC fallback)
        matches_merchant(txn.merchant, offer),

        # Card eligibility
        method.bank_name in offer.banks if offer.banks else True,
        method.network in offer.card_networks if offer.card_networks else True,
        method.card_variant in offer.card_variants if offer.card_variants else True,

        # Monthly spend eligibility (for milestone offers)
        method.monthly_spend_inr >= offer.min_monthly_spend
        if offer.min_monthly_spend else True,
    ]
    return all(checks)
```

### Net Benefit Calculation Formula

Net benefit is computed in three phases:

**Phase 1: Base Reward**
```
base_reward = amount × (reward_rate_pct / 100)

Where reward_rate_pct is the card's standard earn rate for the MCC.
```

**Phase 2: Offer Benefit**
```
if offer.discount_type == "FLAT":
    offer_benefit = min(offer.discount_value, offer.max_discount_inr or ∞)

elif offer.discount_type == "PERCENTAGE":
    gross_discount = amount × (offer.discount_value / 100)
    offer_benefit = min(gross_discount, offer.max_discount_inr or ∞)

elif offer.discount_type == "CASHBACK":
    offer_benefit = min(offer.discount_value, offer.max_discount_inr or ∞)

elif offer.discount_type == "POINTS_MULTIPLIER":
    # Points are converted at card's redemption rate
    multiplied_points = base_points × offer.multiplier
    offer_benefit = multiplied_points × card.point_value_inr
```

**Phase 3: Annual Fee Amortization**
```
# Prorate annual fee across expected annual transactions
annual_fee_per_txn = annual_fee_inr / max(annual_txn_count, 1)

net_benefit = base_reward + offer_benefit - annual_fee_per_txn
```

**Example:**

> Transaction: ₹5,000 at Swiggy
> Card: HDFC Swiggy Credit Card (annual fee ₹500, 10% cashback on Swiggy, max ₹300/month)
> Base reward: ₹5,000 × 1% = ₹50 (base earn rate)
> Offer: 10% cashback = ₹500, capped at ₹300 → offer_benefit = ₹300
> Annual fee amortized: ₹500 / 50 txns = ₹10/txn
> **Net benefit = ₹50 + ₹300 - ₹10 = ₹340**

### Confidence Scoring Algorithm

Confidence is a composite score from 0.0 (pure guess) to 1.0 (verified, fresh):

```python
def compute_confidence(offer: Offer) -> float:
    score = 1.0

    # Penalize for unverified offers
    if not offer.verified_at:
        score *= 0.60
    elif (now - offer.verified_at).days > 7:
        score *= 0.80  # Stale verification
    elif (now - offer.verified_at).days > 3:
        score *= 0.90

    # Penalize for missing source URL
    if not offer.source_url:
        score *= 0.85

    # Penalize for near-expiry
    days_until_expiry = (offer.valid_until - now).days
    if days_until_expiry <= 1:
        score *= 0.70  # Might have already expired in some TZs
    elif days_until_expiry <= 3:
        score *= 0.90

    return round(score, 2)
```

Display mapping:
| Score | Label | Colour |
|---|---|---|
| 0.90 – 1.00 | High confidence | Green |
| 0.70 – 0.89 | Moderate confidence | Amber |
| 0.50 – 0.69 | Low confidence — verify | Orange |
| < 0.50 | Unverified — use at own risk | Red |

### EMI Comparison Methodology

For large transactions (> ₹10,000 by default), the engine also computes EMI costs using the **reducing balance method**:

```
Monthly Rate  r = Annual Rate / 12 / 100
EMI = P × r × (1 + r)^n / ((1 + r)^n - 1)
Total Cost = EMI × n
Interest Paid = Total Cost - P
Effective Cost = Interest Paid - (Points Earned on P)
```

Where P = principal, n = tenure in months.

The engine compares "pay now with best card" vs each EMI option and surfaces the cheaper path explicitly.

---

## 4. Security Architecture

### Authentication Flow

```
Client                    Backend                      Redis
  │                          │                            │
  │── POST /auth/login ──────►│                            │
  │   {email, password}       │                            │
  │                          │── verify bcrypt hash       │
  │                          │── generate access_token    │
  │                          │   (JWT, 15m TTL)           │
  │                          │── generate refresh_token   │
  │                          │   (opaque, 30d TTL)        │
  │                          │── hash refresh_token ──────►│ SET token_hash:uid
  │◄── 200 OK ───────────────│                            │   EX 2592000
  │   {access_token,          │                            │
  │    refresh_token}         │                            │
  │                          │                            │
  │── GET /api/* ────────────►│                            │
  │   Authorization:          │── decode JWT               │
  │   Bearer {access_token}   │── validate exp, iat, sub   │
  │                          │── load user from DB         │
  │◄── 200 OK ───────────────│                            │
  │                          │                            │
  │── POST /auth/refresh ────►│                            │
  │   {refresh_token}         │── hash token ─────────────►│ GET token_hash:uid
  │                          │◄──────────────────────────│ → stored_hash
  │                          │── constant-time compare     │
  │                          │── rotate: new access_token  │
  │                          │── rotate: new refresh_token │
  │                          │── revoke old refresh_token ►│ DEL old_hash
  │◄── 200 OK ───────────────│                            │
```

### Data Encryption Strategy

| Data type | At Rest | In Transit |
|---|---|---|
| Passwords | bcrypt (cost 12) | TLS 1.3 |
| Refresh tokens | SHA-256 hash (never stored raw) | TLS 1.3 |
| JWT payloads | Base64 (not encrypted — no PII in payload) | TLS 1.3 |
| Payment method metadata | AES-256-GCM (last 4 digits) | TLS 1.3 |
| Offer data | Plaintext (not sensitive) | TLS 1.3 |
| Analytics events | Plaintext JSONB | TLS 1.3 |

**We deliberately store no data that requires PCI-DSS scope:**
- No full card numbers
- No CVVs
- No expiry dates used for transaction processing
- No banking PINs or passwords

### PII Handling

PII collected and its necessity:
| PII field | Collected | Necessity | Retention |
|---|---|---|---|
| Email | Yes | Authentication | Until account deletion |
| Full name | Yes | UI display, support | Until account deletion |
| Phone number | Optional | 2FA (future) | Until account deletion |
| Last 4 digits | Yes | Card identification in UI | Until card deletion |
| Bank name | Yes | Offer matching | Until card deletion |
| Monthly spend range | Yes | Eligibility calculation | Until card deletion |

PII **never** collected:
- Full card number
- CVV / CVC
- Card expiry date (for processing)
- Banking password / MPIN
- Aadhaar number
- PAN number

### RBAC Model

```
Roles:
  user       — Can manage own payment methods, get recommendations
  admin      — Can manage offers, verify offer data, view analytics
  superadmin — Can manage users, roles, system configuration

Permissions Matrix:
  Resource          user    admin   superadmin
  ──────────────────────────────────────────
  Own profile       R/W     R/W     R/W
  Own payment methods R/W   R       R
  Own recommendations R     R       R
  All offers        R       R/W     R/W
  Offer verification —       W       W
  User management   —       —       R/W
  Analytics         Own     All     All
  System config     —       —       R/W
```

### Rate Limiting Strategy

Implemented via Redis sliding window counters:

| Endpoint | Limit | Window | Scope |
|---|---|---|---|
| `POST /auth/login` | 10 requests | 10 minutes | Per IP |
| `POST /auth/register` | 5 requests | 1 hour | Per IP |
| `POST /auth/refresh` | 30 requests | 1 hour | Per user |
| `POST /recommendations` | 60 requests | 1 minute | Per user |
| `GET /offers` | 120 requests | 1 minute | Per user |
| All other endpoints | 200 requests | 1 minute | Per user |

Exceeded limits return `HTTP 429 Too Many Requests` with `Retry-After` header.

### Audit Logging

All write operations are logged to `analytics_events` with:
- `user_id` — who performed the action
- `event_type` — e.g., `payment_method.created`, `offer.verified`
- `event_data` — JSON delta (before/after for updates)
- `ip_address` — from `X-Forwarded-For` (proxied) or `REMOTE_ADDR`
- `user_agent` — browser/client identification
- `created_at` — timestamp

Admin actions additionally log to a separate `admin_audit_log` table with stricter retention (7 years, non-deletable).

---

## 5. AI Assistant Architecture

The AI assistant is an **interface layer** — it translates natural language into structured API calls and formats responses in natural language. It **never invents or infers financial figures**.

### Intent Extraction

```
User: "What should I use at Amazon for ₹8,000?"

                    ┌─────────────────────────┐
                    │   Intent Classifier      │
                    │   (LLM or regex rules)   │
                    └────────────┬────────────┘
                                 │
                    ┌────────────▼────────────┐
                    │  Structured Query        │
                    │  {                       │
                    │    intent: "recommend",  │
                    │    merchant: "Amazon",   │
                    │    amount: 8000,         │
                    │    currency: "INR"       │
                    │  }                       │
                    └────────────┬────────────┘
                                 │
                    ┌────────────▼────────────┐
                    │  Recommendation Engine   │
                    │  (Deterministic)         │
                    └────────────┬────────────┘
                                 │
                    ┌────────────▼────────────┐
                    │  Response Formatter      │
                    │  (LLM templates         │
                    │   grounded in data)      │
                    └─────────────────────────┘
```

### Context Management

The assistant maintains a session context window (last 10 turns) for:
- Multi-turn conversations ("and what about Flipkart?")
- Carryover of amount and merchant from prior messages
- User preference learning ("I prefer UPI when possible")

Context is stored in Redis with 30-minute TTL. Each turn prepends:
```json
{
  "user_payment_methods": ["HDFC Infinia", "Axis Atlas", "GPay UPI"],
  "last_merchant": "Amazon",
  "last_amount": 8000,
  "conversation_turns": [...]
}
```

### Fallback Strategy

```
Request
  │
  ├── AI Provider available?
  │   Yes → Extract intent via LLM
  │   No  → Regex intent parser (covers top 20 intents)
  │
  ├── Intent recognized?
  │   Yes → Run deterministic engine
  │   No  → "Could you phrase that as a payment question?"
  │
  └── Engine returns results?
      Yes → Format as natural language (via LLM template)
      No  → "I couldn't find a matching offer for that combination."
```

### Response Grounding Rules

The LLM is **instructed** (and system-prompted) to:
1. **Never** state a benefit amount not present in the engine's output JSON
2. **Always** include the confidence level in the response
3. **Always** cite the offer source or state "unverified"
4. **Never** recommend a payment method the user hasn't added
5. **Always** mention the data freshness date for offers

Violations of these rules are detected post-hoc via output validation. If the LLM output contains a number not in the engine output, the response is replaced with the template fallback.

---

## 6. Data Infrastructure

### Offer Data Model

Offers flow through a three-stage lifecycle:

```
External Source             Internal Pipeline
(Bank website, apps)
        │
        │  Scraping / Manual Entry
        ▼
┌───────────────────┐
│   DRAFT           │  Created by admin or ingestion bot
│   is_active=false │  Confidence: 0.5–0.6
└────────┬──────────┘
         │  Admin reviews
         ▼
┌───────────────────┐
│   PENDING_VERIFY  │  Offer terms extracted and normalized
│   is_active=false │  Confidence: 0.6–0.7
└────────┬──────────┘
         │  Admin verifies against source
         ▼
┌───────────────────┐
│   ACTIVE          │  Live and shown to users
│   is_active=true  │  Confidence: 0.8–1.0
└────────┬──────────┘
         │  valid_until reached
         ▼
┌───────────────────┐
│   EXPIRED         │  Soft-deleted; retained for audit
│   is_active=false │  Purged quarterly
└───────────────────┘
```

### Verification Workflow

1. Admin receives notification of new unverified offer
2. Admin opens the offer in the admin panel
3. Admin clicks "Verify from source" to open the bank's offer page
4. Admin confirms: title, discount type, value, min transaction, expiry date
5. `verified_at` is set, `verified_by_admin_id` is set, offer goes ACTIVE
6. Confidence score recomputed at `max(0.90, existing_score)`

### Stale Data Detection

A nightly background job checks:
- Offers where `verified_at` < 7 days ago → email admin to re-verify
- Offers expiring in < 24 hours → lower confidence score, flag for removal
- Offers with `valid_until` < now → automatically set `is_active = false`

Confidence decay function:
```
days_since_verified = (now - verified_at).days
confidence = max(0.5, base_confidence - (days_since_verified * 0.02))
```

### Admin Review Process

Admins access the review queue at `/admin/offers?status=pending_verify`.

Review SLA targets:
| Priority | Trigger | Target SLA |
|---|---|---|
| High | Major bank offer (HDFC, SBI, ICICI) | 4 hours |
| Medium | Smaller bank or fintech offer | 24 hours |
| Low | Wallet cashback or minor offers | 72 hours |

---

## 7. Scalability Considerations

### Horizontal Scaling Plan

The backend is **stateless** (session state in Redis) and can be horizontally scaled immediately:

```
                    ┌──────────────────┐
                    │   Load Balancer  │
                    │ (nginx / ALB)    │
                    └────────┬─────────┘
            ┌───────────────┼───────────────┐
            │               │               │
     ┌──────▼──────┐ ┌──────▼──────┐ ┌─────▼───────┐
     │  Backend 1  │ │  Backend 2  │ │  Backend 3  │
     │  (FastAPI)  │ │  (FastAPI)  │ │  (FastAPI)  │
     └──────┬──────┘ └──────┬──────┘ └──────┬──────┘
            └───────────────┼───────────────┘
                            │
              ┌─────────────┴─────────────┐
              │                           │
       ┌──────▼──────┐           ┌────────▼────┐
       │  PostgreSQL │           │   Redis      │
       │  Primary    │           │   Cluster    │
       └──────┬──────┘           └─────────────┘
              │
       ┌──────▼──────┐
       │  PostgreSQL │  (async streaming replication)
       │  Replica    │
       └─────────────┘
```

### Database Read Replicas

Read-heavy endpoints (GET /offers, GET /recommendations history) can be directed to a PostgreSQL read replica with zero application code changes — SQLAlchemy's async session factory supports multiple connection URLs with `execution_options={"postgresql_readonly": True}`.

Target split: 80% reads → replica, 20% writes + reads → primary.

### CDN Strategy

| Content type | CDN TTL | Invalidation trigger |
|---|---|---|
| Static assets (JS, CSS, images) | 1 year (content-hash filenames) | New deployment |
| Next.js ISR pages | 60 seconds | On-demand revalidation via tag |
| Offer thumbnail images | 24 hours | On offer update |
| API responses | 0 (dynamic auth) | N/A |

### International Expansion Plan

SmartCard AI is designed for India-first, but the data model supports international expansion:

| Field | Current | Expansion path |
|---|---|---|
| Currency | INR (₹) hardcoded | Add `currency_code` column to transactions |
| Card networks | Visa, Mastercard, RuPay, Amex | Extend ENUM; add JCB, Discover |
| Merchant categories | Indian MCCs | ISO 18245 standard MCCs already used |
| Data residency | Single-region (Mumbai / ap-south-1) | Add region column; deploy multi-region |
| Language | English | i18n strings via next-intl; Hindi planned |
| Regulatory | DPDP Act (India) | Add per-region data processing config |

The recommendation engine algorithm is **currency-agnostic** — all amounts are stored and computed in the smallest denomination unit (paise for INR, pence for GBP, etc.), so no algorithmic changes are needed for multi-currency support.

---

## 8. Multi-Tool Ecosystem Expansion (`v2.0`)

SmartCard AI v2.0 integrates:
- **Multi-Model AI Router + 10 Tool-Grounded Agents** (`docs/AI_AGENTS.md`) with strict PII redaction (`redact_pii`) and numeric invariant validation (`verify_numeric_grounding`).
- **Google Colab & Data Science Research Lab** (`docs/COLAB_LAB.md`) housing 11 reproducible `.ipynb` notebooks isolated from live production traffic.
- **Google Cloud Scale-to-Zero IaC** (`infra/terraform/`, `infra/cloudbuild.yaml`, `.github/workflows/ci-cd.yml`) targeting Cloud Run v2, Secret Manager, Artifact Registry, GCS, BigQuery (anonymized), Pub/Sub, Cloud Scheduler, and opt-in Cloud SQL.
- **Flutter Multi-Platform Companion** (`mobile/`, `docs/MOBILE_FLUTTER.md`) matching web design tokens and supporting cross-device `sync_checkpoints`.
