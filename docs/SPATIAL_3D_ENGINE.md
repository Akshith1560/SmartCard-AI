# Spatial 3D Engine Specification

> **Status:** **Implemented (Adaptive WebGL2 3D Stage + CSS 2.5D Fallback)** · **WebGPU:** Hardware Capability Probe Only (No WGSL Pipeline)  
> **Source Anchors:** `frontend/src/components/spatial/{SpatialCardCanvas.tsx,SpatialWalletStage.tsx}`, `frontend/src/lib/stores/spatialQualityStore.ts`, `frontend/src/components/layout/WalletArtwork.tsx`, `frontend/src/app/wallet/page.tsx`, `frontend/src/app/settings/page.tsx`  
> **Reconciled:** 2026-12-03

---

## 1. Rendering Layers & Honest Architecture

SmartCard separates visual depth cleanly across three progressive layers so low-power, reduced-motion, and unsupported browsers retain 100% functional parity:

1. **CSS 2.5D Card Stack (`WalletArtwork.tsx` + `WalletArtwork.module.css`):**
   - Stacked rounded card planes (`.rear`, `.middle`, `.front`) using pure CSS transforms, repeating-radial guilloché mask, EMV chip gradients, and elevation shadows. Serves as the `Off (2.5D CSS)` mode and automatic WebGL2 context fallback.
2. **Native WebGL2 GLSL 3D Card Engine (`SpatialCardCanvas.tsx`):**
   - Zero-dependency procedural beveled rounded-rectangle card geometry (`1.586:1` ratio, subdivided concentric rings + front/back plates + chamfered perimeter bevel strip) compiled into `#version 300 es` vertex/fragment shaders.
   - **Dynamic Lighting & Reflections:** Orbiting/pointer-coupled directional key light + cool secondary rim light, anisotropic brushed titanium/glass micro-grain, etched EMV contact grid, viewing-angle holographic foil tint, Fresnel grazing reflections, procedural studio softbox reflections (`uHighQuality == 1`), and RGB chromatic edge refraction dispersion (`refract(-V, N, 0.90/0.94/0.98)`).
   - **Card Palette Binding:** Dynamically matches the selected/active `PaymentMethod` (HDFC sapphire, ICICI copper, SBI cobalt, Axis plum, Amex platinum, or SmartCard emerald-teal).
3. **WebGPU Hardware Probe (`spatialQualityStore.ts`):**
   - Safely probes `navigator.gpu?.requestAdapter()` once client-side and surfaces capability status cleanly in `/settings`. **All active 3D rendering runs through WebGL2 GLSL (`#version 300 es`)** — no WGSL render/compute pass or Three.js scene is used or claimed.

---

## 2. Spatial Interaction & Power-Budget Controls

- **Pointer & Keyboard Spatial Navigation:** Dragging orbits camera yaw/pitch smoothly (`setPointerCapture`, `touch-none` scoped to the `<canvas>` only so vertical page scroll never traps); keyboard navigation (`ArrowLeft`/`ArrowRight`/`ArrowUp`/`ArrowDown` orbit, `Enter`/`Space`/`F` flip front & back, `Home`/`0` reset) and clickable DOM presets (`Tilt`, `Front`, `Edge`, `Flip`, `Reset`) guarantee zero gesture-only features.
- **Offscreen, Hidden-Tab & Reduced-Motion Sleeping:** `SpatialCardCanvas` attaches `IntersectionObserver` + `document.visibilitychange` listeners to pause `requestAnimationFrame` whenever scrolled offscreen or backgrounded, and under `prefers-reduced-motion: reduce` stops continuous idle animation loops completely (rendering single settled static 3D frames on interaction).
- **Adaptive Graphics Quality (`auto` | `high` | `balanced` | `off`):** Persisted in `localStorage` (`smartcard-spatial-quality`), applies low-power device heuristics (`hardwareConcurrency <= 2`, `deviceMemory <= 2`, `saveData`), and monitors rolling 45-frame frame times in `auto` mode to step down `high` -> `balanced` -> `off` if average frame time exceeds `28ms`.

---

## 3. Acceptance Constraints

- Authoritative payment card balances, YTD spend, fees, and actions stay in semantic DOM (`PaymentMethodCard.tsx` and inspection cards) — zero readable financial data hidden inside `<canvas>` alone.
- WebGL buffers, VAOs, shaders, programs, and observers dispose cleanly on unmount, and `webglcontextlost` immediately falls back to `WalletArtwork`.
