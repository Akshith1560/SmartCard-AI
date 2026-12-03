# AI architecture
Canonical detail: [AI_AGENTS.md](AI_AGENTS.md). Source: backend/app/services/ai/router.py, agents.py, assistant.py and endpoints/ai_ecosystem.py.
## Trust boundary
User text -> validated request -> deterministic recommendation engine -> structured facts -> optional model explanation -> response validation. Never let model output write financial terms or change rankings without deterministic validation. Mock/local fallback must be marked; no live provider claim when unconfigured.
## Provider policy
Use configured permitted providers, server-side secrets, timeouts, retry limits, cost caps and redacted telemetry. No credentials, full card data or unnecessary personal records in prompts. Treat source text and model output as untrusted; no autonomous payments or external actions.
## Verification
Test provider unavailable, malformed output, injection-like source text, contradictory amounts, latency/cost and provenance. Record actual configured provider and response mode without leaking keys. Provider availability and quotas are not established by this document.
