# Motion System Specification

> **Canonical Deep Spec:** [APPLE_DESIGN_AND_GLASS_SYSTEM.md](APPLE_DESIGN_AND_GLASS_SYSTEM.md) §4  
> **Source Anchors:** `frontend/src/lib/motion.ts`, `frontend/src/components/layout/Providers.tsx`, `frontend/src/styles/globals.css`, `frontend/src/components/spatial/SpatialCardCanvas.tsx`  
> **Reconciled:** 2026-12-03

---

## 1. Calibrated Spring & Easing Curves

- **`SPRING_SNAPPY` (`stiffness: 440, damping: 34, mass: 0.85`):** Segmented control capsules (`SegmentedControl`), toggles (`Switch`), tap micro-responses (`PaymentMethodCard`), and `LiveActivityCapsule` expand/collapse transitions.
- **`SPRING_SMOOTH` (`stiffness: 300, damping: 30, mass: 0.9`):** Modal drawers and navigation sheets (`Sheet.tsx`).
- **`SPRING_GENTLE` (`stiffness: 220, damping: 28, mass: 1`):** Route container & card stagger entrances (`.page-in`, `.stagger > *`).
- **`EASE_APPLE` (`[0.22, 1, 0.36, 1]`):** Non-spring opacity/background transitions (`--ease-out`, `140ms–420ms`).

---

## 2. Behavioral & Accessibility Rules

1. **Global Reduced Motion:** `Providers.tsx` wraps the root tree in Framer Motion's `<MotionConfig reducedMotion="user">`.
2. **Spatial 3D Reduced-Motion Parity:** `SpatialCardCanvas.tsx` freezes orbital idle oscillation and cancels continuous `requestAnimationFrame` loops when `prefers-reduced-motion: reduce` is active, settling directly on requested camera angles without motion vestibular triggers.
3. **Never Block Financial Actions:** Validation errors, API timeouts, and comparison results render immediately without animation gating; rapid toggles overwrite target spring positions cleanly without queued lag.
4. **Mobile QA Scope:** Before/after video motion traces and mobile device FPS traces remain a manual verification item per [VISUAL_ACCEPTANCE_CRITERIA.md](VISUAL_ACCEPTANCE_CRITERIA.md).
