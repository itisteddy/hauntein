# Kiro session log

Facts only. Append hook results, property failures and fixes, surface comparisons, and anything Kiro got wrong. Do not invent counterexamples or hook counts.

## Surfaces

- [ ] Kiro CLI V3
- [ ] Kiro IDE
- [ ] Kiro Web
- [ ] Kiro Crew

Notes:

- nutrition-engine tasks 1–5 were run in a non-interactive Kiro CLI session (Node v24.22.1, npm 11.21.1). Scaffold was written by hand (no create-vite) to keep existing files. `@playwright/test` is installed with `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`; no browsers were downloaded and no e2e tests exist yet.
- Scripts: `scripts/claims-lint.mjs` (src/ui and README.md; brand names stored reversed so the script holds none in plain text) and `scripts/secret-scan.mjs` (repo-wide, never prints matched values). Both wired into `npm run check`. Each was run once against a temporary file with a violation and exited 1; the temporary files were deleted.
- Design choices where the spec was silent: with a known weight, only the g/kg limits apply (no extra 20–250 g cap); under the kidney flag, non-clinician kinds return `OUT_OF_RANGE`; `SMALL` hint ranks fewest non-drinkable foods first, then volume; `LARGE` ranks like `NORMAL`; `MealLog` is `{ id, day, protein: Interval }`.

## Analyze Requirements / Correctness

- Kiro IDE Correctness pass for nutrition-engine requirements 2, 5 and 6 (task 4): skipped. This session was non-interactive and ran without the IDE. Requirements are covered by the unit and fast-check tests only.

## Hook runs

## Property-based tests (real counterexamples only)

- nutrition-engine tasks 1–5: property tests for Properties 1–9 and 11 in `tests/property/*.prop.test.ts`, with 1,000 runs for the interval core and Property 6, and 300–500 runs elsewhere. Every property passed on its first run, so no counterexample was found or fixed.
- Test count at the end: 69 tests in 9 files, all passing.

## Custom agents

## MCP / powers

## What Kiro got wrong

- Nothing observed in nutrition-engine tasks 1–5 beyond a first-pass `MAX_FOODS` constant left unused in `src/domain/suggest.ts`, which `tsc` flagged (noUnusedLocals) and was removed.
