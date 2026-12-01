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
