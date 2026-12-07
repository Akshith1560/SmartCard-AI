# Apple-Inspired Design Specification

> **Consolidated Engineering Deep Dive:** [APPLE_DESIGN_AND_GLASS_SYSTEM.md](APPLE_DESIGN_AND_GLASS_SYSTEM.md)  
> **Companion Specs:** [DESIGN_TOKENS.json](DESIGN_TOKENS.json) · [LIQUID_GLASS_SPEC.md](LIQUID_GLASS_SPEC.md) · [SPATIAL_3D_ENGINE.md](SPATIAL_3D_ENGINE.md) · [MOTION_SYSTEM.md](MOTION_SYSTEM.md) · [SF_SYMBOLS_SPEC.md](SF_SYMBOLS_SPEC.md) · [INTERACTION_PHYSICS.md](INTERACTION_PHYSICS.md) · [VISUAL_ACCEPTANCE_CRITERIA.md](VISUAL_ACCEPTANCE_CRITERIA.md)  
> **Reconciled:** 2026-12-03

---

## 1. Design Direction & Honest Platform Boundary

SmartCard AI applies an **Apple HIG-inspired, cross-platform visual language**: clear typographic hierarchy, grouped light canvas (`#F2F2F7`) vs anti-halation OLED dark canvas (`#0B0B0D`), hairline separation, spring-calibrated micro-interactions, refractive glass reserved for controls/navigation, and interactive WebGL2 spatial card presentation.

**Legal & Runtime Honesty:** This web/PWA and Flutter implementation does **not** use proprietary Apple binary assets (`.ttf` SF Symbols glyphs) or restricted native frameworks (`UIKit` runtime, `ActivityKit` Dynamic Island hardware slots, `RealityKit`, or `ARKit`). Web primitives emulate those ergonomics openly via system fonts, Lucide SVG geometry, CSS variables, SVG `<feDisplacementMap>`, Framer Motion springs, and standard WebGL2 shaders.

---

## 2. Implemented Architecture Anchors

- **Shell & Adaptive Chrome:** `frontend/src/components/layout/AppShell.tsx`, `Providers.tsx`, `LiveActivityCapsule.tsx` (Zustand `activityStore.ts`)
- **Material & Optical Primitives:** `frontend/src/components/ui/{LiquidSurface.tsx,Slider.tsx,SegmentedControl.tsx,Sheet.tsx,Card.tsx}`
- **Iconography Primitives:** `frontend/src/components/ui/{Symbol.tsx,SmartIcon.tsx}`
- **2.5D & Spatial 3D Primitives:** `frontend/src/components/layout/WalletArtwork.tsx`, `frontend/src/components/spatial/{SpatialCardCanvas.tsx,SpatialWalletStage.tsx}`, `frontend/src/lib/stores/spatialQualityStore.ts`
- **Design Tokens & Styles:** `frontend/src/styles/{globals,workspace}.css`, `frontend/tailwind.config.ts`, `frontend/src/lib/motion.ts`
- **Mobile Parity:** `mobile/lib/ui/core/{theme/smartcard_theme.dart,widgets/smartcard_glass_surface.dart}`

---

## 3. Core Interface Rules

1. **Content Cards Stay Crisp & Legible:** Financial rankings, net rupee numbers, caps, warnings, and `.inset-panel` data blocks use opaque high-contrast surfaces (`#FFFFFF` / `#1C1C1E`), never layered translucent blur.
2. **Translucent Optics Belong to Controls & Navigation:** Floating pills, segmented indicators, range thumbs, and sticky chrome use `LiquidSurface` with automatic `reduced-transparency` and `high-contrast` opaque overrides.
3. **Tabular Precision Everywhere:** Every currency amount (`₹`), percentage, cap, and FPS telemetry number uses `tabular-nums` (`font-variant-numeric: tabular-nums`) to prevent horizontal layout jitter.
4. **No Gesture-Only or Motion-Dependent Logic:** All interactive states (`SpatialCardCanvas`, `Sheet`, `Slider`, `SegmentedControl`) remain 100% operable via semantic buttons, keyboard focus rings, and screen-reader labels.
