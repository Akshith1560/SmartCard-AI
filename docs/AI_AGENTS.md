# SmartCard AI — Multi-Model AI Router & 10-Agent Architecture

> **Authoritative Source Code:**  
> - Router & PII Inspector: [`backend/app/services/ai/router.py`](../backend/app/services/ai/router.py)  
> - 10-Agent Orchestrator: [`backend/app/services/ai/agents.py`](../backend/app/services/ai/agents.py)  
> - API Surface: [`backend/app/api/v1/endpoints/ai_ecosystem.py`](../backend/app/api/v1/endpoints/ai_ecosystem.py)  
> - Frontend Hub: [`frontend/src/app/ai-agents/page.tsx`](../frontend/src/app/ai-agents/page.tsx) (`/ai-agents`)  
> **Reconciled:** 2026-12-03

---

## 1. Core Architectural Invariant: Deterministic Money Math First

Every monetary figure (`net_benefit`, `final_payable_amount`, caps, processing/convenience fees, 18% GST, fuel surcharge, and reducing-balance EMI interest) executes strictly in Python `Decimal` (`ROUND_HALF_UP`) inside `RecommendationEngine` and sibling deterministic intelligence services. AI models are an orchestration, classification, and plain-English explanation layer—never the authority for rupee math.

---

## 2. Multi-Model AI Router (`router.py`)

### Provider Matrix & Honest Connectivity Status
Live provider connectivity is checked dynamically without leaking credentials (`GET /api/v1/ecosystem-ai/providers/status?probe=true` and `POST /api/v1/ecosystem-ai/providers/{provider}/verify`):

| Provider Key | Display Label | Generative LLM? | Billing / Runtime Mode | Live Railway Status (`2026-12-03` Probed) |
|---|---|---|---|---|
| `mock` | Deterministic Adapter | **No (`is_generative_ai: false`, fallback adapter)** | Zero-cost local Python rules (`smartcard-grounded-v1`) | `OPERATIONAL` |
| `google` | Google Gemini | Yes (`gemini-3.5-flash-lite`, `gemini-4-hydrogen`, `gemini-4-neon`) | Gemini Free / PAYG (`GEMINI_API_KEY` or `GOOGLE_AI_API_KEY`) | **`MISSING_API_KEY`** (UI shows `Configuration Required` badge until key set in Railway backend env) |
| `openai` | OpenAI | Yes (`gpt-4o-mini`) | OpenAI PAYG (`OPENAI_API_KEY`) | **`MISSING_API_KEY`** (UI shows `Configuration Required` badge until key set in Railway backend env) |
| `ollama` | Ollama (Self-Hosted) | Yes (e.g. `llama3.2` — disabled by default in `seed.py`) | Zero-cost self-hosted `/api/chat` + `/api/tags` (`OLLAMA_BASE_URL`) | **`UNAVAILABLE`** (not reachable at default `http://localhost:11434`) |

### Routing Policy, Retries, Timeouts & Fallback Rules
- **Complexity Tiers (`COMPLEXITY_ORDER`):** `LOW (1)`, `MEDIUM (2)`, `HIGH (3)` resolved from `ai_model_configs` rows by tier and ascending `priority`, with optional per-call overrides (`complexity_override`, `selected_model_id`, `timeout_ms_override` in `500..30000` ms).
- **Explicit No-Fallback Semantics:** Setting `allow_fallback=False` stops immediately on missing credentials (`MISSING_API_KEY`), HTTP `401/403` (`AUTHENTICATION_FAILED`), `429` (`RATE_LIMITED`), timeout, or `verify_numeric_grounding()` violation and records `success=False` + `error_category` instead of silently substituting `mock`.
- **Retries:** Up to `2` attempts per external HTTP candidate on transient errors before moving down the fallback chain.

---

## 3. PII Redaction & Numeric Grounding Safety Gates

### `inspect_and_redact_pii(text)` (9 Masking Rules Preserving INR Values)
Before any external model call (and available interactively via `POST /api/v1/ecosystem-ai/route-preview` and `parse-query`), the router masks:
1. Bank account numbers -> `[REDACTED-ACCOUNT]`
2. 12–19 digit card/PAN sequences, as one run or grouped by single spaces/dashes (incl. 15-digit Amex 4-6-5 and 19-digit cards) -> `[REDACTED-CARD-DIGITS]` (shared detector `app/core/pii.py`; covered by `tests/test_card_number_safety.py`)
3. IFSC codes (`[A-Z]{4}0[A-Z0-9]{6}`) -> `[REDACTED-IFSC]`
4. UPI handles (`*@okhdfcbank`, `*@okicici`, `*@ybl`, etc.) -> `[REDACTED-UPI]`
5. Email addresses -> `[REDACTED-EMAIL]`
6. Indian mobile numbers -> `[REDACTED-PHONE]`
7. Transaction/UTR/RRN/Order IDs -> `[REDACTED-TXN-REF]`
8. Street/flat/PIN address cues -> `[REDACTED-ADDRESS]`
9. Explicit person-name cues (`my name is ...`, `name: ...`, `cardholder: ...`) -> `[REDACTED-NAME]`

*Crucially, monetary amounts prefixed with `₹`, `Rs.`, or `INR` are deliberately **preserved** so payment queries such as `₹25,000` remain analyzable.*

### Numeric Invariant Check (`verify_numeric_grounding`)
`extract_inr_figures()` parses all rupee values cited in any candidate LLM response (`Candidate`) and asserts `cited.issubset(allowed)` relative to deterministic `grounded_facts`. Any hallucinated INR number triggers grounding failure/fallback.

---

## 4. Synchronized Query Parser & Live Telemetry

- **Live Engine Health (`GET /api/v1/ecosystem-ai/live-status`):** Reports live `SELECT 1` DB latency, `enabled_models_count` (`5` enabled by default out of `6` seeded configs), `agents_ready_count` (`10`), external configured vs operational counts, `total_logged_invocations`, and `last_successful_invocation`.
- **Query-to-Form Sync (`POST /api/v1/ecosystem-ai/parse-query` + `extract_query_context()`):** Automatically extracts `amount`, `merchant_name`, `category_code`, `warnings`, `missing_fields`, `pii_detected`, and `redacted_preview` into `/ai-agents` controls (respecting manual user overrides).
- **Persistent Telemetry (`ai_model_invocations` via Alembic `b9c4e1a27d03`):** Every agent execution records `{agent_name, task_complexity, provider, requested_provider, model_id, model_version, fallback_used, fallback_reason, success, error_category, latency_ms, prompt_tokens, completion_tokens, total_tokens, quality_score, grounding_verified, pii_redacted, tools_executed, summary, created_at}` and supports search, multi-facet filtering, sorting, and pagination at `GET /api/v1/ecosystem-ai/invocations`.

---

## 5. Specialized 10-Agent Roster (`AGENT_CATALOG` in `agents.py`)

| # | `name` | Complexity | Amount Required? | Controlled Deterministic Tools | Output Contract Summary |
|---:|---|---|---|---|---|
| 1 | `financial_research` | `HIGH` | Optional | `catalog_lookup`, `source_tier_classifier`, `freshness_checker`, `review_queue_enqueue` | `{source_tier, trusted_primary, freshness_status, unverified_claim_detected, staged_review_id, evidence}` |
| 2 | `card_extraction` | `MEDIUM` | Optional | `structured_card_parser`, `card_schema_validator` | 11-field card extraction `{extracted_fields, missing_fields, source_reference, confidence_status}` |
| 3 | `reward_verification` | `LOW` | **Yes (`400` if missing)** | `recommendation_engine.calculate_for_purchase`, `cap_and_tax_auditor` | `{verified, top_rail, net_benefit_inr, final_payable_inr, calculation_breakdown, cap_conditions}` |
| 4 | `eligibility_analysis` | `LOW` | **Yes (`400` if missing)** | `merchant_acceptance_lookup`, `minor_gate_check`, `offer_eligibility_filter`, `wallet_inspector` | `{eligible_options, merchant_rails, excluded_offers, safety_notices}` |
| 5 | `offer_verification` | `MEDIUM` | Optional | `offer_freshness_service`, `duplicate_detector`, `trust_intel.verify_offer_authenticity` | `{sampled_active_offers, verified_count, expired_active_count, duplicate_groups, flagged_samples}` |
| 6 | `recommendation_explanation` | `MEDIUM` | **Yes (`400` if missing)** | `recommendation_engine`, `multi_model_router`, `numeric_grounding_verifier` | `{rail_label, steps, assumptions, limitations, source_attribution}` |
| 7 | `data_quality` | `LOW` | Optional | `financial_data_pipeline.audit_catalog_quality`, `deep_catalog_integrity_scan` | `{health_score_pct, missing_provenance_cards, missing_caps_or_rates, duplicate_records, action_items}` |
| 8 | `customer_assistance` | `MEDIUM` | Optional | `parse_purchase_intent`, `pii_redactor`, `recommendation_engine`, `multi_model_router` | `{intent, parsed_amount_inr, parsed_merchant, clarification_needed, top_rail, net_benefit_inr}` |
| 9 | `research_analytics` | `HIGH` | Optional | `anonymized_category_aggregator`, `card_catalog_benchmark`, `bigquery_schema_formatter` | `{pii_stripped, category_distribution, merchant_insights, bigquery_table_schema, sample_export_rows}` |
| 10 | `quality_assurance` | `LOW` | **Yes (`400` if missing)** | `monotonic_rank_verifier`, `net_benefit_identity_check`, `expiry_and_source_auditor` | `{passed, monotonic_net_benefit_ranking, accounting_identity_verified, expired_offers_excluded, schema_valid}` |

Every agent run returns structured `tool_trace`, `source_references`, `validation_checks`, `warnings`, `structured_output`, `narrative`, and `routing_metadata` inspectable on `/ai-agents` with AbortController cancellation support.

---

## 6. Financial research: provenance and claim verification

- URL origin classification checks HTTPS, parsed host boundaries and known source domains; terms classification requires an issuer origin and an explicit terms/MITC path marker. A PDF or matching text in an unrelated URL is insufficient.
- Existing tier identifiers are retained for compatibility. Merchant origin is not proof of an authorized feed, and official origin is not proof of the claim, document content, freshness or redirect destination.
- The current financial research agent searches the local catalog; it does not fetch submitted source content. Submitted claims therefore remain unverified and are queued for human review even when the origin is classified as official. Do not equate origin classification with live issuer verification.
- Regression tests: `backend/tests/test_source_provenance.py`. No provider connectivity or deployment success is inferred from this change.
