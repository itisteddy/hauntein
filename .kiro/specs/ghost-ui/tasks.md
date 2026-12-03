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

- [x] 4. Quality pass
  - [x] 4.1 Playwright e2e at 390×844 for the core journeys, axe-core (zero serious violations), and keyboard-only checks.
    - _Requirements: 11.1–11.3, 10.1_
  - [x] 4.2 Run the `claims-auditor` subagent over `src/ui/**` and the README, and fix any findings.
    - _Requirements: 1.2, 6/7 UI.3_
  - [x] 4.3 Run the `haunt-designer` subagent with Playwright screenshots, and apply polish limited to tokens and motion rules.
    - _Requirements: 11.1–11.6_
  - [ ]* 4.4 Lighthouse PWA and performance pass (target ≥ 90 on mobile).

- [x] 5. Deploy and docs
  - [ ] 5.1 Deploy to Netlify through the Netlify Kiro power when accounts and env vars are available. Smoke-test `?demo=1`. Track production deploys.
    - _Requirements: 10.1_
  - [x] 5.2 Update the README (Judges' TL;DR, live and demo links, screenshots, run steps, How Kiro built this, disclaimer, USDA credit).
    - _Requirements: 6/7 UI.8_

## Product pass: the ghost is the mechanic and the honesty mechanic

Spec first. Tasks 6.1 onward are implementation and are not started. No new network calls, accounts, nutrients or social features. Do not edit curated or USDA food data files.

- [x] 6. Meal reaction (R-A)
  - [x] 6.1 Add the pure `mealEffect` helper plus unit and fast-check tests.
    - _Requirements: 12.1–12.5_
  - [x] 6.2 Route all log paths through one store action that sets a transient `lastReaction`.
    - _Requirements: 12.1, 12.9_
  - [x] 6.3 Build the Today reaction strip: Boo recoil/fade scaled by `share`, distinct banished-by-this-meal reaction, calm reaction, one-line text, dismiss button, auto-quiet, reduced-motion static pose, always-mounted `role="status"`.
    - _Requirements: 12.2–12.8, 12.10_
- [x] 7. Range copy (R-B)
  - [x] 7.1 Add `gapCopy` plus tests that no output contains "0–" and that numbers match the gap.
    - _Requirements: 13.1–13.5_
  - [x] 7.2 Use `gapCopy` on Today, the suggestion card, Review totals, About and Ghost Week.
    - _Requirements: 13.6, 13.7_
- [x] 8. Trust explainer (R-D)
  - [x] 8.1 Add `TrustExplainer` (`<details>`) to Meal Review for photo, manual and demo reviews.
    - _Requirements: 14.1–14.6_
- [x] 9. Error and empty copy (R-E)
  - [x] 9.1 Give `DAILY_LIMIT` a distinct title and message, add a test that title ≠ message for every error code, and write the empty-state copy.
    - _Requirements: 15.1–15.5_
- [x] 10. Verification
  - [x] 10.1 Playwright at 390×844 and 1280×800 for the reaction (four log paths, reduced motion, dismiss), range copy on each surface, the explainer by keyboard, and `DAILY_LIMIT`; axe clean and no horizontal overflow. Run the claims-auditor over the new copy.
    - _Requirements: 12–15, 11.1–11.3_
- [x] 11. One error voice (R-F)
  - [x] 11.1 Rewrite the `ErrorCode` titles and messages in `src/services/errors.ts`, store notes, storage banners and Review, Today and Settings failure text to cause, retry statement, next action.
    - _Requirements: 16.1–16.7_
  - [x] 11.2 Add a unit test over every `ErrorCode` for the retry sentence, banned words and title ≠ message; extend the claims lint.
    - _Requirements: 16.8_
- [x] 12. Announced errors (R-G)
  - [x] 12.1 Use `role="alert"` for blocking failures and a mounted `role="status"` region for progress and info messages.
    - _Requirements: 17.1–17.4_
  - [x] 12.2 Add a test of the role for every `ErrorCode` and each other message surface, plus Playwright, axe and overflow checks at both viewports.
    - _Requirements: 17.5, 17.6_
- [x] 13. Explainer wording (R-I)
  - [x] 13.1 Replace "bundled list" in the Review explainer with the USDA FoodData Central wording and update its test.
    - _Requirements: 18.1–18.4_
- [x] 14. Show the math (R-J)
  - [x] 14.1 Add `src/domain/mathCopy.ts` (`mathRows`) using `scale` and `add` from `src/domain/interval.ts`, with the row, total and low-end sentences exactly as in Requirement 19.1 and 19.3.
    - _Requirements: 19.1–19.3, 19.5_
  - [x] 14.2 Add example tests and fast-check properties (tagged R-J) in `tests/unit` and `tests/property`: totals equal the ghost's `eaten`, manual rows never change the total, no percentages or accuracy words; plus a test over every Demo Mode sample.
    - _Requirements: 19.2–19.5_
  - [x] 14.3 Wire the output into the Review explainer (`src/ui/Review.tsx`) as plain rendering of the returned strings, with wrapping layout, no extra roles, and no network call.
    - _Requirements: 19.1, 19.6, 19.7_
  - [x] 14.4 Playwright at 390×844 and 1280×800 using demo samples: keyboard open, rows match the meter, no `/api/*` request, axe clean, no horizontal overflow.
    - _Requirements: 19.4, 19.6, 19.7_
  - [x] 14.5 Check the layout is screenshot-friendly (rows readable and unclipped at both viewports) and run the claims lint over the new copy.
    - _Requirements: 19.5, 19.6_
  - [x] 14.6 Add a `docs/kiro-log.md` entry for R-J, stating only what was run.
    - _Requirements: 19.1–19.7_
- [x] 15. Displayed ranges contain the exact range (R-K)
  - [x] 15.1 Route `reaction.ts`, `gapCopy.ts`, `mathCopy.ts`, `GhostWeek.tsx` and `ReactionStrip.tsx` through `display` and `displayLow`; remove any local rounding. Depends on nutrition-engine task 6.1.
    - _Requirements: 20.1–20.5_
  - [x] 15.2 Make "at or past the target" copy depend on the ghost state, and add unit tests that no screen string prints a floored low end at or above the target without Banished.
    - _Requirements: 20.3, 20.4_
  - [x] 15.3 Add a unit test that fails on `Math.round` or `toFixed` in gram formatting under `src/ui` and `src/domain`.
    - _Requirements: 20.5_
  - [x] 15.4 Update every affected Playwright assertion (Demo Mode samples, reactions, week trail, math panel, gap wording) at 390×844 and 1280×800, deriving expected values from fixtures and the rule.
    - _Requirements: 20.6_
  - [x] 15.5 Run `npm run check`, `npm run build` and the full Playwright suite, and add a `docs/kiro-log.md` entry stating only what was run.
    - _Requirements: 20.1–20.6_

