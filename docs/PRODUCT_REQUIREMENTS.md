# Product Requirements Specification

> **Detailed Feature Mapping:** [FEATURE_INVENTORY.md](FEATURE_INVENTORY.md) · **Gate Registry:** [FEATURE_REGISTRY.md](FEATURE_REGISTRY.md)  
> **Reconciled:** 2026-12-03

---

## 1. Target Personas & Jobs-to-be-Done

| Persona | Primary Job | Mandatory Non-Card / Safety Safeguard |
|---|---|---|
| **Standard Multi-Card Shopper** | Identify highest net INR payment option (discount + cashback + realized points - fees - GST - foregone rewards) before checkout | Show exact exclusions, caps, and unconfirmed stacking disclaimers |
| **UPI-Only / No-Card User** | Compare Direct UPI, RuPay-on-UPI, Net Banking, and Wallets fairly | Never assume credit-card ownership; never push unsolicited credit pitches |
| **Student / Minor (`< 18`)** | Learn financial concepts and compare zero-fee UPI/debit choices safely | Enforce `is_user_minor()` credit block (`400`/`403`) at API and wallet layers |
| **Data Operator / Admin** | Review ingested issuer terms, verify/expire offers, inspect AI telemetry | Role-gated (`is_admin=True`), source provenance tiers `1–5`, audit log trail |

---

## 2. Prioritized Product Requirements & Current Verification Status

| Priority | Requirement | Acceptance Criteria & Evidence Anchor | Current Status (`2026-12-03`) |
|---|---|---|---|
| **P0** | **Compare Payment Methods** | Same input produces deterministic itemized benefits/costs (`Decimal`), canonical card exclusions, GST/surcharge deductions, and step-by-step audit trail (`/analyse`, `engine.py`, `test_recommendation_engine.py`) | **Verified (`10/10` engine tests passing)** |
| **P0** | **Safe Wallet Storage** | Store masked `last4` (`^\d{4}$`) only, reject PAN/CVV/PIN/OTP in Pydantic schemas, enforce owner-scoped API access (`/wallet`, `payment_methods.py`) | **Verified (`test_api_integration_and_security.py`)** |
| **P0** | **Source Provenance & Freshness** | Classify source tiers `1–5`, flag expired/unverified offers cleanly, mark unconfirmed multi-offer stacking `combined_net_savings: null` (`data_pipeline.py`, `ingestion.py`, `payment_intel.py`) | **Verified (`test_features_71_104.py`, `test_ai_ecosystem_and_provenance.py`)** |
| **P0** | **Accessible Cross-Device UX** | Keyboard navigation, WCAG AA contrast tokens (`globals.css`), `320px+` responsive wrap (`AppShell`, `Sheet`), `prefers-reduced-motion`, `reduced-transparency` opaque fallback | **Implemented & Locally Built (Desktop/Mobile audit in Step 5)** |
| **P0** | **DPDP Privacy & Portability** | Explicit consent recording, user JSON/CSV export (`portability-export`), account deletion/erasure (`DELETE /auth/me`), redacted prompts | **Verified (`test_api_integration_and_security.py`)** |
| **P1** | **Grounded AI Router & 10 Agents** | External providers report real auth/key status (`MISSING_API_KEY` / `"Configuration Required"` when unset), 9-category PII redaction, numeric grounding invariant, strict missing-amount `400` (`/ai-agents`, `router.py`, `agents.py`) | **Verified (`7/7` AI suite tests passing; `mock` fallback active)** |
| **P1** | **Retrospective & Feature Labs (71–134)** | Separate estimated vs verified savings; enforce Feature 130 per-txn vs monthly cap + `is_net_cost`; track DB-unique Innovation Lab votes (`/innovation-lab`, `/platform-studio`, `/price-intel`, etc.) | **Verified (`8/8` Features 71–134 tests passing)** |
| **P2** | **Adaptive Liquid Glass & Spatial 3D** | SVG `<feDisplacementMap>` bevel glass (`LiquidSurface.tsx`), WebGL2 3D card mesh + lighting + reflections + FPS auto-downgrade + `2.5D` CSS fallback (`/wallet`, `/settings`) | **Implemented & Built (`SpatialCardCanvas.tsx`, `SpatialWalletStage.tsx`)** |

---

## 3. Explicit Scope Exclusions & Unverified Proposed Targets

- **Excluded Permanently:** Funds custody, lending/credit underwriting, autonomous payment execution without user review, unsolicited credit pitches to minors, and paid affiliate overrides of net-benefit ranking.
- **Unverified / Target Metrics Requiring Live Staging Baseline:** Public production pilot conversion KPIs, sustained multi-user load-test SLAs (`p95` latency), external payment gateway legal/sandbox settlement ([PAYMENT_INTEGRATION.md](PAYMENT_INTEGRATION.md)), and native Flutter physical device QA ([MOBILE_FLUTTER.md](MOBILE_FLUTTER.md)).
