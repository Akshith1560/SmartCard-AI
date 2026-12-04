# Financial Data Sources & Provenance Governance

> **Source Anchors:** `backend/app/services/intelligence/data_pipeline.py` (`172` lines), `backend/app/services/offers/ingestion.py` (`80` lines), `backend/app/api/v1/endpoints/ai_ecosystem.py`, `frontend/src/app/admin/page.tsx`  
> **Reconciled:** 2026-12-03

---

## 1. Implemented Five-Tier Source Hierarchy (`SOURCE_TIER_HIERARCHY`)

| Tier Constant | Rank | Description |
|---|---:|---|
| `TIER_1_OFFICIAL_BANK` | 1 | Official Bank / Issuer Website (`hdfcbank`, `sbicard`, `icicibank`, `axisbank`, `kotak`, `npci.org.in`, `rbi.org.in`, etc.) |
| `TIER_2_OFFICIAL_TC` | 2 | Official Card Terms & Conditions / MITC PDF (`.pdf`, `terms`, `mitc` cues) |
| `TIER_3_BANK_ANNOUNCEMENT` | 3 | Official Bank Press / Circular Announcement |
| `TIER_4_AUTHORIZED_PROVIDER` | 4 | Authorized Financial / Merchant Provider (`amazon.in`, `flipkart.com`, `swiggy.com`, `zomato.com`, `croma.com`) |
| `TIER_5_SECONDARY` | 5 | Secondary / Community Source (`FinancialDataReviewItem` human review required) |

---

## 2. Required Metadata & Known Hardening Gap

- **Tracked Fields (`CardProduct` / `Offer` via Alembic `9f3c1e7a2b10`):** `source_tier`, `source_url`, `effective_from`, `effective_until`, `verified_at`, `data_confidence_status`, and human review queue rows (`financial_data_review_items`).
- **Identified Hardening Gap (`K-02`):** `FinancialDataPipeline.classify_source_tier()` currently checks substrings (`"terms" in low`, `"hdfcbank" in low`) rather than parsing `urllib.parse.urlparse(url).hostname` against exact suffix/allowlists (which could misclassify lookalike query strings/subdomains). Replacing substring matching with strict `hostname` allowlisting + admin review escalation is a planned security/data hardening upgrade.
- **Seed & Research Honesty:** Initial bank/card catalogs (`app/db/seed.py`) and research CSVs (`research/datasets/`) are curated/synthetic reference fixtures — SmartCard AI does **not** claim live automated bank scraping or unauthorized inbox access.
