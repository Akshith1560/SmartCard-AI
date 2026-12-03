# SmartCard AI — Innovation Lab & Continuous Improvement Roadmap

> **Purpose:** Dedicated living R&D registry under the **SmartCard Continuous Innovation Directive** to evolve SmartCard AI into a universal financial intelligence platform helping people make better decisions **before, during, and after spending**.
>
> **Core Rule:** Every proposal is evaluated for genuine financial utility, mathematical accuracy, reliability, privacy, and accessibility—never futuristic fluff.
>
> **Verified Live Implementation Status (`2026-12-03`):** All 10 proposals (`IL-01`–`IL-10`) are seeded in `innovation_proposals`, served at `GET /api/v1/innovation/proposals` & `/innovation-lab` with expandable specification disclosures across 11 filter categories, and support authenticated idempotent per-user voting (`POST`/`DELETE /api/v1/innovation/proposals/{proposal_id}/upvote` backed by `innovation_proposal_votes` from Alembic `a4d8e2c19f01`). Note: Several concepts explored in these proposals (`IL-02` descriptor decoding, `IL-07` break-even calculator, `IL-09` household planner, `IL-10` 5-language localiser + voice guide) have shipped MVP implementations across Features 76–134, while `IL-03` (split-tender solver), `IL-05` (browser extension), `IL-06` (live RBI AA FIU onboarding), and `IL-08` (live ONDC feed) remain **Planned / Experimental**.

---

## 1. Proposal Index

| ID | Proposal Title | Category | Priority | Target Phase | Status |
|---|---|---|---|---|---|
| **IL-01** | Gift Card & Voucher Multiplier Arbitrage Engine | Financial Intelligence | P0 — High | Phase 2 (MVP+ Engine Prototype Live) | In Development |
| **IL-02** | Zero-Credential Cryptic Merchant Descriptor & Hidden Fee Decoder | Post-Spend Intelligence | P0 — High | Phase 2 | Planned |
| **IL-03** | Multi-Method Split-Payment Optimiser (Cap-Splitting) | Core Engine Innovation | P1 — High | Phase 2 | Planned |
| **IL-04** | "Buy Now vs Wait" Sale Cycle & Cap-Reset Predictor | Pre-Spend Timing | P1 — High | Phase 3 | Planned |
| **IL-05** | Browser Checkout Companion & UPI QR Pre-Scan Assistant | Emerging UX | P1 — High | Phase 3 | Planned |
| **IL-06** | RBI Account Aggregator (AA) Consent-Driven Spend & Fee Audit | Emerging Infrastructure | P2 — Medium | Phase 4 | Planned |
| **IL-07** | Annual Card Renewal "Keep, Negotiate, or Downgrade" Advisor | Portfolio Intelligence | P1 — High | Phase 2 | Planned |
| **IL-08** | ONDC & Hyperlocal Merchant Offer Overlay | Competitor Discovery | P2 — Medium | Phase 3 | Planned |
| **IL-09** | Family / Household Shared Wallet Optimiser | Unsolved Problem | P2 — Medium | Phase 4 | Planned |
| **IL-10** | Multilingual Voice & Vernacular UPI Assistant (Hindi / Regional) | Accessibility | P1 — High | Phase 3 | Planned |

---

## 2. Detailed Innovation Specifications (10-Point Evaluation)

### IL-01: Gift Card & Voucher Multiplier Arbitrage Engine
1. **Problem being solved:** Millions of Indian consumers miss 3%–12% savings because buying an instant merchant voucher (Amazon Pay, Flipkart, Swiggy, Zomato, Uber) via a card's reward portal (e.g., HDFC SmartBuy/GyFTR, Axis Grab Deals, Amex Reward Multiplier) often yields far more than swiping the card directly—except when merchants block instant bank discounts on gift-balance checkouts.
2. **Target users:** Salaried cardholders, frequent food/grocery/e-commerce buyers, and debit/UPI users accessing discounted brand vouchers (e.g., Magicpin, Woohoo, Amazon Pay).
3. **User experience:** Alongside "Pay Direct with Card X", the Recommendation Results screen shows a clear "Voucher Route" card with step-by-step instructions (e.g., *"Buy ₹5,000 Swiggy voucher via SmartBuy → Earn 5X points + 2% voucher discount"*) and explicitly warns if buying a voucher forfeits a bank instant discount.
4. **Technical feasibility:** High. Modeled deterministically in the `RecommendationEngine` using voucher offer metadata (`offer_type = GIFT_CARD`), explicit non-stacking rules, and redemption lag flags.
5. **Required integrations:** Authorised voucher aggregator APIs (GyFTR/Qwikcilver/Pine Labs) or admin-verified static voucher rate tables.
6. **Financial benefit:** Increases average user savings by ₹800–₹2,500/month for routine spends without opening new credit lines.
7. **Privacy and security implications:** Minimal; no card credentials stored. Users execute voucher purchase directly on the official bank/merchant portal.
8. **Development complexity:** Medium (rule modeling for stacking exclusions & convenience fees on voucher portals).
9. **Testing requirements:** Unit tests verifying non-double-counting, voucher convenience fees + 18% GST deduction, and instant-discount vs voucher-arbitrage ranking.
10. **Priority and implementation phase:** **P0 (High)** — Gift-card offer type already supported in core engine; full 2-hop portal arbitrage scheduled for **Phase 2**.

---

### IL-02: Zero-Credential Cryptic Merchant Descriptor & Hidden Fee Decoder
1. **Problem being solved:** Indian bank and card statements contain cryptic merchant descriptors (e.g., `ASSPL*BLR` for Amazon Seller Services, `RAZ*SWIGGY`, `PP*ZOMATO`) and buried charges (1%–2% fuel surcharge, dynamic currency conversion markup, rent-payment convenience fee + 18% GST, EMI processing fees). Users cannot easily tell if they were overcharged or missed rewards due to wrong MCC classification.
2. **Target users:** All credit card, debit card, and UPI users auditing monthly expenses without wanting to hand over email passwords (a major CRED user complaint).
3. **User experience:** Users paste transaction lines or upload a redacted CSV/PDF statement client-side; SmartCard decodes raw descriptors into clean merchant names, flags hidden fees/surcharges/GST, and feeds verified historical losses into the Missed Savings Detector.
4. **Technical feasibility:** High. Deterministic regex + fuzzy merchant alias table (`merchants.aliases`) + MCC heuristic mapping, paired with optional local OCR/PDF parsing.
5. **Required integrations:** None for pasted text/CSV; optional client-side PDF.js / Python `pypdf` parser with zero server persistence unless user consents.
6. **Financial benefit:** Helps users recover wrongly levied fuel/DCC surcharges (₹200–₹1,500/year) and spot recurring hidden fees immediately.
7. **Privacy and security implications:** **Critical advantage:** Zero email OAuth scraping and zero bank password storage. Statements are processed ephemerally in-memory or encrypted per DPDP consent, with card numbers masked before parsing.
8. **Development complexity:** Medium (building high-precision Indian gateway descriptor dictionary: Razorpay, PayU, Cashfree, BillDesk, CCAvenue prefixes).
9. **Testing requirements:** Regression fixtures of anonymised Indian gateway strings, GST extraction accuracy tests, PII redaction verification tests.
10. **Priority and implementation phase:** **P0 (High)** — **Phase 2**.

---

### IL-03: Multi-Method Split-Payment Optimiser (Cap-Splitting)
1. **Problem being solved:** Large purchases (₹40,000 laptop, ₹80,000 travel booking) routinely hit a single offer's monthly/per-transaction cap (e.g., max ₹1,500 discount on Card A) when paying all at once, leaving money on the table.
2. **Target users:** Electronics buyers, wedding/home-appliance shoppers, travel bookers, and small-business owners.
3. **User experience:** For amounts exceeding an offer's cap threshold, SmartCard shows an optional "Smart Split Strategy" tab (e.g., *"Use Amazon Pay Balance ₹15,000 funded via Card A + remaining ₹25,000 via Card B instant discount where merchant supports partial wallet + card checkout"*), clearly stating whether the merchant allows split tender.
4. **Technical feasibility:** Medium. Knapsack/capped marginal utility solver over user payment methods + merchant split-tender rules.
5. **Required integrations:** Merchant checkout policy matrix (which merchants permit Gift Balance + Card or Multi-card payments).
6. **Financial benefit:** Unlocks ₹1,000–₹5,000 extra savings on high-ticket purchases.
7. **Privacy and security implications:** Low risk (pure pre-purchase math). Must strictly warn users not to violate merchant single-account promo terms.
8. **Development complexity:** Medium-High (combinatorial solver + strict merchant split-support guardrails so we never advise impossible splits).
9. **Testing requirements:** Deterministic solver unit tests validating cap boundaries, split feasibility flags, and zero double-counting.
10. **Priority and implementation phase:** **P1 (High)** — **Phase 2**.

---

### IL-04: "Buy Now vs Wait" Sale Cycle & Cap-Reset Predictor
1. **Problem being solved:** A user checking a ₹35,000 phone purchase on the 29th of the month may have exhausted their monthly cashback cap or be 48 hours away from a recurring weekend bank promo or Republic Day/Festive sale.
2. **Target users:** Planned discretionary shoppers (electronics, fashion, flights, appliances).
3. **User experience:** Displays a "Timing Confidence" insight banner alongside the payment recommendation: *"If this isn't urgent, waiting 2 days resets your ₹1,000 monthly cashback cap on HDFC Millennia, increasing net savings from ₹350 to ₹1,000."*
4. **Technical feasibility:** High for monthly cap resets (deterministic calendar math against tracked monthly spend); Medium for recurring merchant/bank sale calendars.
5. **Required integrations:** Internal offer seasonality database + user's tracked monthly benefit cap usage.
6. **Financial benefit:** Prevents premature cap-exhausted spends; can boost savings by 2x–4x on discretionary items.
7. **Privacy and security implications:** Low; uses user's own spend aggregates stored under DPDP consent.
8. **Development complexity:** Medium.
9. **Testing requirements:** Date-boundary unit tests across month-end rollovers, timezone IST handling, and non-guaranteed forecast disclaimers.
10. **Priority and implementation phase:** **P1 (High)** — **Phase 3**.

---

### IL-05: Browser Checkout Companion & UPI QR Pre-Scan Assistant
1. **Problem being solved:** Opening a separate app during a timed 5-minute e-commerce checkout or standing at a retail billing counter creates friction; consumers revert to muscle memory and lose savings.
2. **Target users:** Online shoppers (desktop browser) and offline UPI/card retail shoppers.
3. **User experience:** Lightweight PWA share-target / browser extension detects merchant + cart total locally (zero keylogging/card reading) and pops a single subtle badge: *"Use ICICI Amazon Pay → Save ₹500 net"*. For offline retail, quick-scan QR merchant lookup suggests RuPay UPI vs Debit vs Cash.
4. **Technical feasibility:** High (Manifest V3 extension + PWA Web Share Target API).
5. **Required integrations:** SmartCard `/api/v1/recommendations/query` endpoint with strict CORS and short-lived scoped tokens.
6. **Financial benefit:** Drives real-world habit capture from <20% pre-check compliance to >75%.
7. **Privacy and security implications:** **Strict permissions:** Extension must ONLY inspect explicit merchant domain + cart amount on user click—never scrape form inputs, card numbers, OTPs, or browsing history.
8. **Development complexity:** Medium.
9. **Testing requirements:** Extension permission audit, domain-matching tests, CSP compliance, zero-PII telemetry audit.
10. **Priority and implementation phase:** **P1 (High)** — **Phase 3**.

---

### IL-06: RBI Account Aggregator (AA) Consent-Driven Spend & Fee Audit
1. **Problem being solved:** Manual transaction logging creates user drop-off, while email/SMS scraping raises serious privacy and reliability concerns.
2. **Target users:** Users seeking effortless, RBI-regulated missed-savings detection, annual fee-waiver tracking, and spend analytics.
3. **User experience:** Optional opt-in flow via RBI-licensed Account Aggregator (e.g., Sahamati-compliant FIP/FIU partner) with explicit granular consent duration, data-type scope, and 1-click revocation in Privacy & Security Settings.
4. **Technical feasibility:** Medium (requires licensed TSP/FIU partnership in production; clearly marked unavailable/simulated without licensed FIU credentials).
5. **Required integrations:** RBI AA Framework APIs (Finvu / OneMoney / CAMSfinserv via licensed FIU).
6. **Financial benefit:** Automates 100% of Missed Savings detection and fee-waiver alerts.
7. **Privacy and security implications:** Highest sensitivity. Requires end-to-end encrypted AA payload handling, strict DPDP purpose limitation, audit logging, and zero unauthorised retention.
8. **Development complexity:** High (regulatory onboarding + ReBIT schema normalisation).
9. **Testing requirements:** Consent-artifact lifecycle tests, revocation purge verification, encrypted payload handling, mock FIU integration suite.
10. **Priority and implementation phase:** **P2 (Medium)** — **Phase 4** (Post-regulatory partnership).

---

### IL-07: Annual Card Renewal "Keep, Negotiate, or Downgrade" Advisor
1. **Problem being solved:** Users pay ₹500–₹12,500+ annual renewal fees purely out of inertia when their actual annual rewards + lounge + offer value is lower than the fee—or miss spending ₹10,000 more to hit a ₹2,00,000 fee waiver!
2. **Target users:** Credit cardholders approaching annual renewal dates.
3. **User experience:** Clean "Annual Net Value" card per method showing `(Cashback + Realised Rewards + Instant Discounts − Annual Fee − GST)` alongside fee-waiver progress bar and objective guidance (*"You are ₹14,200 away from waiving your ₹2,500 renewal fee"* or *"Net annual value is -₹850; consider asking bank for fee waiver or downgrading to a lifetime-free option"* — never pushing affiliate upsells).
4. **Technical feasibility:** High. Uses existing `CardProduct.annual_fee`, `annual_fee_waiver_spend`, and `UserTransaction` data.
5. **Required integrations:** None beyond internal SmartCard database.
6. **Financial benefit:** Saves ₹1,000–₹10,000/year in wasted annual fees + 18% GST on fees.
7. **Privacy and security implications:** Low; uses user-entered wallet metadata and consented transaction logs.
8. **Development complexity:** Low-Medium.
9. **Testing requirements:** Exact arithmetic tests including 18% GST on annual card fees and prorated vs realised annual benefit calculations.
10. **Priority and implementation phase:** **P1 (High)** — **Phase 2** (Core fee-waiver metrics already surfaced in Rewards & Analytics).

---

### IL-08: ONDC & Hyperlocal Merchant Offer Overlay
1. **Problem being solved:** Local restaurants, kirana stores, pharmacies, and ONDC buyer apps (Magicpin, Paytm ONDC, Mystore) frequently run platform-level UPI/RuPay/wallet incentives that differ from direct merchant apps.
2. **Target users:** Urban & Tier-2 daily commuters, diners, and local shoppers (including UPI-only and debit-only consumers).
3. **User experience:** Entering "Lunch ₹600" or a local merchant lets users toggle "Compare ONDC / Aggregator checkout options" to see if paying via UPI/RuPay on an ONDC buyer app beats direct restaurant payment.
4. **Technical feasibility:** Medium. Requires ONDC catalog/offer adapter or curated verified aggregator offer feed.
5. **Required integrations:** Authorised ONDC buyer-app / hyperlocal partner APIs.
6. **Financial benefit:** Saves 10%–25% on high-frequency dining and grocery spends for non-credit-card users.
7. **Privacy and security implications:** Location must remain strictly optional and coarse-grained (city-level unless explicitly permitted).
8. **Development complexity:** Medium.
9. **Testing requirements:** Location-optional fallback tests, aggregator convenience-fee netting tests.
10. **Priority and implementation phase:** **P2 (Medium)** — **Phase 3**.

---

### IL-09: Family / Household Shared Wallet Optimiser
1. **Problem being solved:** In Indian households, one family member may hold an ICICI card, another a HDFC debit card, and another a RuPay UPI account. When making a family purchase (appliances, flight tickets, school fees), households miss combined offers.
2. **Target users:** Families, couples, and shared households.
3. **User experience:** Opt-in "Household Pool" view showing *only* shared card types/banks (e.g., "Spouse's SBI Cashback Card — last 4: 8821") with clear attribution of who needs to approve the transaction, without exposing balances or private transactions.
4. **Technical feasibility:** Medium. Role-scoped sharing of `PaymentMethod` metadata only.
5. **Required integrations:** Internal invite & granular permission ACLs.
6. **Financial benefit:** Doubles/triples eligible offer coverage per household without anyone applying for extra cards.
7. **Privacy and security implications:** High care needed: share ONLY offer-eligibility metadata (`bank`, `card_product`, `nickname`), NEVER share personal transaction history or balances across household members.
8. **Development complexity:** Medium.
9. **Testing requirements:** Strict RBAC isolation tests verifying Member B cannot access Member A's transactions, notifications, or profile PII.
10. **Priority and implementation phase:** **P2 (Medium)** — **Phase 4**.

---

### IL-10: Multilingual Voice & Vernacular UPI Assistant (Hindi & Regional Languages)
1. **Problem being solved:** Hundreds of millions of UPI-first Indians prefer Hindi, Tamil, Telugu, Marathi, or Bengali over financial English jargon ("MDR", "statement credit", "reducing balance EMI").
2. **Target users:** First-time digital earners, Tier-2/Tier-3 UPI and debit users, senior citizens, and students.
3. **User experience:** Plain-language toggle (`English / Hinglish / हिंदी` extensible via `i18n`) inside the Smart Payment Assistant + voice-input shortcut translating financial jargon into simple everyday terms.
4. **Technical feasibility:** High for UI i18n + AI assistant prompt localisation (keeping all numbers deterministically computed by Python engine!).
5. **Required integrations:** Next.js `next-intl` dictionary + Web Speech API (browser-native, optional) + grounding validator ensuring translated numbers match Python output exactly.
6. **Financial benefit:** Expands smart payment optimisation beyond metro English-speaking credit card elites to everyday India.
7. **Privacy and security implications:** If Web Speech or cloud STT is used, require explicit microphone consent and avoid storing raw voice recordings.
8. **Development complexity:** Medium.
9. **Testing requirements:** Grounding integrity tests confirming numeric figures survive translation unaltered; accessibility screen-reader tests.
10. **Priority and implementation phase:** **P1 (High)** — **Phase 3**.
