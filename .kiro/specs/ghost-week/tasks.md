# Implementation Plan

- [x] 1. Domain
  - [x] 1.1 Implement `cycleDay`, `cycleStats` and `appetiteHint` (14-day minimum before hit-rate; "at least half of past occurrences" for hints).
    - Implemented in `src/domain/cycle.ts`. "Past occurrences" is read as the user's check-ins on that cycle day (one per date, last wins); with no check-ins the hint is `NORMAL`; if less and more are each exactly half the hint is `NORMAL`. Hit rate counts only logged days.
    - _Requirements: 8.1, 8.4–8.6_
  - [x] 1.2 Write a property test for Property 10, plus unit tests for `appetiteHint` thresholds.
    - _Requirements: 8.1, 8.5, 8.6_

- [x] 2. UI
  - [x] 2.1 Build the Ghost Week screen: 7-segment ring, per-day hit-rate after 14 days, one-tap hunger check-in, calendar-week fallback when cadence is not weekly, wording limited to the user's own patterns.
    - _Requirements: 8.2–8.4, 8.7, 8.8_
  - [x] 2.2 Wire Today suggestions to `appetiteHint` so SMALL/LARGE hints reach `suggest`.
    - _Requirements: 8.5, 8.6_
  - [x] 2.3 Add Playwright coverage for the ring and check-in in Demo Mode (which already seeds 14 days).
    - _Requirements: 8.2, 8.3_

## Product pass: week payoff and haunting trail

Spec first. Implementation tasks below are not started. No new health claims.

- [ ] 3. Domain
  - [ ] 3.1 Add `weekTrail` and `weekSummary` to `src/domain/cycle.ts` with a named 3-day minimum, plus unit and fast-check tests.
    - _Requirements: 16.1–16.5, 16.9_
- [ ] 4. UI
  - [ ] 4.1 Build `HauntingTrail` (icon plus text label per day, today marker, accessible names, day detail using the shared gap wording).
    - _Requirements: 16.1–16.4, 16.10, 16.11, 17.1_
  - [ ] 4.2 Build `WeekSummary` with the calm banished state, reduced-motion static variant and a polite `role="status"`, and the neutral not-banished line.
    - _Requirements: 16.5–16.8_
  - [ ] 4.3 Add short empty copy for a week with no logs.
    - _Requirements: 17.3_
- [ ] 5. Verification
  - [ ] 5.1 Playwright for Demo Mode with weekly and non-weekly cadence at 390×844 and 1280×800, with axe, overflow and reduced-motion checks. Run the claims-auditor over the new copy.
    - _Requirements: 16, 17_
