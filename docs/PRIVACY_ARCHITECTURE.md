# Privacy architecture
Reference [SECURITY.md](SECURITY.md), backend/app/core/security.py, endpoints/auth.py and frontend/src/app/settings/privacy/page.tsx. Source includes auth, privacy controls and export/erasure routes; legal compliance and actual deletion outcomes require testing.
## Data minimization
Only collect necessary account, preference and masked payment metadata. Never collect full PAN, CVV, PIN, OTP or bank passwords. Avoid broad inbox access. Keep research synthetic; no production PII in logs, prompts or analytics.
## Boundaries
Owner-scoped database access, server-side auth checks, TLS, restricted admin roles, secret manager, least privilege and retention policy. Explicit consent for optional processing; age-appropriate education and no credit promotion to minors.
## Lifecycle
Document purpose and retention; export only own data; verify deletion across DB, cache, backups and third-party processors according to approved policy. Audit without exposing identifiers; support incident response and consent withdrawal.
## Gate
Review applicable Indian privacy law and provider contracts with qualified counsel; run isolation/export/delete tests before launch. No compliance certification is claimed.
