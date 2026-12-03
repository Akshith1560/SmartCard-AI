# Apple-inspired design specification
## Direction
Use content-first hierarchy, restrained typography, coherent spacing, adaptive materials, clear controls and meaningful motion. This cross-platform interpretation is not native Apple UI or an Apple endorsement.
## Existing anchors
frontend/src/components/layout/AppShell.tsx, ui/LiquidSurface.tsx, ui/Symbol.tsx, ui/SegmentedControl.tsx, ui/Sheet.tsx, styles/globals.css and mobile/lib/ui/core/theme/smartcard_theme.dart.
## Rules
Content cards prioritize readability; optical material belongs primarily to navigation and interactive controls. Use explicit selected/focus/disabled states and stable layouts. Keep financial amounts and warnings legible in light/dark mode. Prefer semantic native controls; no gesture-only action. Use system fonts, avoid unauthorized proprietary assets.
## Proposed deliverables
Token mapping, responsive navigation, shared material/fallback, symbol state matrix, optional 3D wallet preview and motion captures. Follow LIQUID_GLASS_SPEC, MOTION_SYSTEM and VISUAL_ACCEPTANCE_CRITERIA. Verify Safari/Chromium/Firefox and Flutter separately.
