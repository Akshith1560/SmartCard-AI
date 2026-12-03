# Symbol rendering specification
Current web implementation: Symbol.tsx uses Lucide icons with SF-inspired monochrome, hierarchical, palette and multicolor modes; weight mapping; variable fill 0..1; bounce/pulse/scale/appear effects. SmartIcon.tsx provides related shared presentation. These are not Apple's proprietary glyphs.
## Rules
Use one consistent semantic symbol per action; pair with accessible name or text; hide decorative glyphs from assistive technology. Variable fill must map to a real bounded value and include text equivalent. Trigger effects on genuine state changes, not periodic timers. Respect reduced motion. Do not distribute Apple font/glyph assets without appropriate rights.
## Tests
Check stroke consistency, palette contrast, zero/half/full and invalid values, duplicate SVG IDs, focus and screen reader name. Verify Flutter fallback separately.
