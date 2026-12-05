# Real-Time Data Pipeline & Ingestion Boundaries

> **Source Anchors:** `backend/app/services/intelligence/data_pipeline.py`, `backend/app/services/offers/ingestion.py`, `backend/app/models/ai_ecosystem.py`, `backend/app/api/v1/endpoints/admin.py`  
> **Reconciled:** 2026-12-03

---

## 1. Current Implemented Ingestion & Freshness Capabilities

- **Expired Offer Sweep (`OfferFreshnessService.mark_expired_offers`):** Automatically flags past-due offers (`valid_until < now`) as `EXPIRED` + `is_active = False` (triggerable via `POST /api/v1/admin/offers/expire-sweep`).
- **Staleness Detection (`STALE_AFTER_DAYS = 14`):** Flags active offers whose `verified_at` is missing or older than 14 days.
- **Duplicate Candidate Check (`find_potential_duplicates`):** Computes token Jaccard overlap (`>= 0.6`) across matching `(bank_id, merchant_id)` offers to catch duplicate campaign ingestion.
- **Catalog Quality Audit & Review Queue (`audit_catalog_quality`, `/api/v1/ecosystem-ai/review-queue`):** Counts missing provenance URLs, missing caps/rates, and stages uncertain entries (`PENDING` -> `APPROVED` / `REJECTED`) by admin reviewers.

---

## 2. Honest Operational Boundaries & Planned Hardening

- **Implemented vs Planned:** Manual/API-driven freshness sweeps, duplicate checks, and review queues are **Implemented & Tested** (`test_ai_ecosystem_and_provenance.py`). Continuous external web-feed polling, Cloud Pub/Sub event ingestion workers, and automated bank feed contracts remain **Planned / Not Active in Production**.
- **Proposed Automated Pipeline Contract:**
  `Authorized source -> bounded HTTP fetch with timeout/backoff -> parsed staging payload -> strict hostname & schema provenance check -> dedupe/conflict detection -> admin approval when ambiguous -> atomic DB publish + cache invalidation -> UI freshness timestamp`.
- **Degradation Rule:** Keep last verified snapshot labeled as stale on upstream timeout; never fabricate live promotional feeds or strip issuer terms/caps silently.
