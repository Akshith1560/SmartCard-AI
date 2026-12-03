# API Documentation — Entry Point

> **Canonical Reconciled Endpoint Catalog (`126` Paths / `142` HTTP Operations):** [API.md](API.md)  
> **Runtime Source of Truth:** `backend/app/api/v1/endpoints/*.py` (`19` router modules) & live FastAPI OpenAPI schema at `/openapi.json`  
> **Reconciled:** 2026-12-03

---

## 1. Primary API Groups (`142` Operations Verified)

| Surface | Route Prefix | Auth Model | Primary Consumers |
|---|---|---|---|
| **Health & Readiness** | `/health`, `/health/ready` | Public | Railway / Cloud Run probes, `/ai-agents` live status |
| **Auth & DPDP Portability** | `/api/v1/auth/*` | Public (login/register) / Bearer (`me`, `export`, `DELETE /me`) | `authStore.ts`, `/auth`, `/onboarding`, `/settings`, `/settings/privacy` |
| **Wallet (`last4` only)** | `/api/v1/payment-methods/*`, `/api/v1/banks`, `/api/v1/card-products` | Bearer (`payment-methods`), Public (catalog) | `walletStore.ts`, `/wallet`, `/wallet/add` |
| **Recommendation & EMI** | `/api/v1/recommendations/*` (`/query`, `/emi-compare`, history) | Optional Bearer (queries) / Owner Bearer (history) | `/analyse`, `/analyse/[id]`, `/emi`, `/recommendations` |
| **Offers, Rewards, Analytics, Learn** | `/api/v1/{offers,rewards,analytics,education}/*` | Public / Owner Bearer | `/offers`, `/rewards`, `/analytics`, `/learn` |
| **Innovation Lab & Admin** | `/api/v1/innovation/*`, `/api/v1/admin/*` | Bearer (atomic upvotes via `innovation_proposal_votes`), Admin Bearer (`/admin/*`) | `/innovation-lab`, `/admin` |
| **AI Router, 10 Agents, Provenance** | `/api/v1/ecosystem-ai/*` (`17` routes) | Public / Bearer / Admin Bearer | `/ai-agents`, `/admin` |
| **Intelligence Labs 71–134** | `/api/v1/intelligence/*`, `/api/v1/trust/*`, `/api/v1/ecosystem/*`, `/api/v1/nextgen/*` | Public / Bearer / `X-SmartCard-Key` / Admin | `/checkout-lab`, `/financial-lab`, `/trust`, `/ecosystem`, `/records-safety`, `/price-intel`, `/platform-studio` |

---

## 2. Verification & Client Sync

- Verify OpenAPI parity directly against `frontend/src/lib/api/endpoints.ts` and `docs/API.md` (`126` paths, `142` operations checked `2026-12-03`, `0` unlisted paths).
- Synthetic example: `POST /api/v1/recommendations/query` with `{"amount": 1000, "merchant_name": "Example Merchant"}` returns computed deterministic options ordered by `net_benefit` — always inspect returned `confidence_level` and `calculation_steps` rather than assuming static savings.
- Enforce TLS, short-lived JWT Bearer auth, redacted request logs, and explicit handling of `400/401/403/422/429/5xx` responses (`allow_fallback=False`, `loadError`, etc.).
