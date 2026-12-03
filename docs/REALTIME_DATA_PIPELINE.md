# Real-time data pipeline
Current anchors: backend/app/services/intelligence/data_pipeline.py, backend/app/services/offers/ingestion.py, backend/app/models/ai_ecosystem.py. Source-backed ingestion/review code exists; continuous live scheduler and feed availability are not verified.
## Proposed flow
Authorized source -> fetch with timeout/backoff -> parse into versioned staging -> schema/provenance validation -> dedupe and compare -> human review when uncertain -> publish atomic version -> cache invalidate -> expose freshness.
## Reliability
Idempotency key source + rule + version, bounded retries, dead-letter/review queue, job metrics and lag alerts. Keep last verified snapshot on outage and label it stale; never fabricate updates. Respect source licensing and rate limits.
## Acceptance
Replay duplicate event, source timeout, malformed data, terms change, expired offer, conflicting source and rollback. Record ingestion timestamp, verification timestamp and effective validity separately.
