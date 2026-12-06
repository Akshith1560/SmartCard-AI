# SmartCard AI — Academic Project Report (`ACADEMIC_PROJECT_REPORT.md`)

> **Course / Milestone:** First Mid Examination (**January 5, 2027**) · Private V1.0 Release (**January 2, 2027**)  
> **Repository:** [`Akshith1560/SmartCard-AI`](https://github.com/Akshith1560/SmartCard-AI) (`sync/knowledge-reconciliation-spatial-3d`)  
> **Authoritative Specs:** [ARCHITECTURE.md](ARCHITECTURE.md) · [DATABASE.md](DATABASE.md) · [FINANCIAL_RULES_AND_ENGINE.md](FINANCIAL_RULES_AND_ENGINE.md) · [SECURITY.md](SECURITY.md) · [TESTING_AND_QUALITY.md](TESTING_AND_QUALITY.md)  
> **Last Updated:** 2026-12-05

---

## 1. Abstract

**SmartCard AI** is a transparent, privacy-first payment optimization platform tailored to the Indian retail payment ecosystem. Before a consumer completes a transaction, the system evaluates all eligible payment instruments—Credit Cards, Debit Cards, UPI, RuPay-on-UPI, Net Banking, Digital Wallets, Gift Cards, Coupons, and EMI plans—and computes **deterministic net rupee savings** using Python `Decimal` (`ROUND_HALF_UP`) arithmetic. Unlike affiliate-driven or credit-card-only aggregators, SmartCard AI supports UPI-only, debit-only, student, no-card, and under-18 (`is_minor=True`) pathways, enforces zero storage of sensitive card credentials (CVV/PIN/OTP/full PAN), and separates deterministic financial calculation from generative AI explanation via a 9-category PII-redacting, numerically grounded AI router.

---

## 2. Problem Statement & Objectives

### 2.1 Problem Statement
Indian consumers face fragmented payment incentives across dozens of bank offers, merchant coupons, reward-point conversion rates, monthly/milestone caps, fuel surcharge waivers, 18% GST on fees/interest, and reducing-balance EMI charges. Existing comparison tools either:
1. Rely on floating-point approximations or opaque heuristics that double-count base rewards and instant discounts;
2. Exclude non-credit-card users (UPI/debit/students); or
3. Require sensitive card numbers or allow commercial sponsorships to bias rankings.

### 2.2 Core Objectives
1. **Deterministic Financial Accuracy:** Compute net payable amounts, caps, GST (`0.18`), fuel surcharge (`0.01`), point realisability (`0.85`), and reducing-balance EMI cost strictly in `Decimal` (`ROUND_HALF_UP`).
2. **Privacy & DPDP Alignment:** Store only masked `last4` digits (`^\d{4}$`), enforce `bcrypt` (`rounds=12`) + HS256 JWT, block minors from credit-card pathways, and mask 9 PII classes before external LLM routing.
3. **Truthful Provenance & AI Grounding:** Classify offer sources into 5 provenance tiers via strict `https` hostname allowlisting (`data_pipeline.py`) and verify all LLM-narrated numbers against engine outputs (`verify_numeric_grounding()`).
4. **Adaptive Apple-HIG Web Experience:** Deliver a responsive Next.js `14.2.35` interface (`30` routes) with Liquid Glass controls (`LiquidSurface`), WebGL2 Spatial 3D card rendering (`SpatialCardCanvas`) with automatic 2.5D CSS fallback (`WalletArtwork`), and WCAG/reduced-motion support.

---

## 3. System Architecture

SmartCard AI uses a **modular monolith backend** paired with a **standalone App Router frontend** and a **relational PostgreSQL 18 / SQLite schema** (`46` ORM tables, `6` Alembic migrations through head `b9c4e1a27d03`):

- **Presentation Layer (`frontend/`):** Next.js `14.2.35`, React 18, TypeScript 5 (`strict`), Tailwind CSS `3.4.1`, Framer Motion `11`, Zustand, Recharts, Liquid Glass SVG/CSS optics, and WebGL2 Spatial 3D (`SpatialCardCanvas.tsx`).
- **Application & API Layer (`backend/`):** FastAPI `2.0.0` (async Python `3.11+`/`3.13`), Pydantic v2, `19` API v1 endpoint modules (`142` OpenAPI operations), `SecurityAndRateLimitMiddleware` (Redis-backed with `asyncio.Lock` fallback), and `validate_production_safety()`.
- **Deterministic Decision Core (`backend/app/services/recommendation/engine.py` & `intelligence/`):** Pure `Decimal` net-value and EMI engine, canonical `CardProduct.name` exclusion matcher, and anti-double-counting pipeline.
- **Grounded AI Router (`backend/app/services/ai/router.py`):** 10 tool-grounded agents (`/ai-agents`) supporting `google` (`google-genai`), `openai`, `ollama`, and deterministic `mock` (`smartcard-grounded-v1`) fallback.
- **Persistence & Hosting:** Railway `production` (`postgres-ssl:18`, FastAPI `backend`, Next.js `frontend`), Docker Compose (`postgres:16` + `redis:7`) for local parity, and staged GCP Terraform blueprint (`infra/terraform/`, `asia-south1`).

---

## 4. Database Entity-Relationship Diagram

```mermaid
erDiagram
    users ||--o{ payment_methods : owns
    users ||--o{ calculation_runs : executes
    users ||--o{ consent_records : grants
    card_products ||--o{ payment_methods : instantiates
    card_products ||--o{ benefit_rules : defines
    card_products ||--o{ offer_rules : qualifies
    card_products ||--o{ fee_rules : incurs
    card_products ||--o{ eligibility_rules : requires
    source_records ||--o{ benefit_rules : verifies
    source_records ||--o{ offer_rules : verifies

    users {
        uuid id PK
        string email
        string hashed_password
        boolean is_minor
        boolean is_active
    }
    payment_methods {
        uuid id PK
        uuid user_id FK
        uuid card_product_id FK
        string method_type
        string last4
    }
    card_products {
        uuid id PK
        string name
        string issuer
        string network
        decimal annual_fee
    }
    benefit_rules {
        uuid id PK
        uuid card_product_id FK
        uuid source_record_id FK
        string category
        decimal reward_rate
        decimal monthly_cap
    }
    offer_rules {
        uuid id PK
        uuid card_product_id FK
        uuid source_record_id FK
        string merchant
        decimal discount_rate
        datetime effective_from
        datetime effective_to
    }
    fee_rules {
        uuid id PK
        uuid card_product_id FK
        string fee_type
        decimal rate
        decimal gst_rate
    }
    eligibility_rules {
        uuid id PK
        uuid card_product_id FK
        int min_age
        decimal min_income_inr
    }
    source_records {
        uuid id PK
        string source_url
        string tier
        datetime verified_at
    }
    calculation_runs {
        uuid id PK
        uuid user_id FK
        decimal amount_inr
        decimal best_net_benefit
        string recommended_method
    }
    consent_records {
        uuid id PK
        uuid user_id FK
        string purpose
        boolean granted
        datetime updated_at
    }
```

---

## 5. Deterministic Decision Pipeline (Data Flow Diagram)

```mermaid
flowchart LR
    A["User Purchase Input (INR, Merchant, Category, EMI)"] --> B["Auth & Minor Gate (is_minor blocks CREDIT_CARD)"]
    B --> C["Wallet & Canonical CardProduct Lookup"]
    C --> D["Eligibility & Effective-Date Filter"]
    D --> E["Anti-Double-Counting: Base = amount - instant_discount"]
    E --> F["Cap, Fuel Surcharge (0.01), GST (0.18), Point Realisability (0.85)"]
    F --> G["Reducing-Balance EMI vs Full Payment Net Value"]
    G --> H["Ranked Deterministic Output (Decimal ROUND_HALF_UP)"]
    H --> I["9-Class PII Mask -> AI Router -> verify_numeric_grounding()"]
    I --> J["UI Presentation (Liquid Glass / Tabular Nums / Provenance Badge)"]
```

---

## 6. Module Descriptions & Financial Algorithms

### 6.1 Core Financial Algorithms (`engine.py`)
1. **Net Value Formula:**
   $$\text{Net Benefit} = \text{Instant Discount} + \text{Capped Base Reward Value} - \text{Processing/Convenience Fee} - \text{GST}_{18\%} - \text{Unwaived Fuel Surcharge}_{1\%}$$
   - **Anti-Double-Counting:** Base rewards are computed strictly on `amount - instant_discount`.
   - **Point Realisability:** Reward points are converted to INR using issuer point value scaled by `DEFAULT_POINT_REALISABILITY = Decimal("0.85")` unless explicitly overridden.
   - **Canonical Exclusion Matching:** Exclusions such as `Excludes SBI Cashback Card` match against canonical `CardProduct.name` rather than mutable user nicknames.
2. **Reducing-Balance EMI Formula:**
   $$E = P \cdot \frac{r(1+r)^n}{(1+r)^n - 1}, \quad \text{Total Interest} = (E \cdot n) - P$$
   where $P$ is principal, $r = \frac{\text{annual\_rate}}{12 \times 100}$, and $n$ is tenure in months; total interest + processing fee + `18%` GST are compared against full-payment net benefit.
3. **Rounding:** All currency outputs are quantized to `0.01` INR using `Decimal.quantize(..., rounding=ROUND_HALF_UP)`.

### 6.2 Key Modules
- **Card & Payment Intelligence (`backend/app/services/recommendation/`):** Deterministic ranking, EMI comparison, and exclusion enforcement.
- **Provenance & Data Pipeline (`backend/app/services/intelligence/data_pipeline.py`):** 5-tier source classification enforcing `https` and parsed `urlparse().hostname` allowlists.
- **Security & Privacy (`backend/app/middleware/security_headers.py`, `trust.py`):** Zero CVV/PAN storage, DPDP consent/export/erasure, Redis-backed rate limiting with `asyncio.Lock` fallback.
- **Multi-Model AI Router (`backend/app/services/ai/router.py`):** 9-category PII redaction, numeric grounding check, and truthful `MISSING_API_KEY` / `mock` fallback disclosure.

---

## 7. Testing Methodology

- **Backend Unit & Integration (`pytest`):** Deterministic golden-value tests (`test_recommendation_engine.py`), security/auth/PII tests (`test_api_integration_and_security.py`), intelligence lab tests (`test_features_71_104.py`, `test_features_105_134.py`), provenance/AI tests (`test_ai_ecosystem_and_provenance.py`), and hardening tests (`test_phase2_hardening.py`).
- **CI PostgreSQL 18 Gate (`.github/workflows/ci-cd.yml`):** `backend-postgres-test` runs `alembic upgrade head` and `pytest tests/ -v` against `postgres:18`.
- **Frontend Verification:** `tsc --noEmit`, `next lint`, `next build` (`31` static pages), plus multi-viewport (`320px–1440px`) browser audits.
- **Offline Research Audit (`research/scripts/verify_notebooks.py`):** Verifies `11` Jupyter notebooks and `0` PII in benchmark CSV datasets.

---

## 8. Reproducible Local Demo Script (Offline Deterministic Fallback)

```bash
# 1. Start Backend (SQLite + deterministic AI mock fallback; zero external API keys required)
cd backend
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000

# 2. Verify Health & Deterministic Recommendation Engine
curl -s http://127.0.0.1:8000/health
.venv/bin/pytest tests/ -v

# 3. Start Frontend (Standalone Production Build)
cd ../frontend
PORT=3099 HOSTNAME=127.0.0.1 node .next/standalone/server.js
# Open http://127.0.0.1:3099 (use local dev demo mode or offline deterministic fixtures)
```

---

## 9. Viva / Examination Q&A Preparation

1. **Why use Python `Decimal` instead of `float`?**  
   IEEE-754 binary `float` introduces representation drift (e.g., `0.1 + 0.2 != 0.3`), which corrupts GST (`18%`), caps, and EMI totals. `Decimal` with `ROUND_HALF_UP` guarantees exact paise-level reproducibility.
2. **How do you prevent an LLM from hallucinating financial savings?**  
   LLMs never compute rupee totals. `engine.py` computes all numbers first, `inspect_and_redact_pii()` masks 9 PII classes before external calls, and `verify_numeric_grounding()` rejects ungrounded numeric claims.
3. **How are UPI-only, debit-only, and minor users supported?**  
   The wallet models UPI, debit, net banking, wallets, and gift cards as first-class payment methods, and `is_minor=True` deterministically blocks `CREDIT_CARD` recommendations.
4. **How do you prevent fake or lookalike bank offer URLs from gaining high trust?**  
   `classify_source_tier()` parses URLs with `urllib.parse.urlparse()`, requires `https`, and matches exact hostnames/subdomains against `OFFICIAL_BANK_DOMAINS` and `AUTHORIZED_PROVIDER_DOMAINS`.
5. **What happens if WebGL2 fails or the user prefers reduced motion?**  
   `SpatialCardCanvas.tsx` handles `webglcontextlost` / `webglcontextrestored`, respects `prefers-reduced-motion`, and seamlessly falls back to the 2.5D CSS `WalletArtwork` stage.
