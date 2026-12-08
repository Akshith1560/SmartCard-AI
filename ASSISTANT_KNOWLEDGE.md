# Context-aware assistant

Current catalog reads occur on each relevant financial question, with stored verification dates and links. No issuer crawl or independent live verification. Calculations remain deterministic; explicit amounts and prior user turns determine purchase intent. No invented example spend. The chat sends at most eight prior messages.

Public educational lookup is opt-in, fixed-host Wikimedia Action API, current question only, no wallet/history. Sensitive, financial, freshness-sensitive and unsafe queries are excluded; public excerpts attributed to Wikipedia (CC BY-SA). Requests are bounded, process-throttled and cached for five minutes. Follow https://www.mediawiki.org/wiki/API:Etiquette and https://www.mediawiki.org/wiki/Wikimedia_APIs/Access_policy. This is not unrestricted search or real-time market/news data.

Connected model use is separately opt-in, disabled by default (ASSISTANT_ENABLE_GENERATIVE=false), uses existing provider router without cross-provider fallback. Enable only after confirming allowance and billing controls; this is not a hard cost cap. No private wallet/history sent. No new migration, scheduled polling, infrastructure or automatic paid requests. Existing hosting resource usage remains possible.

Tests mock external calls. Verify live retrieval and visual rendering before claiming production readiness.

## Product selection vs payment optimization

Product-selection intent takes precedence over payment parsing unless explicit payment-method cues are present. General product categories receive selection criteria; smartphone questions can use a small manufacturer-reference shortlist checked 2026-12-08, with explicitly dated/reference prices and no stock or current-best claim. Price pages may be stale: no live product search provider is configured. No seeded product or price history is promoted to a live quote. Shopping replies never execute the payment engine or persist purchase recommendations. The UI formats a safe Markdown emphasis subset using React text, without rendering arbitrary HTML.
