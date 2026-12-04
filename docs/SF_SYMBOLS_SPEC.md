# Symbol Rendering Specification (`Symbol.tsx` & `SmartIcon.tsx`)

> **Source Anchors:** `frontend/src/components/ui/Symbol.tsx` (`144` lines), `frontend/src/components/ui/SmartIcon.tsx`, `frontend/src/styles/workspace.css`  
> **Reconciled:** 2026-12-03

---

## 1. Web Implementation Summary

`Symbol.tsx` builds an SF Symbols-inspired rendering wrapper directly on top of **Lucide vector icons (`lucide-react`)** without redistributing any proprietary Apple font files:

- **4 Rendering Modes:** `monochrome`, `hierarchical` (`rgb(a / 0.22)` secondary fill), `palette` (`rgb(b / 0.45)` fill), and `multicolor` (per-instance SVG `<linearGradient>` with unique `useId()` IDs avoiding collisions).
- **9 Calibrated Stroke Weights:** `ultralight (0.9)` through `black (3.1)` (`regular = 1.75`).
- **Variable Value Fill (`variable?: number`):** Clips a full-strength foreground layer via `clipPath: inset(0 ${(1 - clamp(v, 0, 1)) * 100}% 0 0)` over a `30%`-opacity base layer.
- **Event-Driven Effects:** `bounce`, `pulse`, `scale`, `appear` triggered via explicit `effectKey` state transitions (plus `SymbolReplace` via `AnimatePresence`), never idle timers.
- **7 Semantic Palette Tones:** `blue`, `green`, `orange`, `red`, `indigo`, `teal`, `gray` mapped to CSS custom tokens (`--sym-*-a/b`).

---

## 2. Accessibility & Testing Rules

- Decorative symbols omit `label` (`aria-hidden="true"`); standalone informative symbols require `label` (`role="img"`, `aria-label`).
- Any variable fill symbol presenting savings or confidence must expose a readable text/numeric companion in DOM.
- Respect `prefers-reduced-motion` (`MotionConfig reducedMotion="user"` and CSS reduced-motion rules).
- Guard `useId()` uniqueness, light/dark contrast, and boundary `variable` values (`0`, `0.5`, `1`, out-of-range clamp).
