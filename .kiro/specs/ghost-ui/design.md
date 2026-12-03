# Design Document

## Overview

A static, mobile-first PWA. Zustand holds session state. Dexie persists settings, meals, and check-ins on the device. Screens call `src/domain` for math and `src/services` for vision, FDC, and storage.

## Screens

- **Onboarding:** disclaimer → cadence → dose weekday (weekly only, no dose fields) → target with guardrail messages → kidney flag → exclusions. Optional fields can be skipped.
- **Today:** Boo + ghost meter, "N–M g to go", suggestion card with accept, "Snap a meal".
- **Meal Review:** items, ranges, confidence, FDC chip, S/M/L/weighed, free-tier notice, confirm to log.
- **Ghost Week:** owned by the `ghost-week` spec; this app provides navigation to it.
- **Settings / About:** target, exclusions, pause tracking, export, delete with confirmation, USDA credit, disclaimer.

## Boo

SVG ghost with three states. Opacity and a fog layer follow gap and `fogLevel`. Motion animation for banish; static badge when `prefers-reduced-motion`. Accessible name reflects the current state.

## Tokens

Background `#0B0A12`, surface `#16141F`, text `#ECE8F4`, accent `#7CFFB2`, warning `#FF9F43`. Contrast is asserted in a test (AA).

## Storage

Dexie tables: `settings`, `meals`, `checkins`. `exportAll()` and `deleteAll()`. If IndexedDB is unavailable, in-memory fallback plus a banner: "Private mode: logs won't be saved".

## Data models (client)

```ts
interface Settings {
  id: 'singleton'; acknowledgedDisclaimerAt: string;
  cadence: 'weekly'|'daily'|'undisclosed'; doseWeekday?: Weekday;
  target: TargetInput; targetGrams: number; kidneyFlag: boolean;
  weightKg?: number; excluded: FoodTag[]; pauseTracking: boolean; demo: boolean;
}
interface FoodItem {
  id: string; label: string; fdcId: number; fdcDescription: string;
  proteinPer100g: number; portionG: Interval; confidence?: number;
  source: 'vision'|'manual'|'suggestion';
}
interface MealLog { id: string; at: string; localDate: LocalDate; items: FoodItem[] }
```

## Correctness Properties

- **Property 13: Export/delete round-trip.** For any generated dataset, `import(exportAll())` deep-equals the original, and after `deleteAll()` every table is empty. *Validates: 9.2, 9.3*

## Error Handling

Map service error codes to themed copy with a next action ("retake", "add by hand", "try Demo Mode", "try in N min"). See `meal-vision-pipeline` for the codes.

## Testing Strategy

- Property 13 for storage.
- Contrast test for token pairs.
- Playwright at 390×844: onboarding, Demo Mode meal review, tighten, accept suggestion, banish, export/delete, keyboard-only, axe-core with zero serious violations.
- Claims lint on `src/ui/**` and the README.

## Product pass design: the ghost is the mechanic

### Meal reaction (R-A)

- Pure helper in `src/domain` (for example `mealEffect(before, after, target)`): returns `{ stateBefore, stateAfter, lowGain, highGain, share, kind }`, where `share = lowGain / priorLowGap` (1 when the gap was 0 or the state becomes BANISHED) and `kind` is `BANISHED_BY_MEAL`, `BIG`, `SOME` or `CALM` (low-end gain under 15% of the prior low-end gap, or 0). No I/O, no clock.
- Zustand holds one transient `lastReaction` (not persisted, not exported). Today renders it in a fixed-height strip under Boo so the layout does not jump.
- Motion: Boo recoils (scale and translate) and fades toward the lower-opacity state in proportion to `share`; BANISHED_BY_MEAL plays the existing short banish animation. Under `prefers-reduced-motion` the same `kind` maps to a static pose and the same text. The visible text is identical in both modes.
- Live region: a `role="status"` element is always mounted on Today; only its text changes. It reads the same line as the strip, for example "Counted the low end: +32 g. Could be up to +48 g." Auto-quiet after about 8 s (the text stays reachable through the meal list), on the next log, on navigation, or on the dismiss button.
- Triggers: a single store action `logMeal` is the only entry point, so photo review, manual entry, the Demo Mode sample and accepted suggestions all set the reaction the same way.

### Range copy (R-B)

- One pure function `gapCopy(target, eaten)` returns `{ state, headline, detail }`. BANISHED: "Banished" and no gap. LINGERING: the "target is inside the range" sentence with the real low shortfall. HAUNTING: "About N–M g to go" using `gap.lo` and `gap.hi`, both above 0 by definition. Today, the suggestion card, Review totals, About and the Ghost Week day detail call it; none builds its own gap string.
- Rounding follows nutrition-math: one number when the rounded ends match.

### Trust explainer (R-D)

- A `TrustExplainer` component using `<details>` on Review, placed above the totals. Closed by default, no animation needed. The text names the curated list or USDA FoodData Central and points to the source link already on each item. No percentages.

### Errors and empty states (R-E)

- `ErrorState` and `EmptyState` take distinct `title` and `message` props. A unit test asserts that for every error code title ≠ message. Empty copy is written in a short list in `src/ui` copy constants and checked by the claims lint.

### Testing

- Unit and fast-check tests for `mealEffect` (share in 0..1, BANISHED_BY_MEAL only when the state changes to BANISHED, lowGain ≤ highGain) and `gapCopy` (never contains "0–", numbers match `gap`).
- Playwright at 390×844 and 1280×800: reaction appears for each of the four log paths, has a status role, is dismissible, shows a static pose under reduced motion, no overflow, axe clean. Trust explainer opens with the keyboard. `DAILY_LIMIT` title ≠ message.

### One error voice and announcements (R-F, R-G, R-I)

- Each error copy entry is built as `cause + retry + action` from three short strings, so the pattern cannot be skipped. The retry string is one of two forms: "Try again in a moment." or "Trying again will not help until <condition>." Titles are separate, short, and may be mischievous.
- Server and client strings share the same wording rules. A single test walks every `ErrorCode` and the function message strings and fails on a banned word, a missing retry sentence, or title equal to message.
- Roles: `ErrorState` and the storage and save banners render `role="alert"`. Loading, reactions, store notes and "search did not work" render inside a `role="status"` (`aria-live="polite"`) container that stays mounted, with the text swapped in. `EmptyState` has no alert role.
- Explainer: `TrustExplainer` text changes from "bundled list" to "Protein per 100 g comes from USDA FoodData Central values. The curated foods are checked against it." The model never supplies protein. No percentages.
- Tests: unit test over all `ErrorCode`s for role and copy rules; Playwright checks the roles on Review failure, storage failure and note surfaces at both viewports.

### Show the math (R-J)

- New pure module `src/domain/mathCopy.ts`, no I/O and no React. `mathRows(items)` takes the same item list and portion intervals the ghost totals, and returns `{ rows, total, lowLine }`. Each row is `{ kind: 'matched' | 'manual', name, portion: Interval, per100g?: number, protein?: Interval, text }`. Protein is `scale(portion, per100g)` and the total is `add` over matched rows only, both from `src/domain/interval.ts`. `text` strings are built here with the display rounding from nutrition-math (one number when the rounded ends match).
- The total returned is checked against the value the meter uses (`eaten`), so there is one source. Review renders `rows[].text`, `total.text` and `lowLine` as plain strings in a `<ul>` inside the existing `<details>`, below the current explainer text. It does no arithmetic and no formatting.
- Manual rows read "<name>: <portion low>–<portion high> g, no USDA match, entered by hand" and add nothing to the total.
- Layout: each row is a block that wraps (`break-words`, no fixed widths, no table), so 390 px does not overflow. Rows are separated for readable screenshots, with the total row bold. No role or live region is added.
- Tests: example tests for single, matched, manual-only, mixed and equal-ends rounding; fast-check properties tagged R-J: total equals `add` of row proteins and equals the ghost's `eaten`; the low line number equals `total.lo` as displayed; manual rows never change the total; text never contains "%", "accurate" or a digit-free total. A unit test runs every Demo Mode sample through the same comparison. Playwright (demo samples only, mocked network, route aborts on `/api/*` to prove no call) at 390×844 and 1280×800: open the disclosure by keyboard, check the rows against the meter, axe, no overflow.

### Displayed ranges contain the exact range (R-K)

- Rounding rule and properties are defined in nutrition-engine Requirement 8 and Properties 11 and 14. This section covers where the UI uses them.
- Strings affected: the Review meal total and per-item rows, the math panel total and low-end sentence (`mathCopy.ts`), the reaction lines "Counted the low end: +N g" and "low estimate is now N g" (`reaction.ts`), the gap wording "About N–M g to go" (`gapCopy.ts`), the Today meter text, and the Ghost Week per-day numbers (`GhostWeek.tsx`, and the trail in `ReactionStrip.tsx` where it prints grams).
- "Counted" numbers come from `displayLow`. Range text comes from `display`. A grep-style unit test over `src/ui` and `src/domain` asserts that `Math.round` and `toFixed` do not appear in gram formatting.
- "At or past the target" copy is chosen from the same `ghostState` result the meter uses, never from the floored number, so it cannot disagree with the ghost.
- A grams value that is shown next to the target (for example "Low end 33 g of 34 g") is floored and the state is Lingering, with the existing Lingering wording. No new copy is added.
- Playwright: update the expected strings for the Demo Mode samples, the reactions, the week trail, the math panel and the gap wording, at both viewports. Expected values are derived from the fixtures and the new rule, not copied from a failing run.

