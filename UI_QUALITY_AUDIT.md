# UI Quality Audit (`UI_QUALITY_AUDIT.md`)

> **Scope:** Next.js `14.2.35` Web Frontend (`frontend/src/`) — `31` App Router `page.tsx` routes (incl. `/card-catalog`, `32` static build targets).  
> **Related Docs:** [docs/APPLE_DESIGN_AND_GLASS_SYSTEM.md](docs/APPLE_DESIGN_AND_GLASS_SYSTEM.md) · [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) (`K-01`, `K-06`, `K-08`)  
> **Last Updated:** 2026-12-06 (from `#53`, `#54`, `#93`, `#97`, `#121`, `#122`)

---

## 1. Complete Route Inventory (`30` `page.tsx` Routes)

| Group | Routes (`frontend/src/app/...`) | Count |
|---|---|---:|
| **Core & Onboarding** | `/`, `/onboarding`, `/auth`, `/dashboard`, `/profile`, `/notifications` | 6 |
| **Payment & Card Intelligence** | `/analyse`, `/analyse/[id]`, `/wallet`, `/wallet/add`, `/offers`, `/offers/[id]`, `/recommendations`, `/emi`, `/rewards` | 9 |
| **Analytics & Education** | `/analytics`, `/analytics/missed`, `/learn` | 3 |
| **AI & Intelligence Labs** | `/ai-agents`, `/checkout-lab`, `/financial-lab`, `/price-intel`, `/records-safety`, `/innovation-lab`, `/ecosystem`, `/platform-studio` | 8 |
| **Trust, Settings & Admin** | `/trust`, `/settings`, `/settings/privacy`, `/admin` | 4 |
| **Total** | | **30** |

---

## 2. Phase 2 UI, Accessibility & Demo-Safety Fixes (`#53`, `#54`)

| Area | Files Modified | Fix Summary |
|---|---|---|
| **Layout & Resize (`K-08`)** | `frontend/src/components/layout/AppShell.tsx` | Added `min-h-0` to sidebar `nav` and `overflow-hidden` to `aside`; added `matchMedia('(min-width: 1024px)')` listener to clear `mobileMoreOpen` on resize to desktop; improved light-mode header icon contrast (`border border-black/10 bg-black/[0.06] text-black/80`); updated main content bottom clearance to `pb-[calc(7rem+env(safe-area-inset-bottom))] lg:pb-10`. |
| **Mobile Overflow (`K-08`)** | `frontend/src/app/page.tsx` | Added `min-w-0 max-w-full` to comparison table `Card` wrapper for clean horizontal scrolling at `320px`/`390px`. |
| **Segmented Controls (`K-08`)** | `frontend/src/components/ui/SegmentedControl.tsx` | Enabled responsive wrapping/sizing (`flex-wrap sm:flex-nowrap`, `min-w-0`, `whitespace-normal sm:whitespace-nowrap`, `rounded-[22px] sm:rounded-full`) so `Net banking` and `LOW`/`HIGH` tabs never clip; preserved `useReducedMotion()`, `SPRING_SNAPPY`, and WAI-ARIA `tablist`/`tab` keyboard navigation. |
| **Slider Commit (`UI-01`)** | `frontend/src/components/ui/Slider.tsx` | Preserved immediate `onChange` tracking + `aria-value*`; added debounced `onCommit` (220ms) with immediate `flushCommit` on `onPointerUp`, `onTouchEnd`, and arrow/`Home`/`End`/`PageUp`/`PageDown` `onKeyUp` (deduplicated + timeout cleanup). |
| **WebGL2 Context Recovery (`UI-02`)** | `frontend/src/components/spatial/SpatialCardCanvas.tsx` | Added `webglcontextrestored` listener alongside `webglcontextlost` (`e.preventDefault()`); keeps `<canvas>` mounted (hidden during loss with 2.5D `WalletArtwork` fallback) and rebuilds WebGL2 shaders/VAO/buffers via `contextEpoch` when GPU context returns. |
| **Demo Honesty & Auth Gating (`K-01`, `K-06`)** | `frontend/src/lib/api/demoFallback.ts`, `authStore.ts`, `auth/page.tsx`, `offers/[id]/page.tsx`, `AppShell.tsx` | Marked `DEMO_OFFERS` `UNVERIFIED` (`verified_at: null`) and demo recommendations `[Illustrative Demo]` (`confidence_level: 'LOW'`); added amber `"Illustrative Offline Demo Offer"` banner on `/offers/[id]` fallback; exported `isDemoModeEnabled` (`NODE_ENV !== 'production' || NEXT_PUBLIC_ENABLE_DEMO_MODE === 'true'`), removed silent `demo@smartcard.ai` fallback from `login()`, and removed hardcoded credential prefill on `/auth`. |
| **Build Metadata** | `frontend/next.config.js`, `frontend/src/app/settings/page.tsx` | Exposed non-sensitive `NEXT_PUBLIC_GIT_SHA` and `NEXT_PUBLIC_APP_VERSION` with `'dev'` fallback and rendered build badge in `/settings`. |

---

## 3. Phase 3 Remaining 21-Route Audit & Fixes (`#93`)

- **`K-01` Offline Fallback Indicators:** Added explicit fallback banners/headings (`isFallback` state) in `frontend/src/app/analyse/[id]/page.tsx`, `frontend/src/app/analytics/missed/page.tsx`, and `frontend/src/app/rewards/page.tsx`.
- **`K-06` Hardcoded Credentials:** Scanned all routes under `frontend/src/app/` (`SmartCard@2024`, `demo@smartcard`, `upi.student`) — `0` hardcoded passwords or demo credential prefills remain.
- **Responsive Table Overflow (`min-w-0 max-w-full`):** Added `min-w-0 max-w-full` to `overflow-x-auto` table `Card` wrappers in `frontend/src/app/admin/page.tsx` (`3` tables) and `frontend/src/app/financial-lab/page.tsx` (`2` tables).
- **`SpatialCardCanvas.tsx` Documentation:** Documented the 45-frame rolling FPS budget (`onFrameSample(avgMs, fps)` for Auto-tier downgrade), `webglcontextlost`/`webglcontextrestored` lifecycle, and `prefers-reduced-motion` handling (no WebGPU rendering claimed).

---

## 4. Unified Branch Build & Verification Status (`release/smartcard-v1-unified`, `#121`, `#122`)

- **Unified Frontend Fixes (`#121`):** Deleted `demoFallback.ts` (`0` imports remain; honest `PanelStatus` states); resolved `11` frontend merge conflicts; fixed `/auth` missing `<h1>` (`h1Count: 1`) and `390x844` overflow; resolved all `6` frontend CodeRabbit items (`client.ts` concurrent 401 refresh serialization, `authStore.ts` `isLoading: false` on missing token, `LiveActivityCapsule.tsx` mobile `320px` width & `focus-visible` ring, `workspace.css` `reduced-transparency` blur disable, `AppShell.tsx` `prefers-reduced-motion` page transition).
- **Vitest (`npm run test`):** Exit `0` — **15 passed (3 files)** (`#121`, `#122`)
- **`tsc --noEmit`:** Exit `0` (`#121`, `#122`)
- **`next lint`:** Exit `0` (`No ESLint warnings or errors`) (`#121`, `#122`)
- **`next build`:** Exit `0` (`32/32` static pages generated incl. `/card-catalog`; `.next/static` & `public` staged into `.next/standalone/`) (`#121`)
- **Standalone Production Browser Audit (Pre-Merge `14/30` Routes Inspected, `#59`, `#97`):**
  - **Phase 2 (`9` routes: `/`, `/dashboard`, `/analyse`, `/wallet`, `/ai-agents`, `/price-intel`, `/innovation-lab`, `/settings`, `/settings/privacy`):** All `HTTP 200`, `22/22` `_next/static/*` loaded on `/ai-agents` hard reload (`0` `ChunkLoadError`, `0` React `#423`), `0` overflow/clipping across `320x720`–`1440x900`, `ArrowLeft`/`ArrowRight` `SegmentedControl` nav & `Build v1.0.0 · dev` verified (`#59`).
  - **Phase 3 (`5` additional routes: `/analyse/1`, `/analytics`, `/analytics/missed`, `/admin`, `/auth`, `#97`):** All `HTTP 200`, `0` static chunk failures. (`/auth` `<h1>` & `0.4px` overflow at `390x844` were subsequently fixed in `#121`.)
  - **Pending Post-Merge QA:** Browser re-verification on `release/smartcard-v1-unified` across remaining routes + `/card-catalog`, `Slider.tsx` drag, and `prefers-reduced-motion` media emulation.
