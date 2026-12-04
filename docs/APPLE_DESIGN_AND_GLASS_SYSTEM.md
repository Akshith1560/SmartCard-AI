# SmartCard AI — Apple-Inspired Design System, Liquid Glass Engine, Adaptive Spatial 3D & Motion

> **Authoritative Single Source of Truth For:** Design System · Liquid Glass Engine · 2.5D & Adaptive WebGL2 Spatial 3D Engine · Motion System  
> **Derived Authoritatively From Source Files:**  
> - `frontend/tailwind.config.ts`, `frontend/src/lib/motion.ts`  
> - `frontend/src/styles/{globals,workspace}.css`, `frontend/src/components/ui/{LiquidSurface.tsx,Slider.tsx,Symbol.tsx,SmartIcon.tsx,Card.tsx,SegmentedControl.tsx,Sheet.tsx}`  
> - `frontend/src/components/layout/{AppShell.tsx,Providers.tsx,LiveActivityCapsule.tsx,WalletArtwork.tsx,WalletArtwork.module.css}`, `frontend/src/app/wallet/{page.tsx,Wallet.module.css}`, `frontend/src/lib/stores/activityStore.ts`  
> - `frontend/src/components/spatial/{SpatialCardCanvas.tsx,SpatialWalletStage.tsx}`, `frontend/src/lib/stores/spatialQualityStore.ts`, `frontend/src/app/settings/page.tsx`  
> - `mobile/lib/ui/core/{theme/smartcard_theme.dart,widgets/smartcard_glass_surface.dart}`  
> **Reconciled:** 2026-12-03

---

## 1. Apple HIG Semantic Design System (`tailwind.config.ts` & `globals.css`)

### Color & Surface Tokens (Light & OLED Dark Mode)

| Semantic Token | Light Value (`:root`) | Dark Value (`.dark`) | Role |
|---|---|---|---|
| `--bg-canvas` | `#F2F2F7` (`242 242 247`) | `#0B0B0D` (`11 11 13`) | System grouped page backdrop (`surface.DEFAULT`) |
| `--bg-surface` | `#FFFFFF` (`255 255 255`) | `#1C1C1E` (`28 28 30`) | Grouped card surface (`surface.card` / `darkCard`) |
| `--bg-surface-sub` | `#F8F8FA` (`248 248 250`) | `#2C2C2E` (`44 44 46`) | Subtle nested row / dark elevated surface |
| `--bg-control` | `#E5E5EA` (`229 229 234`) | `#2C2C2E` (`44 44 46`) | Segmented track fill (`systemGray5`) |
| `--text-primary` | `#1D1D1F` (`29 29 31`) | `#F5F5F7` (`245 245 247`) | Primary label (soft off-white in dark mode prevents halation) |
| `--text-secondary` | `#636366` (`99 99 102`) | `#98989D` (`152 152 157`) | WCAG AA `>= 4.5:1` secondary label |
| `--accent-primary` | `#0071E3` (`0 113 227`) | `#0A84FF` (`10 132 255`) | Cupertino / System Blue CTA & focus accent |
| `--accent-indigo` | `#5856D6` (`88 86 214`) | `#5E5CE6` (`94 92 230`) | System Indigo AI/intelligence highlight |
| `--accent-green` | `#1B9E3E` (`27 158 62`) | `#30D158` (`48 209 88`) | Savings & positive net benefit |
| `--accent-orange` | `#C96A00` (`201 106 0`) | `#FF9F0A` (`255 159 10`) | Warning / conditional offer |
| `--accent-red` | `#D70015` (`215 0 21`) | `#FF453A` (`255 69 58`) | Error / net cost warning |

### Accessibility & Contrast Modes
- **`@media (prefers-contrast: more)` & `html.high-contrast`:** Boosts separator alpha (`0.14 -> 0.35` light; `0.34 -> 0.70` dark) and secondary text contrast.
- **`prefers-reduced-transparency` / `html.reduced-transparency`:** Replaces refractive transparent fills with opaque legible surfaces and disables `backdrop-filter`.
- **Typography Ramp:** System stack (`-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, system-ui, sans-serif`) with `.tabular-nums` (`font-variant-numeric: tabular-nums`) on all rupee figures, percentages, and latency readouts. Classes: `.text-large-title`, `.text-title-1`, `.text-title-2`, `.text-headline`, `.text-footnote`, `.text-caption`.

---

## 2. Liquid Glass Optical Engine (`LiquidSurface.tsx`, `globals.css`, `workspace.css`)

SmartCard's `39d3635` optical engine enforces Apple's core material hierarchy: **use optical glass exclusively on floating navigation chrome, sheets, segmented controls, and interactive sliders—while content/data cards remain opaque and crisp (`.inset-panel`)**.

### Web Optical Pipeline (`LiquidSurface.tsx`)
1. **Ambient Sampling Canvas (`body::before` + `.shell-underlay`):** Three calibrated soft radial color gradients (`--ambient-a`, `--ambient-b`, `--ambient-c`, plus workspace teal/violet underlays) ensure glass refraction and saturation actually have color variance to refract even over light `#F2F2F7`.
2. **Real-Time Bevel Lens Normal Map (`makeLensMap(width, height, radius)`):**
   - Uses HTML5 `<canvas>` + `ResizeObserver` (computing pixels only when dimensions or `borderTopLeftRadius` change) to encode horizontal (`R` channel) and vertical (`G` channel) bevel normal gradients (`bevel = min(12, h/4, w/4)`), leaving the interior neutral (`128, 128`) so text remains sharp while curved rims bend inward.
3. **Progressive SVG Filter Refraction (`LensDefinition`):**
   - Renders hidden `<svg class="liquid-filter-definitions">` with `<filter id="lens-...">`, `<feImage href={map} />`, and `<feDisplacementMap in="SourceGraphic" in2="normals" scale={strength} xChannelSelector="R" yChannelSelector="G" />`.
   - Activated progressively where `CSS.supports('backdrop-filter', 'url("#lens")')` holds, paired with crisp CSS fallback (`--lens-fill`, `--rim-light`, `--rim-shade`, directional specular `box-shadow`, `saturate(1.25)`).
4. **Fluid Pointer Highlight & Tactile Controls:**
   - Hover on `[data-fluid="true"]` tracks pointer coordinates (`--lg-pointer-x`, `--lg-pointer-y`).
   - `Slider.tsx` renders a `40×26px` refractive pill thumb (`.lg-range-thumb`) over an accessible native `<input type="range">` (`44px` coarse hit area, `forced-colors` fallback).
   - `SegmentedControl.tsx` animates a shared `.liquid-segment-indicator` capsule across active tabs.

### Flutter Native Glass Parity (`smartcard_glass_surface.dart` on `39d3635`)
- Uses Flutter `ClipRRect` + `BackdropFilter(filter: ImageFilter.blur)` + multi-stop gradient tint + `RadialGradient` specular highlight (`Alignment(-0.82, -1.12)`) aligned with dark (`0xFF1C1C1E`) and light (`0xFFF9FBFF`) surfaces.

---

## 3. Spatial / 2.5D Layering & Adaptive WebGL2 Spatial 3D Engine

SmartCard strictly separates its optical rendering layers so documentation, engineering, and accessibility behavior match reality:

| Layer | Active Mechanism & Source | Honest Scope & Capabilities |
|---|---|---|
| **CSS 2.5D Stack & Fallbacks** | `WalletArtwork.tsx`, `WalletArtwork.module.css` | Stacked layered planes (`.rear`, `.middle`, `.front`), angle offsets (`rotate(-8deg)` / `14deg` / `7deg`), repeating-radial guilloché mask, metallic chip CSS gradients. Used automatically when Spatial 3D is `Off` or when WebGL2 is unavailable. |
| **SVG Liquid Glass Refraction** | `LiquidSurface.tsx`, `Slider.tsx`, `globals.css` | Real-time 2D `<canvas>` bevel normal map -> SVG `<filter>` `<feDisplacementMap>` under `CSS.supports('backdrop-filter', 'url("#lens")')`, plus frosted CSS fallback and `reduced-transparency` solid surfaces. |
| **WebGL2 GLSL 3D Geometry** | `SpatialCardCanvas.tsx`, `SpatialWalletStage.tsx` | Zero-dependency procedural beveled rounded-rectangle 3D card mesh (`1.586:1` ratio, front + back + chamfered perimeter rim) rendered via `#version 300 es` vertex/fragment shaders with dynamic orbiting/pointer key + rim lighting, Blinn-Phong metallic anisotropy, Fresnel rim reflections, procedural studio environment softbox reflections, and RGB chromatic bevel refraction approximation (`high` tier). |
| **Spatial Navigation & Accessibility** | `SpatialCardCanvas.tsx`, `SpatialWalletStage.tsx` | Pointer drag orbit (`setPointerCapture`, `touch-none` only on active canvas), keyboard spatial camera (`ArrowLeft`/`ArrowRight` yaw, `ArrowUp`/`ArrowDown` pitch, `Enter`/`Space`/`F` flip front-back, `Home`/`0` reset), clickable camera presets (`Tilt`, `Front`, `Edge`, `Flip`), active card palette binding from selected `PaymentMethod`, and static non-oscillating 3D pose under `prefers-reduced-motion: reduce`. |
| **Adaptive Quality & WebGPU Probe** | `spatialQualityStore.ts`, `/wallet`, `/settings` | Persisted `smartcard-spatial-quality` setting (`auto`, `high`, `balanced`, `off`), low-power device heuristics (`hardwareConcurrency <= 2`, `deviceMemory <= 2`, `saveData`), rolling 45-frame FPS budget monitor (auto-steps down `high` -> `balanced` -> `off` if `avgFrameMs > 28ms`), and live `navigator.gpu?.requestAdapter()` probe reporting hardware **WebGPU** readiness while executing rendering stably via WebGL2 shaders (no separate WGSL compute/render pass is claimed). |

### Apple Proprietary Framework Boundaries (Honest Non-Claims)
- Apple's binary `.ttf` SF Symbols font assets and native iOS `ActivityKit` / Dynamic Island / `RealityKit` / `ARKit` hardware APIs cannot be legally redistributed or invoked directly inside standard web browsers. SmartCard implements web-native equivalents:
  - **`Symbol.tsx` / `SmartIcon.tsx`:** Four rendering modes (`monochrome`, `hierarchical`, `palette`, `multicolor` SVG linear gradients), weight strokes, fractional variable clip-path fills (`variable={0..1}`), `.sym-tile` app-icon pills, `SymbolReplace` spring transitions, and `.sym-bounce`/`.sym-pulse`/`.sym-scale`/`.sym-appear` effects over Lucide vector geometry.
  - **`LiveActivityCapsule.tsx` + `activityStore.ts`:** Web Dynamic Island-inspired top status pill driven strictly by live Zustand request lifecycles (`running` / `success` / `warning` / `error`) and `/nextgen/platform/integration-health` checks.

---

## 4. Motion System (`frontend/src/lib/motion.ts` & `globals.css`)

- **Global Accessibility Wrapper (`Providers.tsx`):** Wraps the app in Framer Motion's `<MotionConfig reducedMotion="user">` so OS "Reduce Motion" disables spring translations cleanly.
- **Calibrated Spring Presets (`motion.ts`):**
  - `SPRING_SNAPPY`: `{ type: 'spring', stiffness: 440, damping: 34, mass: 0.85 }` (pill capsules, nav switches, `LiveActivityCapsule` expand/collapse)
  - `SPRING_SMOOTH`: `{ type: 'spring', stiffness: 300, damping: 30, mass: 0.9 }` (drawer/sheet transitions)
  - `SPRING_GENTLE`: `{ type: 'spring', stiffness: 220, damping: 28, mass: 1 }` (page card entrances)
  - `EASE_APPLE`: `[0.22, 1, 0.36, 1]`
- **CSS Timing Curves (`globals.css`):** `--ease-spring: cubic-bezier(0.34, 1.4, 0.64, 1)`, `--ease-out: cubic-bezier(0.22, 1, 0.36, 1)`, `--dur-fast: 140ms`, `--dur-base: 240ms`, `--dur-slow: 420ms`, plus staggered entrance utilities (`.page-in`, `.stagger > *`).
