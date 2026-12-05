# Performance Optimization & Graphics Budget Architecture

> **Source Anchors:** `frontend/src/components/spatial/{SpatialCardCanvas,SpatialWalletStage}.tsx`, `frontend/src/lib/stores/spatialQualityStore.ts`, `frontend/src/components/ui/LiquidSurface.tsx`, `backend/app/db/session.py`  
> **Reconciled:** 2026-12-03

---

## 1. Proposed Web Vitals & API Budgets *(Requires Staging Load Measurement)*

- **Target Mobile Web Vitals (`p75` goal, not yet field-measured):** `LCP <= 2.5s`, `INP <= 200ms`, `CLS <= 0.1`.
- **Target API Response Baseline:** Establish `p95` under staging load testing on PostgreSQL before public launch.

---

## 2. Implemented Frontend & Graphics Budget Guards

- **Zero External 3D Bundle Bloat:** Spatial 3D card rendering in `SpatialCardCanvas.tsx` uses raw `#version 300 es` WebGL2 shaders without adding Three.js/R3F runtime kilobytes (`next build` shows `/wallet` at `12.7 kB` route code, `195 kB` First Load JS).
- **Rolling 45-Frame FPS Auto-Downgrade (`spatialQualityStore.ts`):** When set to `auto`, samples frame deltas every 45 frames and automatically steps down `high` (`2x` DPR + reflections/refraction) -> `balanced` (`1.25x` DPR) -> `off` (CSS 2.5D `WalletArtwork`) if rolling frame time exceeds `28ms`.
- **Low-Power Heuristics & Power Sleeping:** Drops initial quality tier automatically when `saveData`, `hardwareConcurrency <= 2`, or `deviceMemory <= 2` apply; pauses `requestAnimationFrame` on `document.hidden`, `IntersectionObserver` offscreen exit, and settled `prefers-reduced-motion` frames.
- **Bounded Canvas Refraction Maps (`LiquidSurface.tsx`):** Recomputes `<canvas>` bevel normal maps (`<= 480px`) only inside `ResizeObserver` size/radius changes rather than every animation frame.

---

## 3. Backend Efficiency Rules

- Use async SQLAlchemy 2.0 `selectinload` eager loading (`engine.py`) to avoid N+1 query explosions when scoring cards and offers; keep `Decimal` exactness ahead of micro-optimizations.
- Use `backend/app/db/session.py` pooled connections sized to managed Postgres limits and inspect `EXPLAIN ANALYZE` query plans on staging before scaling.
