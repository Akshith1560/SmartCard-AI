# Payment integration — design boundary
Current repo includes comparison and payment intelligence code, not independently verified live payment processing. SmartCard should remain an informational comparison service unless a separate regulated integration is approved.
## Proposed redirect flow
Eligible choice -> explicit user review -> authorized provider-hosted checkout/redirect (adult-eligible flow only) -> signed status callback -> idempotent reconciliation -> clear status and receipt reference. Do not collect PAN, CVV, PIN or OTP; never initiate automatically.
## Partner checklist
Provider agreement, fees, sandbox credentials, allowed use, consent, refund/dispute ownership, regional/legal review, signed callback verification, replay protection, idempotency, reconciliation and incident support. Test only with sandbox fixtures until approved. Do not claim Razorpay or any issuer is integrated without actual evidence.
## Failure handling
Distinguish pending, failed, cancelled and confirmed; never infer success from redirect alone. Avoid duplicate submission. No live payments, credentials or provider onboarding are included in this documentation PR.
