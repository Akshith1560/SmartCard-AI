# Spatial 3D engine — proposal
Status: proposed, not verified in repository. Begin with CSS perspective for wallet card preview; consider a lazy-loaded WebGL scene only after profiling.
## Architecture
Semantic DOM financial controls remain authoritative; optional scene consumes sanitized presentation state (theme, generic card artwork, selected state), never payment credentials. Input -> bounded pose controller -> renderer -> accessible static fallback. Pause when offscreen; release GPU resources on unmount.
## Interaction
Small tilt and parallax, no required gestures, no motion-dependent information. Keyboard/touch can select cards through DOM. Respect reduced motion, reduced transparency and battery/device limitations.
## Acceptance
No layout shift, no scroll trapping, no readable financial data hidden in canvas, no frame-loop when inactive, static fallback on unsupported devices. Proposed 60fps target on representative hardware; measure before adding dependencies.
