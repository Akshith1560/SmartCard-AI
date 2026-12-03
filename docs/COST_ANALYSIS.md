# Cost analysis
Reference [COST_AND_TOOLS.md](COST_AND_TOOLS.md); current provider prices and usage have not been independently checked.
## Model (monthly)
Total = compute + database/storage/backups + network/egress + logging + AI usage + approved data feeds + payment-provider fees (if applicable) + operational overhead. Use actual invoices/quotes and regional pricing.
| Driver | Measurement | Control |
|---|---|---|
| API/web | requests, CPU seconds, memory | autoscaling limits, caching |
| Database | instance hours, GB, I/O | indexes, retention, pooling |
| AI | input/output tokens, calls | deterministic first, quotas, fallback |
| Data | feed contract and fetches | authorized sources, dedupe |
| Payment | approved fee per transaction | informational redirect until approved |
## Pilot worksheet
Use synthetic traffic assumptions, e.g. 1000 sessions x 3 API calls = 3000 calls; multiply by measured resource unit cost. No guaranteed free tier or free unlimited LLM access. Set budget alerts, hard quotas where supported and an incident plan for cost spikes.
