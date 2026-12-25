# Security Policy

## Supported Branches

| Branch | Security Support |
| --- | --- |
| `main` | Active (V1.0 production baseline) |

## Reporting a Vulnerability

Please **do not** open public GitHub issues for security vulnerabilities, credential leaks, or authentication bypasses.

Report vulnerabilities privately via GitHub Security Advisories (`Security` -> `Advisories` -> `Report a vulnerability`) on `Akshith1560/SmartCard-AI`. Include:
- Affected component and commit SHA
- Minimal reproduction steps in an isolated local environment
- Observed vs. expected security behavior

## Security & Financial Privacy Invariants

- **Zero Sensitive Payment Credentials**: SmartCard AI never collects, stores, transmits, or logs full card PANs, CVV/CVC, ATM/UPI PINs, OTPs, bank passwords, or Aadhaar numbers. Only optional masked `last4` digits (`^\d{4}$`) are stored.
- **Deterministic Financial Calculations**: All monetary calculations run in Python `Decimal` (`ROUND_HALF_UP`) and are never delegated to LLMs.
- **JWT & Session Security**: Access, refresh, and OAuth state tokens are signed and verified with `PyJWT` (`HS256` with mandatory `exp` enforcement), backed by revocable server-side `UserSession` records and `session_version` checks.
- **PII Redaction**: External AI provider calls pass through `inspect_and_redact_pii()` before leaving the backend.
