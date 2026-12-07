# SmartCard AI Roadmap (V1.0 Private Release & First Mid Examination)

> **Immediate Operational Sequence:** [NEXT_STEPS.md](NEXT_STEPS.md)  
> **Innovation Lab R&D Specs:** [INNOVATION_LAB.md](INNOVATION_LAB.md)  
> **Project Status Ledger:** [../PROJECT_STATUS.md](../PROJECT_STATUS.md)  
> **Updated:** 2026-12-05 (Corrected Target Dates: Private V1.0 Release **January 2, 2027**; First Mid Examination **January 5, 2027**)

Progress advances strictly by verified quality, security, and correctness gates — prioritizing calculation accuracy and privacy above UI breadth, while meeting the fixed academic and private V1.0 delivery milestones.

---

## 1. Approved Delivery Schedule (Dec 5, 2026 – Jan 5, 2027)

| Dates | Milestone / Workstream | Core Deliverables & Exit Gate |
|---|---|---|
| **Dec 5–7, 2026** | **Phase 1: Verification, Registry & Synchronization** | Establish local test/build verification (`pytest`, `tsc`, `next lint`, `next build`, `verify_notebooks.py`), publish `CONNECTED_PLATFORM_REGISTRY.md`, `PLATFORM_SYNC_STATUS.md`, `PROJECT_STATUS.md`, `TEST_RESULTS.md`, `SESSION_HANDOFF.md`, and `docs/CLOUD_MIGRATION_PLAN.md`; reconcile `docs/FEATURE_REGISTRY.md` & `docs/KNOWN_ISSUES.md`; audit Railway vs GitHub drift. |
| **Dec 8–12, 2026** | **Backend & Database Stabilization** | Harden `data_pipeline.py` hostname allowlisting (`K-02`), add PostgreSQL CI migration job (`b9c4e1a27d03`) (`K-05`), back rate limiter with Redis (`REDIS_URL`) for multi-worker safety (`K-03`), and rotate/guard seeded demo accounts (`K-06`). |
| **Dec 10–16, 2026** | **Financial Intelligence Engine Hardening** | Expand edge-case coverage for `Decimal` (`ROUND_HALF_UP`) math, GST (`0.18`), fuel surcharge (`0.01`), `0.85` point realisability, reducing-balance EMI, monthly/milestone caps, anti-double-counting, and minor-mode credit-card blocking. |
| **Dec 8–23, 2026** | **Apple UI, Liquid Glass, Motion & Spatial Engineering** | Complete multi-viewport (`320px–1440px`) responsive verification for `LiquidSurface`, `SpatialCardCanvas`, `SpatialWalletStage`, `WalletArtwork` 2.5D fallback, `reduced-transparency`, `high-contrast`, and `prefers-reduced-motion` across desktop/mobile browsers. |
| **Dec 12–24, 2026** | **AI & Approved Live-Data Integrations** | Validate PII redaction (9-category mask) and `verify_numeric_grounding()`, configure authorized AI provider secrets & budget caps (`AI_DAILY_BUDGET_INR`) if approved, and verify provenance-tiered offer refresh workflows (`STALE_AFTER_DAYS = 14`). |
| **Dec 26, 2026** | **Mandatory Version 1.0 Feature Freeze** | Hard freeze on new features and schema changes; only security, accessibility, performance, and regression bug fixes permitted after Dec 26. |
| **Dec 23–30, 2026** | **Security, Accessibility, Performance & Regression Testing** | Run full regression suite, `axe` accessibility & keyboard-navigation audits, Web Vitals (`LCP`, `INP`, `CLS`), security header/auth checks, and resolve all P0/P1 defects. |
| **Dec 31, 2026** | **Release Candidate** | Tag and deploy V1.0 Release Candidate; align Railway `frontend` and `backend` services to the verified commit and verify `/health` & `/health/ready`. |
| **Jan 1, 2027** | **Academic Documentation, Report & Presentation** | Finalize academic project report, architecture/methodology write-up, evaluation benchmarks (`research/`), and presentation deck (Google Slides / PDF). |
| **Jan 2, 2027** | **Final Independently Verified Private V1.0 Release** | Independent end-to-end verification sign-off on Private V1.0 release (`TEST_RESULTS.md`, `PROJECT_STATUS.md`, live production smoke checks, and synced Google Drive archive). |
| **Jan 3–4, 2027** | **Contingency, Demo Rehearsal & Exam Preparation** | Buffer for any last-mile fixes, live demo dry-runs (including offline/fallback resilience), and First Mid examination Q&A preparation. |
| **Jan 5, 2027** | **First Mid Examination** | Formal First Mid academic examination and SmartCard AI V1.0 demonstration. |

---

## 2. Post-V1.0 / Policy-Gated Horizon (After Jan 5, 2027)

- **Staged GCP Migration ([CLOUD_MIGRATION_PLAN.md](CLOUD_MIGRATION_PLAN.md)):** Execute Terraform (`infra/terraform/`) and Cloud Build (`infra/cloudbuild.yaml`) migration to `asia-south1` only when GCP billing/credentials are explicitly approved.
- **Mobile QA (`OPS-02`):** Execute `flutter analyze && flutter test` and iOS/Android device profiling on a host with Flutter SDK & Xcode.
- **Authorized Ecosystem & Payment Redirects *(Policy-Gated)*:** Evaluate commercial Account Aggregator / Issuer feeds and signed merchant redirect handoffs ONLY after legal counsel sign-off, sandbox reconciliation, and explicit user-consent flows ([PAYMENT_INTEGRATION.md](PAYMENT_INTEGRATION.md)).
