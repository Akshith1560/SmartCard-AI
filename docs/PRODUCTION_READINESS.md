# Production readiness gates
All items are unverified until evidence attached; source presence is not release approval.
- [ ] Correctness: deterministic tests, eligibility/caps, source freshness and audit trail.
- [ ] Privacy/security: owner isolation, secret scan, auth/rate limits, export/deletion, minor safeguards, qualified legal review.
- [ ] UX: accessibility, mobile, clear demo/live status, material fallback.
- [ ] Infrastructure: staging deployment, migrations, backup restore, rollback and health checks.
- [ ] Operations: logging redaction, alerts, support process, cost budgets and provider outages.
- [ ] Data: authorized sources and human review workflow, no invented live feeds.
- [ ] Payments: no live processing unless partner/legal approval and sandbox reconciliation tests.
- [ ] Release: CI results on exact SHA, owner approval and documented rollback.
Release blocker: any unresolved P0 or unverified mandatory gate. No production certification in this docs PR.
