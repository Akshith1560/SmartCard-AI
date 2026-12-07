# Payment Integration — Scope & Regulatory Boundary

> **Current Status:** **Informational Comparison & Intelligence Only (Proposed Gateway Integration Deferred)**  
> **Source Anchors:** `backend/app/services/recommendation/engine.py`, `backend/app/api/v1/endpoints/recommendations.py`  
> **Reconciled:** 2026-12-03

---

## 1. Current Scope Disclosure

SmartCard AI analyzes eligible credit cards, debit cards, UPI, RuPay-on-UPI, Net Banking, wallets, and EMI scenarios in a **read-only, informational capacity**. It does **not** process live card/UPI charges, hold user funds in escrow, store CVV/OTP/full PAN credentials, initiate bank transfers, or act as a licensed Payment Aggregator (PA) or Account Aggregator (AA).

> **Strict Honesty Rule:** Never claim Razorpay, PayU, Cashfree, Setu AA, or any card network checkout API is live or certified unless commercial agreements, sandbox tests, and regulatory sign-offs exist in source code and audit logs.

---

## 2. Proposed Future Authorized Redirect Architecture

If an authorized merchant/payment-partner redirect workflow is approved in a later phase:
1. **User-Initiated Only:** Eligible adult-approved option -> explicit user confirmation -> partner-hosted checkout/intent redirect (`UPI intent` / hosted checkout; zero raw credential handling in SmartCard forms).
2. **Signed Callback & Idempotency:** Verify cryptographic webhook signatures (`HMAC` / asymmetric verification), enforce strict replay protection & idempotency keys, and reconcile asynchronous states (`PENDING`, `FAILED`, `CANCELLED`, `CONFIRMED`).
3. **Mandatory Launch Gates:** Partner agreement & MDR/fee terms, RBI/DPDP legal counsel review, sandbox failure/refund reconciliation tests, and zero auto-initiated transactions.
