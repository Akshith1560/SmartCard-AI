# Accessibility Engineering Requirements (`ACCESSIBILITY.md`)

> **Target Standard:** WCAG 2.2 AA as an ongoing engineering benchmark *(not a legal certification)*  
> **Source Anchors:** `frontend/src/styles/globals.css`, `frontend/src/components/layout/{AppShell,Providers}.tsx`, `frontend/src/components/spatial/{SpatialCardCanvas,SpatialWalletStage}.tsx`, `frontend/src/components/ui/{Sheet,Slider,SegmentedControl,Symbol}.tsx`, `frontend/src/app/settings/page.tsx`  
> **Reconciled:** 2026-12-03

---

## 1. Implemented Accessibility Controls

- **Semantic Contrast & Polarity (`globals.css`):**
  - Light (`#1D1D1F` & `#636366` on `#FFFFFF`/`#F2F2F7`) and Dark (`#F5F5F7` & `#98989D` on `#1C1C1E`/`#0B0B0D`) tokens target `>= 4.5:1` body text contrast and `>= 3:1` UI component contrast.
  - Explicit **High-Contrast Mode** (`html.high-contrast` + `@media (prefers-contrast: more)`) increases hairline alphas (`0.14 -> 0.35` light, `0.34 -> 0.70` dark) and boosts secondary text contrast.
- **Reduced Transparency & Reduced Motion (`Providers.tsx`, `/settings`, `SpatialCardCanvas.tsx`):**
  - `html.reduced-transparency` + `@media (prefers-reduced-transparency: reduce)` swap refractive glass for high-legibility solid surfaces across all routes from mount (`Providers.tsx`).
  - Framer Motion `<MotionConfig reducedMotion="user">` + static WebGL2 pose mode disable idle/spring motion for vestibular comfort.
- **Spatial 3D & Touch Ergonomics:**
  - `SpatialCardCanvas` supports full keyboard camera navigation (`Arrow` keys, `Enter`/`Space`/`F` flip, `Home`/`0` reset), clickable DOM camera presets, `role`-free `WalletArtwork` fallback, and keeps authoritative card financial values in DOM (`PaymentMethodCard`).
  - Coarse pointer targets target `>= 44px` (`SegmentedControl`, `Slider` touch wrapper, nav controls).

---

## 2. Core Accessible Flows & Audit Gaps

- **Critical Flows:** `/auth`, `/onboarding`, `/wallet`, `/analyse`, `/offers`, `/settings`, `/settings/privacy`, `/ai-agents` must remain usable across keyboard-only operation, screen readers, 200% zoom, and `320px` viewports without horizontal overflow (`scrollWidth <= innerWidth`).
- **Open Audit Scope:** Automated `axe-core` CI gating and formal manual screen-reader (NVDA / VoiceOver / TalkBack) verification passes remain tracked as open quality gates in [TESTING_AND_QUALITY.md](TESTING_AND_QUALITY.md).
