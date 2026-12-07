# SmartCard AI — Master Feature Inventory & Parity Audit

> **Reconciled:** 2026-12-06 against `release/smartcard-v1-unified` (`backend/`, `frontend/`, `mobile/`, `research/`), `77` backend `pytest` tests (`docs/test_logs/phase3_pytest.log`), `31/31` Next.js build, `14/30` browser-inspected routes, and live Railway `production` telemetry  
> **Status Legend:**  
> `TESTED` (Implemented + passing automated tests / build) · `DEPLOYED` (Live on Railway `production` — note `backend` @ `39d3635` and `frontend` @ `191b601` lag `release/smartcard-v1-unified`) · `IMPLEMENTED` (Code & UI authored, awaiting runtime/browser QA) · `PARTIALLY IMPLEMENTED` (Core path works, remaining sub-cases or live keys/QA pending) · `PROPOSED` (Blueprint/spec only) · `BLOCKED` (Blocked on missing host SDK/tooling or external approval) · `EXCLUDED` (Permanent Policy Safeguard)

---

## 1. Core Recommendation & Calculation Engine (`backend/app/services/recommendation/engine.py`)

| Feature | Category | Status | Verified Implementation Details |
|---|---|---|---|
| Purchase Optimisation Query (Amount, Merchant, Category, Coupon, URL) | Core | Verified | `/analyse` UI + `POST /api/v1/recommendations/query` + `Decimal` engine |
| Instant Discount Calculation (Flat & Percentage + Max Cap) | Core | Verified | Capped at `max_discount_amount`; never exceeds purchase amount |
| Cashback Calculation with Minimum Spend & Max Cap Enforcement | Core | Verified | Enforces caps and computes base card rewards on `amount - instant_discount` |
| Reward Point Earning & Conservative INR Valuation | Core | Verified | Applies `DEFAULT_POINT_REALISABILITY = 0.85` to points & miles |
| Reward Multiplier Offers (e.g. 5X / 10X) | Core | Verified | Scaled deterministically inside `_compute_base_rewards` |
| Processing Fee, Convenience Fee, Fuel Surcharge & 18% GST Deduction | Core | Verified | `GST_RATE = 0.18`, `FUEL_SURCHARGE_RATE = 0.01` when waiver absent |
| Net Benefit vs Immediate Savings vs Final Payable Separation | Core | Verified | Displayed distinctly in UI and persisted in `recommendations` |
| Offer Eligibility Verification (Card Product, Rail, Merchant, Category, Dates) | Core | Verified | PR #4 (`39d3635`) adds regex exclusion match on canonical `card_product.name` even after card nickname rename (e.g. `Excludes SBI Cashback Card`) |
| Duplicate / Conflicting Offer Deduplication | Core | Verified | Highest net valid non-stackable option wins; zero double-counting |
| Confidence Level Scoring (`HIGH`/`MEDIUM`/`LOW`/`INSUFFICIENT_DATA`) | Core | Verified | Determined from verification status & matched wallet metadata |
| Step-by-Step Calculation Audit Trail | Core | Verified | Persisted in `recommendation_calculations`; viewable at `/analyse/[id]` |
| Missing/Incomplete Data Disclosure | Core | Verified | Explicitly flags unverified offers, missing wallet data, and assumptions |

---

## 2. Universal Payment Accessibility Pathways

| Feature | Category | Status | Notes |
|---|---|---|---|
| Credit Card Owners (Single & Multi-Card) | Accessibility | Verified | Ranks across all added wallet cards & verified catalog offers |
| Debit Card Only Users | Accessibility | Verified | Evaluates debit card offers cleanly without credit upsells |
| UPI-Only Users (Direct UPI & RuPay-on-UPI) | Accessibility | Verified | Evaluates UPI / RuPay QR pathways first-class (`/onboarding`, `/wallet`) |
| No-Card Users (UPI, Net Banking, Wallets, Gift Cards) | Accessibility | Verified | Zero card ownership assumed; fallback UPI comparison included |
| Limited Financial History / New-to-Credit Users | Accessibility | Verified | Zero CIBIL / credit-score gatekeeping |
| Under-18 Safe Educational Mode | Compliance | Verified | `is_user_minor()` blocks `CREDIT_CARD` creation (`400`/`403`) & switches to educational flow |

---

## 3. Core Web Application Modules (`/`, `/dashboard`, `/wallet`, `/offers`, `/rewards`, `/emi`, `/analytics`, `/admin`, `/learn`, `/innovation-lab`)

| Module & Route | Status | Verified Notes |
|---|---|---|
| Landing, Auth & 5-Step Onboarding (`/`, `/auth`, `/onboarding`) | Verified | Password hashing (`bcrypt`), DOB minor check, DPDP consent capture |
| Dashboard (`/dashboard`) | Verified | Guest mode skips auth-gated fetches (no unauth `401` bursts); Before You Pay CTA & Light/Dark contrast fixed |
| Smart Payment Assistant (`/analyse`, `/analyse/[id]`, `/recommendations`) | Verified | Form + NLP Assistant mode grounded in `RecommendationEngine` |
| Smart Wallet (`/wallet`, `/wallet/add`) | Verified / PR #4 | `last4` only (`^\d{4}$`); PR #4 (`39d3635`) rebuilds responsive wallet cards & `WalletArtwork` |
| Offer Discovery (`/offers`, `/offers/[id]`) | Verified | `?verified_only=true` filter; expired offers excluded; Yes Bank EMI typo (`14` -> `7.5%`) fixed in `a4d8e2c19f01` |
| Rewards & Fee-Waiver Tracker (`/rewards`) | Verified | Conservative 85% valuations, fee-waiver progress, expiry notifications |
| EMI Intelligence (`/emi`) | Verified | Reducing-balance EMI vs No-Cost EMI vs Full Payment + 18% GST on fee + foregone rewards |
| Spending Analytics & Missed Savings (`/analytics`, `/analytics/missed`) | Verified | Category/rail breakdowns & retrospective estimate vs verified comparisons |
| Financial Knowledge Centre (`/learn`) | Verified | Official source URLs, updated/verified dates, assumptions, limitations, sticky INR point calculator |
| Admin Dashboard (`/admin`) | Verified | Role-gated (`is_admin=True`); offer verification, expiry sweep, AI model config, review queue, audit logs |
| Innovation Lab (`/innovation-lab`) | Verified | 10 seeded R&D proposals (`IL-01`..`IL-10`), 11 category pills, 13+ inspectable spec fields, authenticated atomic per-user toggle voting (`POST`/`DELETE .../upvote`) |
| Liquid Glass & SF-Inspired Iconography | Implemented / PR #4 | `LiquidSurface.tsx` (`<feDisplacementMap>`), `Slider.tsx`, `Symbol.tsx`, `SmartIcon.tsx`, `LiveActivityCapsule` (`activityStore.ts` in `39d3635`) |

---

## 4. Advanced & Next-Generation Intelligence Suites (Features 71–134)

| Features | Hub Route & Backend Prefix | Status | Implemented Capabilities & Reconciliations |
|---|---|---|---|
| **71–75** Payment & Checkout Intelligence | `/checkout-lab` · `/api/v1/intelligence/payment/*` | Verified | Checkout analyzer, acceptance predictor, failure recovery, stacking detector (PR #4 `39d3635` marks multi-offer stacking `UNCONFIRMED` with `combined_net_savings: null` when issuer combinability rules are unverified), FX/DCC 3.5%+GST trap detector |
| **76–85** Financial Intelligence Lab | `/financial-lab` · `/api/v1/intelligence/financial/*` | Verified | Break-even calculator, devaluation log, compatibility matrix, cost timeline, opportunity calendar, small-purchase erosion check, hidden cost benchmark, forecasts, habit efficiency report |
| **86–91** Shopping & Merchant Intelligence | `/checkout-lab` · `/api/v1/intelligence/shopping/*` | Verified | Merchant checkout simulator, delivery threshold intel, split Receipt Reconciliation (88) & Refund Clawback (89) modules, loyalty overlaps (PR #1 hid raw `Feature 71–91` numbers from consumer UI headings) |
| **92–98** Trust & Consumer Protection | `/trust` · `/api/v1/trust/*` | Verified | Offer authenticity audit, plain-English T&C translator, downloadable Savings Proof, RBI Ombudsman 3-tier dispute generator, Privacy Footprint, Bias Auditor |
| **99–104** Ecosystem Innovations | `/ecosystem` · `/api/v1/ecosystem/*` | Verified | Universal Shopping Passport, scoped `X-SmartCard-Key` Merchant & Personal Intelligence APIs, Benefits Marketplace, Payment Graph, Global Rail Translator |
| **105–116** Transaction Understanding & Safety | `/records-safety` · `/api/v1/nextgen/*` | Verified | Transaction descriptor decoder, invoice GST/item parser, recurring patterns, merchant identity cross-check, Unified Records Vault, QR safety check (without offline fake-verified QR status), request explainer, duplicate monitor, curated Network Health feed, RBI T+1/T+5 status reconciler, Mandate Centre, Scam Academy |
| **117–122** Advanced Price Intelligence | `/price-intel` · `/api/v1/nextgen/price/*` | Verified | `Decimal` unit price normaliser, promo authenticity vs 30d avg/90d low, bundle evaluator, pre-tax GST/fee deconstructor, SKU matching & regional landed price compare (PR #2 rebuilt controls with Liquid Glass & Apple-style sliders) |
| **123–129** Personalised Experiences | `/price-intel`, `/learn`, `/settings/privacy`, `AppShell` | Verified | Student 55/25/20 mode, Cash & Digital Bridge, consent-explicit Household Planner, 5-language localiser (`en`/`hi`/`ta`/`te`/`mr`), Glossary, Browser `speechSynthesis` Voice Guide, JSON/CSV Data Portability |
| **130–134** Platform & Ecosystem Studio | `/platform-studio`, `/settings` | Verified | Feature 130 Rule Change Simulator (split Per-Txn Cap vs Monthly Cap + Remaining Allowance + Reset Cycle + UPI point lockout + `is_net_cost` flag + UI stale-output warning), Offer Conflict Resolver, MCC Intelligence, Integration Health Centre (live internal telemetry + explicit disclosure of curated bank feed), Personalisation Studio |

---

## 5. Multi-Model AI, Provenance, Research Lab, Mobile & Cloud Expansion

| Component | Location | Status | Notes |
|---|---|---|---|
| **Multi-Model AI Router & 10 Agents** | `/ai-agents` · `/api/v1/ecosystem-ai/*` | **TESTED / PARTIALLY IMPLEMENTED** | `mock` deterministic default (`smartcard-grounded-v1`), 9-category PII masking, `verify_numeric_grounding()`, and `7/7` AI tests pass (`TESTED`). External providers (`google`/`openai`/`ollama`) remain `MISSING_API_KEY` on Railway until keys are provisioned (`PARTIALLY IMPLEMENTED` for live LLM calls). |
| **Financial Data Provenance & Review Queue** | `/admin` · `/api/v1/ecosystem-ai/provenance/*` | **TESTED** | 5-tier source hierarchy, `urlparse()` strict `https` + `OFFICIAL_BANK_DOMAINS` allowlist (`K-02` fixed), `CardProduct` provenance & FX markups (`9f3c1e7a2b10`), admin Approve/Reject queue |
| **Google Colab Research Lab** | `research/` | **TESTED (Offline)** | 11 nbformat v4.5 notebooks + 3 zero-PII CSVs (`research/.venv/bin/python research/scripts/verify_notebooks.py` exited `0`; strictly isolated from production) |
| **Flutter Mobile Client** | `mobile/` | **BLOCKED** | Shared MVVM Dart code (`mobile/test/payment_models_test.dart`) + `SmartCardGlassSurface` authored; **BLOCKED** on host (`flutter`/`dart` SDK & macOS Xcode unavailable in current container) |
| **Railway Cloud Production** | Railway `smartcard-ai` project | **DEPLOYED (Behind Unified Branch)** | `backend` (`39d3635e`) & `Postgres` (`postgres-ssl:18`, `b9c4e1a27d03`) + `frontend` (`191b6012` on `design/smartcard-spatial-craft`) serve `HTTP 200`; both lag `release/smartcard-v1-unified` (`K-07`) and Railway `HOBBY` lacks automated backups (`BACKUP_AND_RECOVERY_PLAN.md`) |
| **GCP Cloud Run Terraform IaC** | `infra/terraform/` | **PROPOSED** | Modular Terraform blueprint (`asia-south1`, `enable_cloud_sql = false`) + [CLOUD_MIGRATION_PLAN.md](CLOUD_MIGRATION_PLAN.md); unapplied (`gcloud` unauthenticated, no paid provisioning) |
| **Adaptive WebGL2 Spatial 3D Card Engine** | `SpatialCardCanvas.tsx`, `SpatialWalletStage.tsx`, `spatialQualityStore.ts` | **IMPLEMENTED / TESTED (Build + `/wallet` Browser)** | Interactive 3D chamfered card shader (`#version 300 es`), dynamic lighting, studio reflections, 45-frame FPS budget, `webglcontextlost`/`webglcontextrestored` recovery, `prefers-reduced-motion` static lock, WebGPU hardware probe & `off` CSS 2.5D fallback |
| **WebGPU WGSL Shader Pipeline / Native iOS ActivityKit / ARKit** | — | **EXCLUDED / NOT PRESENT** | `navigator.gpu?.requestAdapter()` capability detection only (active shader runtime uses WebGL2 + CSS 2.5D + SVG `<feDisplacementMap>`); no compiled iOS `ActivityKit` or `RealityKit` target |

---

## 6. Policy Exclusions (Permanent Architectural Safeguards)

| Practice | Status | Enforcement |
|---|---|---|
| Automated Inbox/Bank Scraping Without RBI AA Consent | Excluded | No email OAuth or bank password collection anywhere |
| Sponsored/Affiliate Ranking Bias | Excluded | Audited via `recommendation_bias_audits` (`GET /api/v1/trust/bias-audit`) |
| Collecting/Storing CVV, PIN, OTP, Full 12–19 digit PAN | Excluded | No CVV/PIN/OTP field exists in any wallet schema (unknown fields are dropped, never stored). `last4` accepts exactly 4 digits and `notes` rejects any 12–19 digit number with `422` (`test_api_integration_and_security.py`, `test_card_number_safety.py`) |
