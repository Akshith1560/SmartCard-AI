# Interaction Physics & Bounds

> **Source Anchors:** `frontend/src/lib/motion.ts`, `frontend/src/components/spatial/SpatialCardCanvas.tsx`, `frontend/src/components/ui/{Sheet,Slider,SegmentedControl,PaymentMethodCard}.tsx`  
> **Reconciled:** 2026-12-03

---

## 1. Input-to-Motion Contracts

- **Separation of Presentation & State:** Financial selection, filter state, and mutation requests execute immediately in React/Zustand (`walletStore`, `aiAgents`, `analyse`); physical springs and camera lerps never delay or gate authoritative state.
- **Spatial Card Camera Physics (`SpatialCardCanvas.tsx`):**
  - Pointer drag maps normalized deltas (`dx * 0.011`, `dy * 0.009`) with pitch strictly clamped to `[-0.78, +0.78]` radians (~`±45°`) so gimbal lock or upside-down disorientation cannot occur.
  - Interpolates exponentially (`lerpFactor = 0.14`) toward target angles per frame without unbounded overshoot, canceling drag capture cleanly on `pointerup` / `pointercancel`.
  - Uses `touch-none` strictly inside the interactive canvas surface while preserving normal wheel & vertical touch page scrolling across the hero and card list.
- **Slider & Sheet Interactions:**
  - `Slider.tsx` delegates value constraints and keyboard arrow/page steps to native `<input type="range">` (`min-h-[44px]` coarse touch target).
  - `Sheet.tsx` supports explicit backdrop/close button dismissal, `Escape` key handling, route-change auto-close, and independent internal scroll without background page trap.
  - `PaymentMethodCard.tsx` uses bounded `SPRING_SNAPPY` hover (`y: -2`) and tap (`scale: 0.985`) with zero continuous idle loop.

---

## 2. Verification Cases

- Interrupted pointer drags (`pointercancel`), rapid segmented-tab switching (`SegmentedControl`), multi-viewport scroll without horizontal trap, keyboard-only spatial camera control (`Arrow` / `Enter` / `F` / `Home`), and `prefers-reduced-motion` immediate settling.
