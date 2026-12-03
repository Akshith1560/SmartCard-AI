# API documentation — entry point
The existing [API.md](API.md) is the human-readable v1 reference. Runtime truth is FastAPI routes in backend/app/api/v1/endpoints/ and generated OpenAPI at /openapi.json; /docs and /redoc may be exposed only as appropriate to the environment.
## Contract map
- /api/v1/auth: register, login, refresh, me, export, erasure; auth requirements vary.
- /api/v1/payment-methods: authenticated wallet operations; owner-scoped.
- /api/v1/recommendations/query: compare; /emi-compare: compare installment scenarios in adult-eligible flows; history and query detail need ownership review.
- Offers, rewards, analytics, AI and intelligence endpoints: use generated schema for exact paths, verbs and auth.
## Example (synthetic)
POST /api/v1/recommendations/query with JSON amount 1000, merchant_name "Example merchant", category only when valid per current schema. Use actual server validation and compare audit steps, never assume a particular savings response.
## Conventions and verification
Use TLS, short-lived bearer credentials, redact tokens from logs, document 401/403/422/429/5xx per actual behavior. Validate generated OpenAPI against frontend/src/lib/api/endpoints.ts and backend tests. Production URL in old docs is illustrative until deployment verified.
