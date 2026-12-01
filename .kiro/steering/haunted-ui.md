---
inclusion: fileMatch
fileMatchPattern: "src/ui/**"
---

# Haunted UI

Spooky, not scary. The product is for patients. Delight is allowed. Alarm is not.

## Character

Boo, a guiding ghost, explains the next step on every primary screen. Three states: Banished, Lingering, Haunting. A "fog" layer tracks interval uncertainty. The banish animation is short and calm. If `prefers-reduced-motion` is set, use a static badge instead. No jump scares, no flashing above three times per second, no sudden loud sounds.

## Tokens (confirm contrast in a test)

- Background `#0B0A12`, surface `#16141F`, text `#ECE8F4`
- Accent ectoplasm `#7CFFB2`, warning pumpkin `#FF9F43`
- WCAG 2.2 AA for text and controls (4.5:1 normal text, 3:1 large text and UI)

## Interaction

- Mobile first (design around 390×844). Keyboard operable, with accessible names on every control.
- Errors are themed and actionable, for example: "The spirits couldn't read this plate. Try more light, or add it by hand?"
- Show a free-tier vision notice when photos may be used by the model provider.
- Always show USDA attribution on About: "U.S. Department of Agriculture, Agricultural Research Service. FoodData Central."
- Demo Mode shows a visible "Demo" badge.

## Copy

Follow medical-safety.md. No brand names, no shame, no treatment claims.
