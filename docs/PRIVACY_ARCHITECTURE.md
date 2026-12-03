# Privacy Architecture & Data Minimization

> **Canonical Security Policy:** [SECURITY.md](SECURITY.md)  
> **Source Anchors:** `backend/app/core/security.py`, `backend/app/api/v1/endpoints/auth.py`, `backend/app/services/ai/router.py` (`inspect_and_redact_pii`), `frontend/src/app/settings/privacy/page.tsx`  
> **Reconciled:** 2026-12-03

---

## 1. Data Minimization & Forbidden Credentials

- **Collected Safely:** Account profile, hashed password (`bcrypt` 12 rounds), preferences, explicit DPDP consent logs, masked card last 4 digits (`^\d{4}$`), bank/product references, and user-initiated purchase comparison queries.
- **Strictly Prohibited:** Full 12–19 digit PANs, CVV/CVC codes, ATM/UPI PINs, OTPs, net-banking passwords, Aadhaar numbers, and unauthorized email/SMS scraping. Validation schemas reject card payloads containing sensitive sequences (`test_api_integration_and_security.py`).
- **Pre-Inference AI Redaction:** `inspect_and_redact_pii()` scrubs 9 identifier categories (account numbers, card digits, IFSC, UPI handles, emails, phones, transaction refs, addresses, named cues) prior to external LLM routing.

---

## 2. Access Controls, Portability & Compliance Honesty

- **Owner Isolation & Role Boundaries:** Wallet records, recommendation history, vault entries, and API grants enforce owner scoping; admin actions require `is_admin=True`.
- **Implemented User Rights (`auth.py` + `nextgen.py` + `/settings/privacy`):** Self-service JSON/CSV export (`portability-export` / `auth/export`) and account deletion (`DELETE /api/v1/auth/me`) plus privacy footprint inspection (`GET /api/v1/trust/privacy-footprint`).
- **Minor Protection:** Users under 18 (`is_user_minor()`) are blocked from adding/evaluating `CREDIT_CARD` payment methods (`400`/`403`) and steered exclusively toward UPI/educational flows.
- **Regulatory Disclosure:** Software controls implement DPDP-aligned minimization, consent tracking, export, and deletion endpoints; formal external privacy/legal counsel review and end-to-end backup-purge verification remain **required before regulated public launch** (no compliance certification is claimed here).
