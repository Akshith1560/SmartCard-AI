# Context-aware assistant

Current catalog reads occur on each relevant financial question, with stored verification dates and links. No issuer crawl or independent live verification. Calculations remain deterministic; explicit amounts and prior user turns determine purchase intent. No invented example spend. The chat sends at most eight prior messages.

Public educational lookup is opt-in, fixed-host Wikimedia Action API, current question only, no wallet/history. Sensitive, financial, freshness-sensitive and unsafe queries are excluded; public excerpts attributed to Wikipedia (CC BY-SA). Requests are bounded, process-throttled and cached for five minutes. Follow https://www.mediawiki.org/wiki/API:Etiquette and https://www.mediawiki.org/wiki/Wikimedia_APIs/Access_policy. This is not unrestricted search or real-time market/news data.

Connected model use is separately opt-in, disabled by default (ASSISTANT_ENABLE_GENERATIVE=false), uses existing provider router without cross-provider fallback. Enable only after confirming allowance and billing controls; this is not a hard cost cap. No private wallet/history sent. No new migration, scheduled polling, infrastructure or automatic paid requests. Existing hosting resource usage remains possible.

Tests mock external calls. Verify live retrieval and visual rendering before claiming production readiness.

## Product selection vs payment optimization

Product-selection intent takes precedence over payment parsing unless explicit payment-method cues are present. General product categories receive selection criteria and optional manufacturer catalog links when search is unavailable. No hardcoded prices are presented as current. No seeded product or price history is promoted to a live quote. Shopping replies never execute the payment engine or persist purchase recommendations. The UI formats a safe Markdown emphasis subset using React text, without rendering arbitrary HTML.

## Optional shopping search

SerpApi Google Shopping adapter (https://serpapi.com/shopping-results) uses fixed non-sensitive product categories and INR budget, an opt-in checkbox and a bounded five-minute process cache. Enable only after authorized provider setup and quota review. Set ASSISTANT_SHOPPING_SEARCH_ENABLED=true, SERPAPI_API_KEY and ASSISTANT_SHOPPING_DAILY_REQUESTS (default 0, max 100 per process per UTC day). This local limit resets on restart and is not a distributed or hard billing cap; set provider-side quota and billing protections before enabling. Search results require INR amounts within budget and allowlisted HTTPS retailer links; no stock or best-product claim. Never persist or display synthetic fixtures as real listings. Missing key, invalid data, rate limit, no matching results or disabled provider fall back to clearly labelled buying guidance. Tests use mocked fixture payloads only. No provider account purchased, no live API call in tests.

## First-party conversational awareness

Identity, supported capabilities, greetings, thanks and identity/privacy questions are handled locally before purchase parsing and public retrieval. Runtime configuration is reflected by `/assistant/capabilities` using non-sensitive flags only; configured does not mean provider-tested. The chat disables connected AI controls when configuration cannot be confirmed. No new model calls, polling, secrets or infrastructure required.

### Assistant-specific provider activation

`ASSISTANT_GENERATIVE_PROVIDER=google` selects Gemini only for this assistant without altering the global AI_PROVIDER. Set `ASSISTANT_ENABLE_GENERATIVE=true` and a positive `ASSISTANT_GENERATIVE_DAILY_REQUESTS` to enable opt-in generation. The per-process counter limits assistant requests (not provider attempts or tokens); it resets on restart and is not a hard monetary cap. Provider-side billing controls remain necessary. No automatically triggered generation; only explicitly opted-in safe public questions are sent.
