# Implementation Plan

Depends on `nutrition-engine` and, for live photos, `meal-vision-pipeline`. Demo Mode can be completed with fixtures alone.

- [x] 1. Client storage
  - [x] 1.1 Implement `src/services/db.ts` (Dexie tables, `exportAll`, `deleteAll`, in-memory fallback with a banner).
    - _Requirements: 9.1–9.3_
  - [x] 1.2 Write a property test for Property 13.
    - _Requirements: 9.2, 9.3_

- [x] 2. Design system and ghost
  - [x] 2.1 Add theme tokens, typography and layout primitives, plus a contrast test for all token pairs.
    - _Requirements: 11.1_
  - [x] 2.2 Build the `Boo` component (3 states, fog tied to `fogLevel`, banish animation, reduced-motion static variant, accessible name).
    - _Requirements: 11.2, 11.4, 11.5_
  - [x] 2.3 Add themed error and empty-state components with a clear next action.
    - _Requirements: 11.6_

- [x] 3. Screens
  - [x] 3.1 Onboarding: disclaimer, cadence, dose weekday (weekly only, no dose fields), target with guardrail messages, kidney flag, exclusions, skip for optional fields.
    - _Requirements: 1.1–1.5, 2.1–2.4_
  - [x] 3.2 Today: ghost meter, "N–M g to go", suggestion card with accept, "Snap a meal". Honor pause tracking.
    - _Requirements: 6/7 UI, 9.5_
  - [x] 3.3 Meal Review: ranges, confidence, remove/rename/add, FDC chip (5 alternatives + source link), S/M/L/weighed, free-tier notice.
    - _Requirements: 6/7 UI.4, 6/7 UI.5_
  - [x] 3.4 Settings and About: target, exclusions, pause tracking, export, delete with confirmation, USDA credit, disclaimer.
    - _Requirements: 9.2–9.5, 6/7 UI.8_
  - [x] 3.5 Demo Mode: `?demo=1` and "Try demo", 3 sample meals, 14 days of seeded logs, Demo badge, discard on exit, no vision/FDC network calls.
    - _Requirements: 10.1–10.4_

- [ ] 4. Quality pass
  - [x] 4.1 Playwright e2e at 390×844 for the core journeys, axe-core (zero serious violations), and keyboard-only checks.
    - _Requirements: 11.1–11.3, 10.1_
  - [ ] 4.2 Run the `claims-auditor` subagent over `src/ui/**` and the README, and fix any findings.
    - _Requirements: 1.2, 6/7 UI.3_
  - [ ] 4.3 Run the `haunt-designer` subagent with Playwright screenshots, and apply polish limited to tokens and motion rules.
    - _Requirements: 11.1–11.6_
  - [ ]* 4.4 Lighthouse PWA and performance pass (target ≥ 90 on mobile).

- [ ] 5. Deploy and docs
  - [ ] 5.1 Deploy to Netlify through the Netlify Kiro power when accounts and env vars are available. Smoke-test `?demo=1`. Track production deploys.
    - _Requirements: 10.1_
  - [ ] 5.2 Update the README (Judges' TL;DR, live and demo links, screenshots, run steps, How Kiro built this, disclaimer, USDA credit).
    - _Requirements: 6/7 UI.8_
