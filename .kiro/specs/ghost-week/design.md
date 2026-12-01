# Design Document

## Overview

Pure cycle helpers live in `src/domain/cycle.ts`. The Ghost Week screen is a 7-segment ring plus a check-in control. Suggestion hinting is a single function consumed by the Today screen.

A November 2026 medRxiv preprint reported hunger often dipping after a weekly dose and returning by day seven. The app may mention that as labeled preprint context in About or help copy. It must not treat the preprint as a personal instruction, and it must prefer the user's own check-ins whenever they exist.

## Interfaces

```ts
export type Weekday = 0|1|2|3|4|5|6; // 0 = Sunday
export function cycleDay(date: LocalDate, doseWeekday: Weekday): 1|2|3|4|5|6|7;
export function cycleStats(logs: MealLog[], checkins: Checkin[], doseWeekday: Weekday, target: number): CycleDayStat[];
export type AppetiteHint = 'SMALL' | 'NORMAL' | 'LARGE';
export function appetiteHint(stats: CycleDayStat[], day: number): AppetiteHint;
interface Checkin { localDate: LocalDate; hunger: 'less'|'usual'|'more' }
```

`cycleDay` uses modular arithmetic; `cycleDay` on the dose weekday is 1; adding 7 days leaves the cycle day unchanged.

`appetiteHint` is `SMALL` or `LARGE` only when that day's historical check-ins meet the "at least half of past occurrences" rule; otherwise `NORMAL`. It never reads a dose amount.

## Correctness Properties

- **Property 10: Cycle day periodicity.** For any date and dose weekday, `cycleDay` is in 1..7, `cycleDay(date + 7 days) = cycleDay(date)`, and `cycleDay` on the dose weekday is 1. *Validates: 8.1*

## Testing Strategy

Property 10, plus unit tests for the appetite-hint threshold and the non-weekly fallback (ring hidden, calendar week shown). Copy tests or claims lint must fail if the screen tells the user to change dose timing.
