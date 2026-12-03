# Design Document

## Overview

All nutrition math lives in `src/domain`, as pure TypeScript with no I/O. The UI and server functions call these helpers. Property-based tests (fast-check, minimum 200 runs; 1,000 for the interval core) plus Kiro IDE Correctness are the correctness story for Technological Implementation.

## Architecture

```mermaid
flowchart LR
  UI[UI / store] --> Domain[src/domain pure functions]
  Tests[unit + fast-check + IDE Correctness] --> Domain
```

This spec does not define network or storage. Those are in `meal-vision-pipeline` and `ghost-ui`.

## Components and Interfaces

```ts
// interval.ts
export type Grams = number; // float, ≥ 0
export interface Interval { lo: Grams; hi: Grams } // invariant lo ≤ hi
export function interval(lo: number, hi: number): Interval; // throws RangeError if invalid
export function add(a: Interval, b: Interval): Interval;
export function sum(xs: Interval[]): Interval; // sum([]) = {lo:0,hi:0}
export function scale(portion: Interval, per100g: number): Interval;
export function contains(outer: Interval, inner: Interval): boolean;
export function width(a: Interval): number;
export function fogLevel(a: Interval): number; // (hi-lo)/max(hi,1), clamped 0..1
export function display(a: Interval): string; // "18–27 g" or "20 g"

// target.ts
export type TargetInput =
  | { kind: 'preset'; grams: 80 | 100 | 120 }
  | { kind: 'custom'; grams: number; weightKg?: number }
  | { kind: 'perKg'; gPerKg: number; weightKg: number }
  | { kind: 'clinician'; grams: number };
export type TargetResult =
  | { ok: true; grams: number; notice?: 'LOW_TARGET' }
  | { ok: false; reason: 'ABOVE_MAX' | 'OUT_OF_RANGE' | 'PERKG_RANGE'; maxGrams?: number };
export function resolveTarget(input: TargetInput, ctx: { kidneyFlag: boolean; weightKg?: number }): TargetResult;

// ghost.ts
export type GhostState = 'BANISHED' | 'LINGERING' | 'HAUNTING';
export function eatenForDay(logs: MealLog[], day: LocalDate): Interval;
export function gap(target: number, eaten: Interval): Interval;
export function ghostState(target: number, eaten: Interval): GhostState;

// tighten.ts
export type PortionChoice = { kind: 'size'; size: 'S' | 'M' | 'L' } | { kind: 'weighed'; grams: number };
export function tighten(original: Interval, choice: PortionChoice): Interval;

// suggest.ts
export interface CuratedFood {
  id: string; fdcId: number; name: string; proteinPer100g: number;
  kcalPer100g: number; portionG: Interval; volumeMl: number;
  drinkable: boolean; tags: FoodTag[];
}
export interface Suggestion { foods: CuratedFood[]; protein: Interval; partial: boolean }
export type AppetiteHint = 'SMALL' | 'NORMAL' | 'LARGE';
export type FoodTag = 'dairy'|'meat'|'fish'|'egg'|'soy'|'nuts'|'gluten'|'plant';
export function suggest(gap: Interval, foods: CuratedFood[], excluded: FoodTag[], hint: AppetiteHint): Suggestion | null;
```

**`tighten`:** let `w = hi − lo`. S → `[lo, lo + w/3]`, M → `[lo + w/3, lo + 2w/3]`, L → `[lo + 2w/3, hi]`. Weighed → `[g, g]`, allowed outside the original range.

**`suggest`:** filter excluded tags. If `hint = SMALL`, sort so drinkable and small-volume items come first. Enumerate combinations of size 1–3 without repeats (≤ 40 foods is at most ~10,700 combinations). Keep those with `Σ protein.lo ≥ gap.hi`. Pick lowest total `volumeMl`, then highest protein per 100 kcal, then id. If none qualify, return the highest `Σ protein.lo` with `partial: true`. If `gap.hi === 0`, return `null`.

`cycleDay` and `appetiteHint` are specified in `ghost-week`. `suggest` accepts the hint as an input so the two specs stay decoupled.

## Correctness Properties

Each property is tested with fast-check and names the requirement it validates.

- **Property 1: Interval invariant.** Every function that returns an Interval returns `0 ≤ lo ≤ hi` and finite numbers. *Validates: 5.1*
- **Property 2: Sum is bound-wise.** `sum(xs).lo = Σ lo` and `sum(xs).hi = Σ hi` (within 1e-9). Sum is commutative and associative, and `sum([]) = [0,0]`. *Validates: 5.6, 6.1*
- **Property 3: Scaling monotonicity.** `scale` returns `[lo·p/100, hi·p/100]`. If `p1 ≤ p2`, then `scale(x,p1)` is bound-wise ≤ `scale(x,p2)`. *Validates: 5.7*
- **Property 4: Gap correctness.** `gap.lo = max(0, target − eaten.hi)`, `gap.hi = max(0, target − eaten.lo)`, and `0 ≤ gap.lo ≤ gap.hi`. *Validates: 6.3*
- **Property 5: Ghost state partition.** Exactly one state holds, matching 6.2. `state = BANISHED ⇔ gap.hi = 0`. *Validates: 6.2*
- **Property 6: Tightening never widens.** For size choices, `contains(original, tighten(original, choice))` and `width(result) ≤ width(original)/3 + 1e-9`. *Validates: 5.3*
- **Property 7: Target guardrails.** For any weight in [30, 300] kg and any non-clinician TargetInput, `resolveTarget` never returns `ok:true` with grams > 2.0·weight. It returns `LOW_TARGET` exactly when grams < 0.5·weight. Without a weight, custom grams are accepted iff they are in [20, 250]. With `kidneyFlag = true`, only `kind:'clinician'` with grams in [20, 250] returns `ok:true`. *Validates: 2.3–2.7*
- **Property 8: Robust suggestions.** If `partial = false`, then `Σ protein.lo ≥ gap.hi`. Never excluded foods, never more than 3, no duplicates. If `partial = true`, no allowed combination of ≤3 covers `gap.hi`. *Validates: 7.1–7.3, 7.5*
- **Property 9: Suggestion determinism.** Same output when called twice and when the food list is permuted. *Validates: 7.4*
- **Property 11: Display rounding (revised by R-K).** For any Interval, the displayed integers satisfy `displayed.lo = floor(lo) ≤ lo` and `displayed.hi = ceil(hi) ≥ hi`, so the displayed range contains the exact range. Each side is at most 1 g wider than the exact range (`lo − displayed.lo < 1`, `displayed.hi − hi < 1`). Integers only, `displayed.lo ≤ displayed.hi`, single value iff `floor(lo) = ceil(hi)`. *Validates: 5.2, 8.1, 8.2*
- **Property 14: Banished and the printed low end.** For any integer target `T` and any `eaten`, `ghostState = BANISHED` implies `floor(eaten.lo) ≥ T`, and `floor(eaten.lo) ≥ T` implies `BANISHED` (because `T` is an integer). *Validates: 8.4, 8.5*

(Properties 10, 12, and 13 live in `ghost-week`, `meal-vision-pipeline`, and `ghost-ui`.)

### Display rounding (R-K)

- `display` in `src/domain/interval.ts` changes from `Math.round` on both ends to `Math.floor(lo)` and `Math.ceil(hi)`. It stays the only rounding path. Floating-point guard (as built): a high end within 1e-9 above an integer counts as that integer before `ceil`, so 30.000000000000004 prints 30, not 31. A low end is never snapped: `ghostState` compares the exact low end, so 29.999999999999996 against 30 g is Lingering and prints 29, which keeps the printed low end and the ghost in agreement (Property 14). Covered by example tests; stored values are unchanged.
- `displayLow(lo)` (floor) and `displayHigh(hi)` (ceil with the guard) are exported helpers serves the "counted" low-end strings. `reaction.ts`, `gapCopy.ts` and `mathCopy.ts` call these helpers and never call `Math.round`, `toFixed` or their own floor.
- Domain math, thresholds and `ghostState` are untouched. Only strings change.
- Example: exact 33.8 against target 34 prints "33 g" and is Lingering; exact 34.0 prints "34 g" and is Banished. Because the target is an integer, a floored low end at or above it always means the exact low end is too.
- The user-weighed exception in tightening is unaffected (it changes values, not display).

## Error Handling

Invalid interval construction throws `RangeError`. Invalid targets return `TargetResult` with a reason, never throw for ordinary user input. `suggest` returns `null` for a zero gap and does not throw on an empty curated list (it returns `null` or a partial empty? — return `null` if there are no allowed foods).

## Testing Strategy

- Unit tests for display edge cases, weighed-outside-range tightening, zero gap, empty day, kidney-flag path, exclusion path.
- Property tests for Properties 1–9 and 11 in `tests/property/*.prop.test.ts`, tagged `// Feature: nutrition-engine, Property N: <title> — Validates: X.Y`.
- After domain tests are green, run the Kiro IDE Correctness pass on these requirements and log differences or real shrunk counterexamples in `docs/kiro-log.md`. Do not invent counterexamples.
- Follow steering `testing.md` anti-reward-hacking rules.
