# Visual Acceptance Criteria

> **Status:** Active QA Rubric — Checklists run against local & production builds (`320px`, `390px`, `768px`, `1440px`)  
> **Related Docs:** [ACCESSIBILITY.md](ACCESSIBILITY.md) · [TESTING_AND_QUALITY.md](TESTING_AND_QUALITY.md)  
> **Reconciled:** 2026-12-03

| Gate | Pass Condition | Primary Verification Routes |
|---|---|---|
| **Light & Dark Polarity** | Text, icons, rupee totals, and focus outlines remain high-contrast (`>= 4.5:1` body, `>= 3:1` large/UI) on `#F2F2F7`/`#FFFFFF` and `#0B0B0D`/`#1C1C1E`; zero unintended white glare in dark mode | `/`, `/dashboard`, `/wallet`, `/analyse`, `/ai-agents`, `/settings` |
| **Liquid Glass & Fallbacks** | Controls show crisp rim highlight & refraction where supported without obscuring readable labels; `reduced-transparency` and `high-contrast` switches render clean opaque borders without `backdrop-filter` | `/wallet`, `/price-intel`, `/settings`, top `AppShell` header & `LiveActivityCapsule` |
| **Responsive Geometry (`320px–1440px`)** | `document.documentElement.scrollWidth <= window.innerWidth` across `320×720`, `390×844`, `768×1024`, `1440×900`; segmented bars scroll/wrap horizontally inside bounds without clipping primary CTAs | All `30` routes, especially `/wallet`, `/ai-agents`, `/innovation-lab`, `/checkout-lab` |
| **Motion & Spatial 3D** | `SpatialCardCanvas` renders WebGL2 3D geometry cleanly (`High`/`Balanced`), falls back seamlessly to `WalletArtwork` when `Off` or unsupported, pauses RAF offscreen/hidden, and freezes idle oscillation under `prefers-reduced-motion` | `/wallet`, `/settings` |
| **Honest States & Fallbacks** | Loading skeletons, empty states, network errors (`Wallet unavailable`), unconfigured AI providers (`"Configuration Required"` / `MISSING_API_KEY`), unconfirmed offer stacking (`combined_net_savings: null`), and demo fallbacks (`demoFallback.ts`) are unmistakably distinguished | `/wallet`, `/ai-agents`, `/dashboard`, `/checkout-lab` |
| **Keyboard & Focus** | All interactive buttons, spatial camera canvas (`Arrow`/`Enter`/`Home`), segmented tabs, and drawers are keyboard-operable with visible `.focus-ring`; `Sheet` restores focus/closes cleanly on `Escape` | `/wallet`, `/settings`, `AppShell` navigation |

> *Engineering Rule:* Visual polish alone never proves correctness — financial figures must still pass deterministic `pytest` assertions against `Decimal` rules.
