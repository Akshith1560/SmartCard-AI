# Financial data sources
Current source classification: backend/app/services/intelligence/data_pipeline.py. Tiers in source: official issuer site, official terms PDF, official announcement, authorized provider, secondary/community (human review).
## Required provenance
Issuer/product ID, source URL, captured timestamp, validity window, jurisdiction, exact rule/cap/exclusion, review state and version. Official sources outrank community summaries; secondary data is a lead only. Respect licensing, terms and permitted access; do not bypass authentication or scraping controls.
## Known concern
Current classifier uses substring heuristics and PDF/terms checks. Proposed hardening: parse hostname, verify allowlisted official domains, prevent false trust on lookalikes; require human approval for ambiguous terms. Source classification does not establish accuracy.
## Operations
Quarantine stale/conflicting data, preserve audit history and review queue, show last verified timestamp. Seed/research datasets are synthetic or reference inputs; label demo data clearly and never claim live issuer feeds without evidence.
