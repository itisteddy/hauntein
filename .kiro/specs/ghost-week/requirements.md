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
