# SmartCard AI — Security, Privacy & Regulatory Governance

> **Authoritative Code References:** [`backend/app/core/security.py`](../backend/app/core/security.py), [`backend/app/core/config.py`](../backend/app/core/config.py), [`backend/app/middleware/security_headers.py`](../backend/app/middleware/security_headers.py), [`backend/app/services/ai/router.py`](../backend/app/services/ai/router.py)  
> **Reconciled:** 2026-12-03  
> **Honesty Standard:** Controls documented here are verified directly in application code and automated tests. SmartCard AI does **not** claim external SOC 2 Type II, ISO 27001, or PCI-DSS QSA certification unless independently audited.

---

## 1. Strict Zero-Credential Policy (Out of PCI-DSS CDE Scope by Design)

SmartCard AI **never collects, transmits, logs, or stores**:
- Full 12–19 digit credit or debit card numbers (PAN)
- CVV / CVC / CID security codes
- ATM PINs, MPINs, or UPI PINs
- One-Time Passwords (OTPs)
- Internet banking usernames or passwords
- Aadhaar or raw Income Tax PAN identifiers

### What Wallet Metadata Is Stored (`payment_methods`)
- Rail classification (`CREDIT_CARD`, `DEBIT_CARD`, `UPI`, `NET_BANKING`, `WALLET`)
- Bank and canonical `CardProduct` reference (`card_product_id`)
- Network (`VISA`, `MASTERCARD`, `RUPAY`, `AMEX`, `DINERS`, `UPI`)
- User nickname and **optional last 4 digits only**, strictly validated as `^\d{4}$` at Pydantic/API boundaries (verified by `test_full_card_number_rejected_by_validation` rejecting full card numbers).

---

## 2. Authentication, Passwords, JWTs & RBAC (`security.py`)

- **Password Hashing:** Direct `bcrypt` (`rounds=12`, UTF-8 encoded up to 72 bytes per bcrypt limit) via `get_password_hash()` and `verify_password()`. Plaintext passwords never leave registration/login handlers.
- **Stateless JWT Architecture (`HS256`):**
  - Access token default TTL: **`60` minutes** (`ACCESS_TOKEN_EXPIRE_MINUTES=60`), tagged `{"type": "access", "sub": "<user_uuid>", "exp": ...}`.
  - Refresh token default TTL: **`30` days** (`REFRESH_TOKEN_EXPIRE_DAYS=30`), tagged `{"type": "refresh", "sub": "<user_uuid>", "exp": ...}`.
  - Strict token-type check prevents refresh tokens from authenticating access routes.
- **Startup Production Secret Guard (`Settings.validate_production_safety`):**
  - When `ENVIRONMENT` is `production` (case-insensitive) and `SECRET_KEY` matches `CHANGE-THIS-IN-PRODUCTION-USE-256-BIT-KEY` or is shorter than `32` characters, FastAPI raises `RuntimeError` during lifespan startup and refuses to boot (verified by `test_production_secret_safety_guard`).
- **Role-Based Access Control (RBAC) & Resource Scoping:**
  - User-owned resources (`payment_methods`, `recommendations/history`, `analytics`, `notifications`, `vault`, `mandates`, `cash_expenses`, `household_groups`, `shopping_passports`, `api_access_grants`) filter strictly by `user_id == current_user.id`.
  - Admin endpoints (`/api/v1/admin/*`, `PUT /api/v1/ecosystem-ai/models/*`, `GET` and `PATCH /review-queue*` (items hold users' raw research queries), `PATCH /offer-conflicts/*`, `POST /innovation/proposals`) enforce `get_current_admin_user` (`is_admin=True`, `403 Forbidden` otherwise).
  - Innovation Lab voting requires authentication (`401` when unauthenticated) and enforces atomic DB uniqueness via `UniqueConstraint("proposal_id", "user_id")` on `innovation_proposal_votes` (`a4d8e2c19f01`).
- **Under-18 Minor Protection (`is_user_minor`):** Users whose `date_of_birth` indicates age `< 18` are blocked from adding `CREDIT_CARD` payment methods (`test_minor_blocked_from_adding_credit_card`) and receive age-appropriate debit/UPI/educational guidance.

---

## 3. Transport, HTTP Security Headers & Rate Limiting

- **Production TLS:** Railway edge proxy (`railway-hikari`) terminates HTTPS for both `frontend-production-aaf3eef2.up.railway.app` and `backend-production-2a4c75aa.up.railway.app`.
- **FastAPI Middleware (`SecurityAndRateLimitMiddleware` in `security_headers.py`):**
  - Injects `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=()` on responses. (Next.js `next.config.js` mirrors `X-Frame-Options`, `X-Content-Type-Options`, and `Referrer-Policy`.)
  - Implements a per-IP per-route-scope bounded sliding window (`60s` window; `RATE_LIMIT_PER_MINUTE=120` default, tightened to `max(20, RATE_LIMIT_PER_MINUTE // 2)` on `/api/v1/auth/login` and `/register`; returns HTTP `429` with `Retry-After: 60`; evicts stale buckets older than `120s` when `len(_buckets) > MAX_BUCKETS (2000)`). Exempt paths: `/health`, `/health/ready`, `/openapi.json`, `/docs`, `/redoc`.
  - **Architectural Limitation:** Because `_buckets` is process-local memory (not Redis), horizontal multi-worker/multi-replica deployments do not share rate-limit counters without a shared store upgrade.
- **SQL Injection Defence:** Parameterised SQLAlchemy 2.0 async queries across all endpoints and services (`alembic` uses bound `sa.text`).

---

## 4. Indian Regulatory Alignment (DPDP Act 2023 & RBI Guidelines)

- **Explicit Registration Consent:** `users` stores explicit `consent_data_processing` and optional `consent_marketing`, editable via `/settings/privacy`.
- **Right to Access & Data Portability:**
  - `GET /api/v1/auth/me/export` returns complete user JSON snapshot.
  - `GET /api/v1/nextgen/experience/portability-export` supports JSON and CSV bundle export across Vault items, Cash expenses, Logged transactions, and Mandates.
- **Right to Erasure:** `DELETE /api/v1/auth/me` purges/deactivates the user account cleanly (verified end-to-end in `test_auth_register_login_and_dpdp_export_delete`).
- **Scope Boundary:** SmartCard AI operates as a transparent informational calculation aid—not a regulated Payment Aggregator (PA), issuer, NBFC, or Licensed FIU. RBI Account Aggregator integration (`IL-06`) remains explicitly `Planned` pending licensed Sahamati TSP/FIU onboarding and legal review.

---

## 5. AI Privacy & Grounding Safeguards (`router.py`)

Before any prompt reaches an external LLM provider (`google`, `openai`, `ollama`):
1. `inspect_and_redact_pii()` masks **9 sensitive categories**: `BANK_ACCOUNT`, `CARD_DIGITS`, `IFSC`, `UPI_HANDLE`, `EMAIL`, `PHONE`, `TRANSACTION_REF`, `ADDRESS`, and `PERSON_NAME` while preserving INR monetary values (`₹25,000`, `Rs. 1,500`) needed for calculation routing.
2. `verify_numeric_grounding()` verifies every cited rupee figure in LLM outputs is a subset of figures computed deterministically by `RecommendationEngine` / backend intelligence services.
3. API keys (`GEMINI_API_KEY`, `GOOGLE_AI_API_KEY`, `OPENAI_API_KEY`) live only in environment/secret storage and are never returned by `/providers/status`, `/providers/{provider}/verify`, or telemetry logs.
