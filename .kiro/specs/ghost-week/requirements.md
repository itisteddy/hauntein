# Requirements Document

## Introduction

Ghost Week is a compact, Quick-Spec-style feature: a dose-cycle calendar that adapts suggestions using the user's *own* logs. It never asks for a dose amount and never advises changing dose timing. Intended to be implemented as a Kiro Quick Spec after `nutrition-engine` and the Today screen exist.

## Glossary

- **Dose_Weekday:** the weekday of the user's weekly injection (weekly cadence only).
- **Cycle_Day:** an integer 1..7, where Day 1 is the Dose_Weekday.

## Requirements

### Requirement 8: Ghost Week (dose-cycle awareness)

**User Story:** As a User on a weekly injection, I want to see how my protein intake varies across my dose cycle, so that I can plan around my own pattern.

#### Acceptance Criteria

1. WHERE the cadence is "weekly injection" THE App SHALL compute Cycle_Day for any date as `((dateWeekday − Dose_Weekday) mod 7) + 1`.
2. WHERE the cadence is "weekly injection" THE App SHALL display a 7-segment ring for the current cycle, showing per Cycle_Day whether the target was BANISHED, LINGERING or HAUNTING.
3. THE App SHALL offer an optional one-tap daily hunger check-in with the values "less hungry", "usual" and "more hungry".
4. WHEN at least 14 days of logs exist THE App SHALL show, per Cycle_Day, the share of days on which the target was reached, computed only from the User's own logs.
5. WHEN the User's own check-ins mark the current Cycle_Day as "less hungry" on at least half of past occurrences THE App SHALL pass an appetite hint of `SMALL` into `suggest` (prefer smaller volume and drinkable items).
6. WHEN the User's own check-ins mark the current Cycle_Day as "more hungry" on at least half of past occurrences THE App SHALL pass an appetite hint of `LARGE`.
7. THE App SHALL describe dose-cycle patterns only as the User's own observations and SHALL NOT advise changing dose timing or amount.
8. WHERE the cadence is not "weekly injection" THE App SHALL hide the dose-cycle ring and use calendar weeks instead.

## Product pass: week payoff and the haunting trail

This pass adds no new health claims, nutrients, accounts or social features. Every state below is derived from the LOW estimate only, using the existing definition: a day is BANISHED when `eaten.lo ≥ target`.

### Requirement 16 (R-C): Week banished and the haunting trail

**User Story:** As a User, I want to see how my week went at a glance and get a calm payoff when it goes well, so that the ghost feels like the thing I am playing with.

#### Acceptance Criteria

1. THE Ghost Week screen SHALL show a trail of seven days for the current week. WHERE the cadence is "weekly injection" the week is the current cycle (Cycle_Day 1 to 7). OTHERWISE the week is the current calendar week.
2. FOR each day THE trail SHALL show the ghost state computed from that day's LOW estimate, as an icon and a text label ("Banished", "Lingering", "Haunting"), and SHALL NOT rely on colour alone. A day with no meals logged SHALL show "Not logged yet" (or "Not logged" for past days) and SHALL NOT be counted as Haunting.
3. THE trail SHALL mark today, and SHALL show future days as "Ahead" without a ghost state.
4. THE trail SHALL give each day an accessible name such as "Day 3, Tuesday: Lingering".
5. THE App SHALL treat the week as "week banished" WHEN at least 3 days of the current week have meals logged AND every logged day so far in that week is BANISHED by the low estimate. The 3-day minimum keeps one good day from clearing the week. This reuses the cycle model's definition of a reached day (`eaten.lo ≥ target`), computes from the User's own logs only, and introduces no new hit-rate threshold.
6. WHEN the week is banished THE App SHALL show a calm "week banished" summary with a banished visual and plain text such as "Week banished: every logged day cleared the target at the low estimate." and the count of logged days, and SHALL NOT make a claim about health, weight or muscle.
7. WHEN the week is not banished THE App SHALL show a neutral one-line summary of how many logged days were Banished, and SHALL NOT scold, rank or compare the User with others.
8. WHERE the User prefers reduced motion THE banished visual SHALL be static with the same text. The summary SHALL be announced politely with `role="status"` only when it first appears.
9. WHERE the cadence is not "weekly injection" THE trail SHALL use calendar weeks and the dose-cycle ring SHALL stay hidden (requirement 8.8).
10. THE trail SHALL work for the Demo Mode seed (14 days) and SHALL cause no horizontal overflow at 390×844 or 1280×800.
11. WHEN the User selects a day in the trail THE App SHALL show that day's eaten range and the shared gap wording from ghost-ui requirement 13, never "0–N g to go".

### Requirement 17 (R-A/R-B/R-E for Ghost Week): Shared reaction, range and empty copy

**User Story:** As a User, I want Ghost Week to use the same words and reactions as Today.

#### Acceptance Criteria

1. THE trail's day detail SHALL use the shared gap wording of ghost-ui requirement 13.
2. WHEN a meal changes today's state THE trail SHALL update today's entry, and the reaction itself SHALL remain on Today (ghost-ui requirement 12).
3. WHEN there are no logs in the current week THE Ghost Week screen SHALL show short, mischievous-but-safe empty copy with one next action ("Log a meal"), without `role="alert"`, and without medical advice or jokes.
