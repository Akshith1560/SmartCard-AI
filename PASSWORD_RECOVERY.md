# Password recovery deployment and verification

This feature uses the existing Resend adapter, auth_challenges table, and a backward-compatible Alembic migration for users.session_version. Existing users and authentication factors are preserved. Legacy JWTs remain valid for accounts that have not reset their password. API keys are separate credentials and are not revoked by password recovery.

## Configure email delivery without new paid infrastructure

- Set FRONTEND_URL to the exact HTTPS origin of the current frontend. Include it in ALLOWED_ORIGINS. Do not use a wildcard.
- Set RESEND_API_KEY in the backend's secret configuration only, using an existing account and available allowance. Set EMAIL_FROM to a verified sender. Confirm provider quotas and whether your sender domain is verified. Do not purchase a domain, paid plan or new resources merely to enable this feature.
- If mail is unconfigured, recovery returns HTTP 503; it does not reveal tokens or claim delivery. A provider failure is logged generically. An accepted request does not guarantee delivery.
- Confirm provider click tracking is disabled for security links, and keep request bodies and email payloads out of logs.
- Do not apply unrelated staged environment changes during rollout.

## Verification

CI runs migration checks and unit/integration tests. The recovery tests mock email delivery; they do not contact Resend. Before enabling recovery for users, verify delivery to a designated test mailbox, single-use and expiry behavior, old JWT rejection, existing sign-in methods, and password reset on the correct frontend origin. Do not use an existing real user's password or modify their account during verification.

The reset link carries the token in a URL fragment, which is stripped from browser history on opening. The backend stores only SHA-256 digests. A reset invalidates outstanding reset links, OTP/magic challenges and previous JWTs for that account. Existing MFA factors, PIN, API keys and account records are retained. The endpoint applies per-account throttling plus the existing application rate limiter.

Rollback: roll back application and database schema only under a reviewed plan. Removing the session-version column would remove the ability to reject previously revoked JWTs; do not downgrade casually.
