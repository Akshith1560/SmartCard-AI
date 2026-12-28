# Cross-device release testing

Production Next.js builds run under Chromium, Firefox and WebKit on Ubuntu, with 10 representative viewport profiles. Each profile checks 16 routes, document HTTP status, uncaught exceptions, document-level overflow, and selected chat/segmented-control keyboard and scrolling behavior. Each run saves route timing/approximate LCP and layout-shift sum where supported, plus selected screenshots.

Backend requests are intercepted with synthetic fixtures and intentional outage responses. This validates isolated UI states, not real authentication, database latency, or external providers. No real records or secrets are requested. Reduced motion is enabled for deterministic checks. Results do not establish physical iOS/Android hardware behavior, real-world Safari/Edge versions, screen-reader accessibility, network throttling or real-user Core Web Vitals. Browser timing is runner-specific. Review evidence before releasing. Browser installs are CI-only; no runtime dependency, API integration or cloud resource changes.

## Hydration regression

The first Chromium matrix passed 22 of 64 cases; 42 failed with React hydration errors on dark mobile profiles. Firefox passed 32 of 32. WebKit was cancelled before a complete result. Two initial-render hazards were corrected: browser-only reduced-motion state and the theme-dependent navigation glyph. The new test run must pass before release. Physical hardware verification remains separate from browser emulation.
