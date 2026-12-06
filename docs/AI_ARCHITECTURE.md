# AI Architecture & Guardrails (`AI_ARCHITECTURE.md`)

> **Detailed Reference:** [AI_AGENTS.md](AI_AGENTS.md)  
> **Source Anchors:** `backend/app/services/ai/{router,agents,assistant}.py`, `backend/app/api/v1/endpoints/ai_ecosystem.py`, `frontend/src/app/ai-agents/page.tsx`  
> **Reconciled:** 2026-12-03

---

## 1. Trust Boundary & Deterministic Authority

```text
User query + wallet context
  -> Pydantic validation & amount gate (400 if amount required & missing)
  -> Deterministic RecommendationEngine / intelligence tools (Decimal facts)
  -> inspect_and_redact_pii() [9 PII categories masked; INR amounts preserved]
  -> Multi-Model Router (LOW / MEDIUM / HIGH, retry=2, configurable timeout SLA)
  -> verify_numeric_grounding() [rejects ungrounded/hallucinated INR figures]
  -> Persistent AIModelInvocation telemetry row + grounded UI explanation
```

1. **AI Never Computes Authoritative Money Math:** LLMs formulate natural-language summaries, classifications, and research notes around deterministic `Decimal` tool outputs. Any candidate output citing an INR amount absent from `grounded_facts` fails `verify_numeric_grounding()`.
2. **Honest Provider Readiness (`router.py` & `/ai-agents`):**
   - `mock` (`smartcard-grounded-v1`) is labeled **Deterministic Adapter (Non-AI Fallback)**.
   - External generative providers (`google`, `openai`, `ollama`) dynamically probe server-side credentials without exposing secrets. On unset keys they report `MISSING_API_KEY` and render **`Configuration Required`** badges in the UI (`"Missing API key on backend server — deterministic fallback remains active."`).
   - Passing `allow_fallback=False` forces explicit error propagation (`401/403`, `429`, `timeout`, `MISSING_API_KEY`) rather than hiding failures behind `mock`.

---

## 2. Privacy, Timeout & Verification Posture

- **9-Class Pre-Inference PII Redaction (`inspect_and_redact_pii`):** Masks bank accounts, 12–19 digit PANs (single run or space/dash-grouped, incl. 15-digit Amex; `tests/test_card_number_safety.py`), IFSC codes, UPI handles, emails, phone numbers, transaction/UTR refs, address cues, and name cues while preserving `₹`/`Rs.`/`INR` amounts.
- **Verified in `test_ai_ecosystem_and_provenance.py` (`7/7` tests):** Covers PII masking, `MISSING_API_KEY` truth, fallback chain, all 10 agents, missing-amount `400`, provenance review queue, and `/live-status` + `/parse-query`.
- **Untested Runtime Quotas:** External vendor latency, rate limits, and paid token spend depend entirely on server-configured credentials (`GEMINI_API_KEY` / `OPENAI_API_KEY`) not provisioned by this repo.
