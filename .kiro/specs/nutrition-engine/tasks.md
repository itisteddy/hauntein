# Implementation Plan

Run this spec first, after the Vite + TypeScript scaffold exists (task 1). Tasks execute in Kiro (CLI V3 `/spec run`, or the IDE task view). Each task names the requirements it covers.

- [ ] 1. Project scaffold and guardrails
  - [ ] 1.1 Create a Vite + React + TypeScript app with Tailwind, Motion, Zustand, Dexie, Vitest, fast-check, Playwright, zod, eslint and prettier. Add `.env.example` if missing (`GEMINI_API_KEY`, `FDC_API_KEY`). Confirm `.gitignore` excludes `.env*` but **not** `.kiro/`, and that `LICENSE` remains MIT.
    - _Requirements: shared (repo guardrails)_
  - [ ] 1.2 Add `scripts/claims-lint.mjs` and `scripts/secret-scan.mjs`, and wire both into `npm run check`.
    - _Requirements: 6.4 (claims language)_

- [ ] 2. Domain: intervals
  - [ ] 2.1 Implement `src/domain/interval.ts` (`interval`, `add`, `sum`, `scale`, `contains`, `width`, `fogLevel`, `display`), with RangeError on invalid input.
    - _Requirements: 5.1, 5.2, 5.5, 5.6, 5.7_
  - [ ] 2.2 Write property tests for Properties 1, 2, 3 and 11 (1,000 runs).
    - _Requirements: 5.1, 5.2, 5.6, 5.7_
  - [ ] 2.3 Write unit tests for display edge cases ("20 g" vs "18–27 g", 0, large values).
    - _Requirements: 5.2_

- [ ] 3. Domain: targets, ghost state, tightening
  - [ ] 3.1 Implement `resolveTarget` with presets, custom, per-kg and clinician paths, the 2.0 g/kg max, the 0.5 g/kg notice, the 20–250 g range, and kidney-flag behavior.
    - _Requirements: 2.1–2.7_
  - [ ] 3.2 Write a property test for Property 7.
    - _Requirements: 2.3–2.7_
  - [ ] 3.3 Implement `eatenForDay`, `gap` and `ghostState`.
    - _Requirements: 6.1–6.3_
  - [ ] 3.4 Write property tests for Properties 4 and 5.
    - _Requirements: 6.2, 6.3_
  - [ ] 3.5 Implement `tighten` (S/M/L thirds, weighed exact).
    - _Requirements: 5.3, 5.4_
  - [ ] 3.6 Write a property test for Property 6.
    - _Requirements: 5.3_

- [ ] 4. Checkpoint: run `npm test` and confirm all domain tests and properties pass. Ask the user if there are any questions. Run the Kiro IDE Correctness pass on requirements 2, 5 and 6 and log the results in `docs/kiro-log.md`.

- [ ] 5. Domain: suggestions
  - [ ] 5.1 Implement `suggest` (exclusions, appetite-hint ordering, combinations of ≤3, robust low-end coverage, partial fallback, deterministic tie-breaks). Accept `AppetiteHint` as an argument.
    - _Requirements: 7.1–7.6_
  - [ ] 5.2 Write property tests for Properties 8 and 9, plus unit tests for `gap.hi = 0` and an empty allowed list.
    - _Requirements: 7.1–7.5_
