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

## Product pass design: haunting trail and week banished

### Domain

Added to `src/domain/cycle.ts` (pure, date argument injected):

```ts
export type TrailDayStatus = 'BANISHED' | 'LINGERING' | 'HAUNTING' | 'NOT_LOGGED' | 'AHEAD';
export interface TrailDay { date: LocalDate; index: 1|2|3|4|5|6|7; weekday: Weekday; isToday: boolean; status: TrailDayStatus; eaten: Interval }
export function weekTrail(logs, today: LocalDate, doseWeekday: Weekday | null, target: number): TrailDay[];
export interface WeekSummary { loggedDays: number; banishedDays: number; weekBanished: boolean }
export function weekSummary(trail: TrailDay[]): WeekSummary;
```

- Week start: with a `doseWeekday`, the most recent date with that weekday on or before today (Cycle_Day 1, reusing `cycleDay`). Without one, the calendar week, Monday first, matching the existing ring. The window is seven consecutive dates from the start.
- A logged day's status comes from `ghostState(eaten, target)`, so it uses the low estimate through the existing `eaten.lo ≥ target` rule. Days after `today` are `AHEAD`; earlier or current days with no meals are `NOT_LOGGED`.
- `weekBanished = loggedDays ≥ 3 && banishedDays === loggedDays`. `hitRate` and `MIN_LOG_DAYS` are unchanged; the 3-day minimum applies only to this summary and is a named constant.

### UI

- `HauntingTrail`: an ordered list of seven items. Each item shows a small SVG ghost icon with a distinct shape per state (solid ring for Banished, half fog for Lingering, full fog for Haunting, dashed outline for not logged, and a dot for ahead) plus the text label, weekday and day number. Today has a visible "Today" marker. Tapping or pressing a day opens its detail line, which uses `gapCopy`.
- `WeekSummary`: a card above the trail. When `weekBanished`, it shows a calm banished Boo (the existing banish animation, or a static badge under `prefers-reduced-motion`) and text; otherwise a one-line neutral count. The live region is mounted first and its text set when the state first becomes banished.
- The 7-segment ring stays for weekly cadence; the trail is shown for both cadences and replaces nothing.

### Testing

- Unit and fast-check tests for `weekTrail` (always 7 days, consecutive dates, first day has Cycle_Day 1 for weekly cadence, future days AHEAD, state matches `ghostState` of the day's total) and `weekSummary` (a week with fewer than 3 logged days is never banished; a single non-banished logged day blocks it; unlogged days are ignored).
- Playwright for Demo Mode, weekly and non-weekly cadence, at 390×844 and 1280×800: labels visible next to icons, no overflow, axe clean, reduced-motion static summary.
