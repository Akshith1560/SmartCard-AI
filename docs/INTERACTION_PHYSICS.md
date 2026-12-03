# Interaction physics — proposed acceptance
Use spring presets in motion.ts for visual feedback only. Selection state is immediate; visual animation must never alter authoritative payment state. Pointer/touch -> normalized bounded input -> spring -> transform; cancel on release, blur, unmount or reduced motion.
## Bounds
Proposed card tilt at most 4 degrees, modest translation, no inertial movement for financial buttons. No endless bounce or overscroll trap. For sheets, support explicit close and Escape; restore focus. Drag actions must have keyboard/button alternatives.
## Validation
Rapid pointer changes, interrupted transitions, multi-touch, scroll, keyboard, reduced motion and orientation changes. Verify no accidental activation or duplicate requests. Profile animation frame work and avoid per-frame React state where unnecessary.
