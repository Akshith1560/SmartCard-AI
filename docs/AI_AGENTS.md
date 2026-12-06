# SmartCard AI — Multi-Model AI Router & 10-Agent Architecture

> **Source Code:** [`backend/app/services/ai/router.py`](../backend/app/services/ai/router.py) · [`backend/app/services/ai/agents.py`](../backend/app/services/ai/agents.py) · [`backend/app/api/v1/endpoints/ai_ecosystem.py`](../backend/app/api/v1/endpoints/ai_ecosystem.py)

---

## 1. Core Architectural Principle

**Deterministic Money Math First:**  
Every rupee calculation (`net_benefit`, `final_payable_amount`, caps, GST, fuel surcharge, EMI interest) executes strictly inside [`RecommendationEngine`](../backend/app/services/recommendation/engine.py) using Python `Decimal` (`ROUND_HALF_UP`). AI agents and language models are strictly banned from inventing numbers or altering computed rupee values.

## 2. Multi-Model AI Router

- **Supported Providers:** `mock` (zero-cost deterministic grounded adapter), `google` (Google Gemini via REST / `google-genai`), `openai` (OpenAI Chat Completions), `ollama` (optional self-hosted runtime).
- **Complexity Routing:** Tasks declare `LOW`, `MEDIUM`, or `HIGH` complexity; the router picks enabled models matching tier & priority in `ai_model_configs`.
- **Automatic Fallback Chain:** If a preferred cloud provider has no authorized API key, times out, fails, or alters any INR figure outside grounded engine facts (`verify_numeric_grounding()`), execution falls back safely to the next candidate ending at `mock:smartcard-grounded-v1`.
- **PII Redaction Gate:** Before any prompt leaves the host (`redact_pii()`), PAN digits, UPI handles, emails, and Indian mobile numbers are masked automatically.
- **Telemetry Persistence:** Every routed invocation writes `{agent_name, provider, model_id, model_version, fallback_used, fallback_reason, latency_ms, quality_score, grounding_verified, pii_redacted}` to `ai_model_invocations`.

## 3. Specialized 10-Agent Roster

| # | Agent Identifier | Complexity | Controlled Tools |
|---|---|---|---|
| 1 | `financial_research` | HIGH | `source_tier_classifier`, `review_queue_enqueue`, `catalog_lookup` |
| 2 | `card_extraction` | MEDIUM | `regex_card_parser`, `card_schema_validator` |
| 3 | `reward_verification` | LOW | `recommendation_engine.calculate_for_purchase`, `decimal_invariant_check` |
| 4 | `eligibility_analysis` | LOW | `minor_gate_check`, `offer_eligibility_filter`, `wallet_inspector` |
| 5 | `offer_verification` | MEDIUM | `offer_freshness_service`, `trust_intel.verify_offer_authenticity` |
| 6 | `recommendation_explanation` | MEDIUM | `recommendation_engine`, `multi_model_router`, `numeric_grounding_verifier` |
| 7 | `data_quality` | LOW | `financial_data_pipeline.audit_catalog_quality` |
| 8 | `customer_assistance` | MEDIUM | `parse_purchase_intent`, `recommendation_engine`, `multi_model_router` |
| 9 | `research_analytics` | HIGH | `anonymized_category_aggregator`, `missed_savings_estimator` |
| 10 | `quality_assurance` | LOW | `monotonic_rank_verifier`, `net_benefit_identity_check` |

## Financial research: provenance and claim verification

- URL origin classification checks HTTPS, parsed host boundaries and known source domains; terms classification requires an issuer origin and an explicit terms/MITC path marker. A PDF or matching text in an unrelated URL is insufficient.
- Existing tier identifiers are retained for compatibility. Merchant origin is not proof of an authorized feed, and official origin is not proof of the claim, document content, freshness or redirect destination.
- The current financial research agent searches the local catalog; it does not fetch submitted source content. Submitted claims therefore remain unverified and are queued for human review even when the origin is classified as official. Do not equate origin classification with live issuer verification.
- Regression tests: `backend/tests/test_source_provenance.py`. No provider connectivity or deployment success is inferred from this change.
