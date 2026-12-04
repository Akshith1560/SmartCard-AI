# Liquid Glass Material Specification

> **Consolidated Engineering Spec:** [APPLE_DESIGN_AND_GLASS_SYSTEM.md](APPLE_DESIGN_AND_GLASS_SYSTEM.md) §2  
> **Source Anchors:** `frontend/src/components/ui/{LiquidSurface,Slider,SegmentedControl}.tsx`, `frontend/src/styles/{globals,workspace}.css`, `mobile/lib/ui/core/widgets/smartcard_glass_surface.dart`  
> **Reconciled:** 2026-12-03 *(Updated from earlier `main` description to match PR #4 `39d3635` optical pipeline)*

---

## 1. Current Web & Flutter Optical Implementation

1. **Ambient Sampling Layers (`globals.css`, `workspace.css`):** Three viewport-fixed radial ambient gradients (`body::before`) plus `.shell-underlay` provide calibrated color variance behind translucent surfaces so blur and saturation remain perceptible on light `#F2F2F7` as well as `#0B0B0D` dark mode.
2. **Real-Time Canvas Bevel Lens Map (`LiquidSurface.tsx`):**
   - Uses `ResizeObserver` to compute `makeLensMap(width, height, radius)` ONLY when dimensions or corner radius change (capped at `480px` longest edge for low CPU overhead).
   - Encodes horizontal (`R`) and vertical (`G`) bevel refraction normals inside a rounded rim (`bevel = min(12, h/4, w/4)`) while keeping the interior neutral (`128, 128`) so text remains sharp.
3. **Progressive SVG Refraction (`LensDefinition`):**
   - Renders hidden `<svg class="liquid-filter-definitions">` containing `<filter id="lens-...">`, `<feImage href={map} />`, and `<feDisplacementMap in="SourceGraphic" in2="normals" scale={strength} />`.
   - Activated progressively where `CSS.supports('backdrop-filter', 'url("#lens")')` is supported, alongside fluid pointer highlight tracking (`--lg-pointer-x`, `--lg-pointer-y`).
4. **Controls & Flutter Native Glass:**
   - `Slider.tsx` renders a `40×26px` `.lg-range-thumb` over a native `<input type="range">` (`44px` coarse hit target).
   - `SmartCardGlassSurface` (`smartcard_glass_surface.dart`) renders Flutter `BackdropFilter(ImageFilter.blur)` + top-left `RadialGradient` specular highlight.

---

## 2. Accessibility, State Matrix & Fallback Rules

- **State Matrix:**
  - *Rest:* Directional inset specular highlight (`--rim-light`) + crisp hairline (`--rim-shade`)
  - *Hover (fine pointer):* Subtle localized highlight gradient (`@media (hover: hover)`)
  - *Pressed / Selected:* Spring capsule transition (`.liquid-segment-indicator`)
  - *Keyboard Focus:* Explicit `.focus-ring` visible outside the capsule
- **Mandatory Fallbacks:**
  - `html.reduced-transparency`, `@media (prefers-reduced-transparency: reduce)`, `html.high-contrast`, `@media (prefers-contrast: more)`, and browsers lacking `backdrop-filter` automatically swap to solid `rgb(var(--bg-surface))` with stronger hairline borders and zero filter overhead.
- **Boundary:** This is a standards-based web/Flutter optical system, not native Apple hardware compositor optics.
