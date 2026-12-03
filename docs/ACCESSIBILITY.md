# Accessibility requirements
Target WCAG 2.2 AA as an engineering goal, not a certification. Provide semantic headings, labels, buttons, form errors and status announcements; keyboard focus and order must be logical. Use 4.5:1 normal text, 3:1 large text and relevant control contrast; prefer 44px touch targets. Do not rely on color, icon, blur, animation or 3D alone.
## Core flows
Auth, wallet, compare, offer details, privacy and settings must work with keyboard, screen reader, zoom and 320px viewport. Money values and conditions readable in both themes; error and demo states announced. Sheets trap/restore focus appropriately; reduced motion and opaque material alternatives available.
## Verification
Automated axe-style checks plus manual keyboard, NVDA/VoiceOver or platform equivalent, zoom, contrast and touch testing. Record failures and remediation; visual inspection alone is insufficient.
