# Implementation Plan

- [x] 1. Domain
  - [x] 1.1 Implement `cycleDay`, `cycleStats` and `appetiteHint` (14-day minimum before hit-rate; "at least half of past occurrences" for hints).
    - Implemented in `src/domain/cycle.ts`. "Past occurrences" is read as the user's check-ins on that cycle day (one per date, last wins); with no check-ins the hint is `NORMAL`; if less and more are each exactly half the hint is `NORMAL`. Hit rate counts only logged days.
    - _Requirements: 8.1, 8.4–8.6_
  - [x] 1.2 Write a property test for Property 10, plus unit tests for `appetiteHint` thresholds.
    - _Requirements: 8.1, 8.5, 8.6_

- [ ] 2. UI (pending: UI tasks come after the Today screen exists)
  - [ ] 2.1 Build the Ghost Week screen: 7-segment ring, per-day hit-rate after 14 days, one-tap hunger check-in, calendar-week fallback when cadence is not weekly, wording limited to the user's own patterns.
    - _Requirements: 8.2–8.4, 8.7, 8.8_
  - [ ] 2.2 Wire Today suggestions to `appetiteHint` so SMALL/LARGE hints reach `suggest`.
    - _Requirements: 8.5, 8.6_
  - [ ] 2.3 Add Playwright coverage for the ring and check-in in Demo Mode (which already seeds 14 days).
    - _Requirements: 8.2, 8.3_
