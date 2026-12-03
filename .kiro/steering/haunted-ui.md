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
- Errors are actionable and follow one voice: the plain cause in one short sentence, whether retrying helps ("Try again in a moment." or "Trying again will not help until <condition>."), then the next action ("Add the meal by hand, or try Demo Mode."). Boo may speak in the third person and titles may be lightly mischievous. Messages never use "server", "resting", "breather", "spirits", "squinted", "fog" or "lantern" for failures. Fog is the uncertainty visual only.
- Show a free-tier vision notice when photos may be used by the model provider.
- Always show USDA attribution on About: "U.S. Department of Agriculture, Agricultural Research Service. FoodData Central."
- Demo Mode shows a visible "Demo" badge.

## Copy

Follow medical-safety.md. No brand names, no shame, no treatment claims.

## Reactions and honesty copy

- Meal reactions: Boo recoils or fades in proportion to how far the LOW estimate moved the day. With `prefers-reduced-motion`, show a static pose with the same text. Announce through a `role="status"` region that is already mounted. The reaction never blocks controls, can be dismissed, and quiets itself.
- Gap wording: never write "0–N g to go". Use Banished, "Your target is inside the range…" for Lingering, and "About N–M g to go" for Haunting.
- State is never colour alone: pair each ghost state with an icon shape and a text label.
- Error and empty states: title and message are different sentences. Mischievous but safe: no medical jokes, no body jokes, no claim beyond the data.

## Announcing messages

- Blocking failures (Review error screen, storage failure banners, save failures) use `role="alert"`. Loading, reactions, notes and "search did not work" use `role="status"` or `aria-live="polite"`.
- The live region exists before or when the text appears. Empty states never use `role="alert"`.
