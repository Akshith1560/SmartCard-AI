# Motion system
## Current source
frontend/src/lib/motion.ts defines spring presets: snappy stiffness 440/damping 34/mass .85; smooth 300/30/.9; gentle 220/28/1; ease [0.22,1,0.36,1]. Providers.tsx is the global reduced-motion integration point.
## Use
Snappy for selection and toggles, smooth for sheets/navigation, gentle for nonessential emphasis. Animate transform/opacity where possible; preserve layout/focus. Stop interrupted transitions cleanly; do not delay error or payment-state feedback.
## Proposed rules
Use reduced-motion immediate or simple fade variants; no continuous decorative movement by default. Keep durations bounded and avoid stagger for essential content. Verify keyboard focus after sheet closes and no stale state after rapid toggles. Capture representative before/after flows.
