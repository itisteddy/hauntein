# Requirements Document

## Introduction

The nutrition engine is the pure, side-effect-free core of Hauntein. It represents every protein quantity as an interval, resolves a daily target with safety clamps, classifies the day into a ghost state, tightens portion ranges, and chooses gap-closing foods that still work at the low estimate. This spec is requirements-first and is the primary target for property-based tests (fast-check and Kiro IDE Correctness). Run Analyze Requirements before locking the design.

The UI, vision pipeline, and USDA MCP server are specified elsewhere. This spec does not perform I/O.

## Glossary

- **Interval:** an ordered pair `[lo, hi]` of non-negative grams with `lo ≤ hi`.
- **Protein_Target:** the user's chosen daily protein goal in grams (a single number).
- **Food_Item:** one food with an FDC-derived `proteinPer100g` and a portion Interval in grams.
- **Eaten_Interval:** the sum of protein Intervals of all meal logs for one local calendar day.
- **Gap_Interval:** `[max(0, target − eaten.hi), max(0, target − eaten.lo)]`.
- **Ghost_State:** one of `BANISHED`, `LINGERING`, or `HAUNTING`.
- **Curated_Food:** a USDA-verified, low-volume, protein-dense food used for suggestions.
- **Kidney_Flag:** a user-set indicator that they have kidney disease.

## Requirements

### Requirement 2: Protein target selection and clamps

**User Story:** As a User, I want to choose my protein target, with guardrails, so that the App never pushes an unsafe number.

#### Acceptance Criteria

1. THE engine SHALL accept preset daily targets of 80 g, 100 g and 120 g, and a custom grams value.
2. WHERE the User provides body weight THE engine SHALL accept a weight-based target between 1.2 and 1.6 g/kg/day and SHALL return the resulting grams.
3. IF the User selects or enters a non-clinician target above 2.0 g/kg/day for the provided body weight THEN THE engine SHALL reject it and return the maximum allowed grams.
4. IF the User selects or enters a target below 0.5 g/kg/day for the provided body weight THEN THE engine SHALL accept it and return a low-target notice.
5. WHERE no body weight is provided THE engine SHALL accept custom targets between 20 g and 250 g inclusive and SHALL reject values outside that range.
6. WHEN the Kidney_Flag is set THE engine SHALL NOT recommend any target, SHALL accept only a clinician-provided target between 20 g and 250 g inclusive, and SHALL NOT apply the g/kg limits.
7. THE g/kg limits (maximum 2.0, low-target notice below 0.5) SHALL apply to every non-clinician target kind whenever a weight is known.

### Requirement 5: Honest protein ranges and tightening

**User Story:** As a User, I want protein shown as a range that I can tighten, so that I know how certain the estimate is.

#### Acceptance Criteria

1. THE engine SHALL represent every protein quantity as an Interval with `0 ≤ lo ≤ hi` and finite numbers.
2. THE engine SHALL format Intervals rounded to whole grams at display time only, and SHALL format a single number when the rounded lo equals the rounded hi.
3. WHEN the User selects a portion size (small, medium, large) for a Food_Item THE engine SHALL replace the portion Interval with a narrower or equal Interval contained within the original (lower, middle, or upper third).
4. WHEN the User enters a weighed amount THE engine SHALL return an exact Interval `[g, g]`, even if that amount lies outside the original range.
5. THE engine SHALL compute a fog level `(hi − lo) / max(hi, 1)`, clamped to 0..1.
6. WHEN Intervals are summed THE engine SHALL add lower bounds together and upper bounds together. The sum of no intervals SHALL be `[0, 0]`.
7. THE engine SHALL compute protein for a Food_Item as `portion Interval × protein_per_100g / 100`. It does not look up FDC itself.

### Requirement 6: Daily ghost meter (domain)

**User Story:** As a User, I want a clear state for whether I have reached my protein target, so that the UI can show my day at a glance.

#### Acceptance Criteria

1. THE engine SHALL compute the Eaten_Interval for a local day as the sum of protein Intervals of that day's Food_Items.
2. THE engine SHALL set Ghost_State to `BANISHED` when `eaten.lo ≥ target`, to `HAUNTING` when `eaten.hi < target`, and to `LINGERING` otherwise.
3. THE engine SHALL compute the Gap_Interval as `[max(0, target − eaten.hi), max(0, target − eaten.lo)]`.
4. THE engine SHALL NOT use language that encourages eating less, skipping meals or calorie restriction in any string it produces. Display copy lives in the UI spec, but domain helpers must not emit such language either.

### Requirement 7 (domain): Gap-closing suggestions

**User Story:** As a User with a reduced appetite, I want small, protein-dense suggestions that close my remaining gap, so that I can hit my target without large meals.

#### Acceptance Criteria

1. WHEN asked to suggest foods for a non-zero Gap_Interval THE engine SHALL return between 1 and 3 Curated_Foods, or null when `gap.hi = 0`.
2. THE engine SHALL choose suggestions so that the sum of the suggestions' lower-bound protein is at least the Gap_Interval upper bound, when such a combination of at most 3 Curated_Foods exists among the allowed foods.
3. IF no combination of at most 3 allowed Curated_Foods covers the Gap_Interval upper bound THEN THE engine SHALL return the combination with the highest lower-bound protein and label it `partial`.
4. THE engine SHALL rank qualifying combinations by lowest total typical volume, then by highest protein per 100 kcal, then by a stable id for determinism.
5. THE engine SHALL exclude foods whose tags are in the caller's exclusion list and SHALL never return excluded foods or duplicates.
6. WHEN an appetite hint of `SMALL` is provided THE engine SHALL prefer drinkable and smaller-volume foods in its search ordering; WHEN the hint is `LARGE` THE engine SHALL allow larger typical volume. (How the hint is derived from a dose week is specified in `ghost-week`.)

### Requirement 8 (R-K): Displayed ranges contain the exact range

**User Story:** As a User, I want a printed range to always include the real range, so that a number on screen never claims more than the data supports.

#### Acceptance Criteria

1. WHEN the engine formats a protein or gap Interval as whole grams, THE printed low end SHALL be `floor(lo)` and the printed high end SHALL be `ceil(hi)`, so the printed range contains the exact range. Requirement 5.2 is read with this rule in place of "rounded".
2. THE engine SHALL format a single number (for example "20 g") only when `floor(lo) = ceil(hi)`, which means the exact range lies within one gram.
3. WHEN a printed number is the "counted" low end, THE engine SHALL provide it as `floor(exact lo)` through the same formatting path.
4. THE change SHALL be display-only: no Interval arithmetic, threshold, stored value or `ghostState` decision changes. `ghostState` keeps using the exact `eaten.lo`.
5. IF a screen shows a floored low end L and a target T with L ≥ T, THEN the exact low end is at or above T and the state is `BANISHED`. A floored L below T never shows `BANISHED` unless the exact low end is at or above T (possible only for a non-integer exact value, for example 33.8 g against 34 g prints "33 g" and is `LINGERING`).

