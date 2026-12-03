# Liquid Glass material specification
## Current implementation
LiquidSurface.tsx samples underlying DOM CSS colors, not screen pixels, and updates tint/edge/light response with requestAnimationFrame. This is an adaptive web approximation, not physical optical rendering.
## Target
Separate optical layer from content. Shape-following specular rim, subtle background-dependent refraction/distortion where supported, adaptive tint/contrast, depth through restrained shadows. Blur alone is not sufficient. Avoid stacked blur on text-heavy surfaces.
## State matrix
Rest: stable contrast; hover: subtle highlight; press: bounded response; selected: unmistakable state; disabled: no interactive effect; keyboard focus: persistent visible ring.
## Fallback
Opaque high-contrast material when backdrop filters unavailable, reduced transparency requested, performance poor or busy backdrop unreadable. Disable unnecessary animation on reduced motion.
## QA
Capture light/dark, scrolling patterned background, mixed content, touch and keyboard. Compare edge response, clipping, focus and readability; record FPS on target devices. Do not claim native optical equivalence.
