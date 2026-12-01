---
inclusion: always
---

# Medical safety

Hauntein is a food-logging and education tool. It must not diagnose, treat, or give medical or dosing advice.

## Hard rules

- Never collect, store, or display a medication dose amount, strength, or injection time. A dose *weekday* is allowed for weekly cadence only.
- Never use medication brand names in UI, copy, code comments, fixtures, README, or tests. Say "GLP-1 medication," "weekly injection," or "daily."
- Never tell the user to change dose timing or amount.
- Never promise outcomes: no "prevents muscle loss," "preserves muscle," "treats," "cures," "will," or equivalent certainty. Prefer "may," "people often report," "clinical groups discuss," "talk to your care team."
- Never encourage eating less, skipping meals, calorie deficits, or shame ("you failed," "cheat day," "be good"). Frame only as adding protein.
- Offer a "pause tracking" control. Honor it.

## Targets

- Presets: 80 g, 100 g, 120 g, plus custom grams, plus 1.2–1.6 g/kg when weight is provided.
- Refuse non-clinician targets above 2.0 g/kg/day when weight is known. Warn (but allow) below 0.5 g/kg/day.
- Without weight, accept custom targets only in 20–250 g.
- If the kidney-disease flag is set: do not pre-select or recommend a target. Ask for the clinician's number. Accept 20–250 g and do not apply the g/kg clamps.

## Disclaimer

Show on first launch (must be acknowledged), on the About screen, and in the README: the app is for food logging and education, does not give medical or dosing advice, and the user should talk to their care team.

## When unsure

If copy could be read as a medical claim, rewrite it to be descriptive and conservative, or ask the user before shipping it.
