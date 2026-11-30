# SmartCard AI — Security, Privacy & Regulatory Governance

> **Scope:** Security architecture, sensitive data prohibitions, encryption controls, DPDP Act & RBI alignment notes, and responsible disclosure.  
> **Honesty Standard:** SmartCard AI implements industry-standard security controls by design. It does **not** claim formal ISO 27001, SOC 2, or PCI-DSS certification unless independently audited and certified.

---

## 1. Strict Data Non-Collection Policy (Zero Sensitive Credential Storage)

SmartCard AI is architected to remain **out of PCI-DSS Cardholder Data Environment (CDE) scope** by design. The platform **NEVER collects, processes, transmits, or stores**:

- Full 15/16/19-digit credit or debit card numbers (PAN)
- CVV / CVC / CID security codes
- ATM or UPI PINs / MPINs
- One-Time Passwords (OTPs)
- Internet banking usernames or passwords
- Aadhaar or raw PAN numbers

### What Payment Method Metadata IS Stored
Only non-sensitive classification attributes needed for deterministic offer eligibility:
- Payment rail type (`CREDIT_CARD`, `DEBIT_CARD`, `UPI`, `NET_BANKING`, `WALLET`)
- Issuing bank and card product variant (e.g., *HDFC Bank — Millennia*)
- Card network (`VISA`, `MASTERCARD`, `RUPAY`, `AMEX`, `DINERS`)
- Optional user nickname and **optional last 4 digits** (strictly validated as `^\d{4}$` and masked in UI as `•••• •••• •••• 1234`)

---

## 2. Authentication, Session & Access Control

- **Password Hashing:** `bcrypt` via `passlib` with per-password random salt. Plaintext passwords are never logged or persisted.
- **Token Architecture:** Short-lived JWT access tokens (`HS256`, configurable expiry, default 60 min) paired with refresh tokens (`type: "access"` vs `type: "refresh"` strictly separated to prevent token-type confusion).
- **Role-Based Access Control (RBAC):**
  - Standard users can access only their own wallet, recommendations, transactions, analytics, and notifications (`user_id == current_user.id` enforced on every query and mutation).
  - Administrative routes (`/api/v1/admin/*`) strictly require `is_admin = True` via `get_current_admin_user`.
- **Minor Protection (Under-18 Safeguard):** If a user's `date_of_birth` indicates age < 18, credit-product recommendations and credit-card addition prompts are restricted in favour of an age-appropriate financial education and UPI/debit/prepaid experience.

---

## 3. Transport, Storage & Application Security Controls

- **In-Transit Security:** TLS 1.3 enforced at reverse proxy / edge in production; HTTP security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`) applied on both Next.js and FastAPI layers.
- **Input Validation & Sanitisation:** Strict Pydantic v2 schemas (length bounds, regex validation, `Decimal` positivity constraints) and React/Zod client validation prevent XSS and malformed payloads.
- **SQL Injection Defence:** Parameterised SQLAlchemy 2.0 ORM queries everywhere; zero raw interpolated SQL.
- **Rate Limiting:** Configurable per-client sliding-window rate limiter middleware protecting auth, recommendation, and AI endpoints against brute-force or abuse.
- **Audit Logging:** All authentication events, admin mutations, offer verifications, data exports, and account deletions write structured entries to `audit_logs`.

---

## 4. Indian Regulatory Alignment (DPDP Act 2023 & RBI Guidelines)

- **Digital Personal Data Protection (DPDP) Act Alignment:**
  - **Explicit Consent:** Registration captures explicit `consent_data_processing` and separate optional `consent_marketing` booleans.
  - **Consent Management:** Users can toggle non-essential consents anytime in **Settings → Privacy & Security** (`/settings/privacy`).
  - **Right to Access / Data Portability:** Users can download a complete JSON export of their profile, payment method metadata, queries, recommendations, and transaction records via `GET /api/v1/auth/me/export`.
  - **Right to Erasure:** Users can permanently delete/deactivate their account and purge personal records via `DELETE /api/v1/auth/me`.
- **RBI Guidelines & Financial Data Integrity:**
  - SmartCard AI acts solely as an informational payment optimisation calculator—not a payment aggregator, NBFC, or credit bureau.
  - Future direct bank/statement synchronisation is scoped exclusively through RBI-licensed Account Aggregators (Sahamati AA ecosystem) rather than credential sharing or unauthorised inbox scraping.
  - **Note:** Formal legal/compliance sign-off is required before live commercial launch or partner API onboarding.

---

## 5. AI Safety & Grounding Guardrails

- **AI Safety & Grounding Guardrails:**
  - The Smart Payment Assistant and all **10 specialized AI agents** never invent financial figures.
  - Natural language intent and classification are routed by [`MultiModelRouter`](../backend/app/services/ai/router.py) with automatic **PII redaction (`redact_pii`)** masking PAN numbers, UPI IDs, emails, and mobile numbers before external calls.
  - All rupee savings, caps, fees, GST, and EMI figures come directly from `RecommendationEngine`, verified via `verify_numeric_grounding()`.
- **Production Environment Guardrail:** Setting `ENVIRONMENT=production` with the default placeholder `SECRET_KEY` or a key under 32 characters fails fast at startup (`Settings.validate_production_safety()`).

---

## 6. Responsible Disclosure

If you discover a security vulnerability in SmartCard AI, please report it responsibly to **security@smartcard.ai** with reproduction steps and without accessing other users' data.
