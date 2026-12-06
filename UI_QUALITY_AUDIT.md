# UI Quality Audit (`UI_QUALITY_AUDIT.md`)

> **Scope:** Next.js `14.2.35` Web Frontend (`frontend/src/`) — `30` App Router `page.tsx` routes (`31` static build targets).  
> **Related Docs:** [docs/APPLE_DESIGN_AND_GLASS_SYSTEM.md](docs/APPLE_DESIGN_AND_GLASS_SYSTEM.md) · [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) (`K-01`, `K-06`, `K-08`)  
> **Last Updated:** 2026-12-06 (from `#53`, `#54`, `#93`, `#97`)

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

## 4. Build & Live Browser Verification Status

- **`tsc --noEmit`:** Exit `0` (`#93`)
- **`next lint`:** Exit `0` (`No ESLint warnings or errors`) (`#93`)
- **`next build`:** Exit `0` (`31/31` static pages generated; `.next/static` & `public` staged into `.next/standalone/`) (`#93`)
- **Standalone Production Browser Audit (`http://127.0.0.1:3099`, `14/30` Routes Inspected):**
  - **Phase 2 (`9` routes: `/`, `/dashboard`, `/analyse`, `/wallet`, `/ai-agents`, `/price-intel`, `/innovation-lab`, `/settings`, `/settings/privacy`):** All `HTTP 200`, `22/22` `_next/static/*` loaded on `/ai-agents` hard reload (`0` `ChunkLoadError`, `0` React `#423`), `0` overflow/clipping across `320x720`–`1440x900`, `ArrowLeft`/`ArrowRight` `SegmentedControl` nav & `Build v1.0.0 · dev` verified (`#59`).
  - **Phase 3 (`5` additional routes: `/analyse/1`, `/analytics`, `/analytics/missed`, `/admin`, `/auth`, `#97`):** All `HTTP 200`, `0` static chunk failures, offline fallback banners verified on `/analyse/1` & `/analytics/missed`.
  - **Observed Minor Issues on `/auth` (`#97`):** Missing `<h1>` (`h1Count: 0`) and `0.4px` horizontal overflow at `390x844`.
  - **Blocked Remaining Checks (`#97`):** `webview_browser` host disconnected (`WINDOW_CLOSED_OR_RELOADED`), blocking browser inspection of the remaining `16/21` routes and `Slider.tsx` drag recording, as well as `prefers-reduced-motion` media emulation.
