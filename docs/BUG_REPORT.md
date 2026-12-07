# Bug Report & Triage Protocol

> **Related Docs:** [TESTING_AND_QUALITY.md](TESTING_AND_QUALITY.md) · [KNOWN_ISSUES.md](KNOWN_ISSUES.md)  
> **Reconciled:** 2026-12-03

Always use synthetic accounts and purchase amounts when filing or testing defects; **never** paste bearer tokens, API keys, full card numbers, or personal PII into bug reports or commit messages.

---

## 1. Severity Classification

| Severity | Definition | Release Gate |
|---|---|---|
| **P0 (Blocker)** | Incorrect material INR financial outcome (`Decimal` math/cap/exclusion bug), unauthorized cross-user data access, exposed credential/PAN/secret, or under-18 credit leak | **Immediate Release Blocker** |
| **P1 (Critical)** | Blocked primary authentication, wallet CRUD, `/analyse` comparison, or silent fallback hiding a real backend error | **Fix Before Release** |
| **P2 (Major)** | Degraded intelligence module, accessibility contrast/keyboard failure, or horizontal layout overflow on `320px+` mobile | Schedule in Current Milestone |
| **P3 (Minor)** | Non-blocking visual polish, typo, or documentation link drift | Batch Cleanly |

---

## 2. Standard Bug Ticket Schema & Lifecycle

Every ticket must record:
1. Title, Severity (`P0–P3`), Status, Owner
2. Exact Branch + Commit SHA + Environment (Local SQLite / Docker Postgres / Railway Prod)
3. Prerequisites & Reproducible Steps + Expected vs Actual Result
4. Sanitized Evidence (API JSON trace, pytest output, or redaction-safe screenshot)
5. Linked Fix Commit + New Automated Regression Test (`backend/tests/` or frontend check)

*Workflow Rule:* Bugs are closed ONLY after re-running the full regression test on the exact fix commit. See [TESTING_AND_QUALITY.md](TESTING_AND_QUALITY.md) §2 for resolved Bugs 01–06 + PR #1–#4 fixes.
