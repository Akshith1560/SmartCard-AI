# Roadmap (Gate-Driven, No Assumed Dates)

> **Immediate Operational Sequence:** [NEXT_STEPS.md](NEXT_STEPS.md)  
> **Innovation Lab R&D Specs:** [INNOVATION_LAB.md](INNOVATION_LAB.md)  
> **Reconciled:** 2026-12-03

Progress advances strictly by verified quality, security, and correctness gates — prioritizing calculation accuracy and privacy above UI breadth.

- **Phase 0 — Repository Synchronization & Reconciliation *(Active)*:**
  Reconcile `main@3b082ff`, `feature/wallet-liquid-glass@39d3635` (Railway prod), and `docs/smartcard-intelligence-package@57188770` cleanly on `sync/knowledge-reconciliation-spatial-3d` without losing commits or uncommitted Spatial 3D work; validate OpenAPI (`142` ops), ORM (`46` tables), and doc links (`0` broken links).
- **Phase 1 — Trustworthy Comparison Hardening:**
  Harden `data_pipeline.py` hostname allowlisting, rotate/disable live demo accounts prior to public traffic, add PostgreSQL CI migration test + Redis-backed rate limiting (`REDIS_URL`), and run full Playwright E2E + `axe` accessibility suite across `320px–1440px`.
- **Phase 2 — Operational Pilot & Observability:**
  Provision staging environment with verified backup/restore drills, configurable `GEMINI_API_KEY`/`OPENAI_API_KEY` budgets, authorized offer-refresh audit cadence, and consented pilot telemetry (no sensitive card PII).
- **Phase 3 — Premium Adaptive Experience & Mobile QA:**
  Validate WebGL2 Spatial 3D (`SpatialCardCanvas`, `SpatialWalletStage`) and `LiquidSurface` optical performance across low-end Android/iOS/desktop GPUs, execute `flutter test` on CI with Dart/Flutter SDK, and measure Web Vitals (`LCP`, `INP`, `CLS`).
- **Phase 4 — Authorized Ecosystem & Payment Redirects *(Policy-Gated)*:**
  Evaluate commercial Account Aggregator / Issuer feeds and signed merchant redirect handoffs ONLY after legal counsel sign-off, sandbox reconciliation, and explicit user-consent flows ([PAYMENT_INTEGRATION.md](PAYMENT_INTEGRATION.md)).
