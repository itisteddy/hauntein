---
inclusion: auto
---

# Testing

- Every EARS acceptance criterion maps to at least one test (unit, property, contract, or e2e).
- Pure domain functions get example tests *and* property-based tests (fast-check). Tag properties with the requirement they validate, matching the list in the nutrition-engine design.
- Run Kiro IDE Correctness on the nutrition-engine requirements when the IDE is available, and record any differences in `docs/kiro-log.md`.
- Contract tests for vision and FDC use recorded fixtures. No live network in CI.
- Playwright covers onboarding, Demo Mode meal review, tightening, accepting a suggestion, Ghost Week, export/delete, keyboard use, and an axe-core scan with zero serious violations.
- A contrast test asserts theme token pairs meet AA.
- A claims lint fails the build on banned medical phrases and medication brand names in `src/ui` and the README.

## Anti-reward-hacking

- No blanket try/catch whose only job is to make a test pass.
- No tests that only import a module and assert it exists.
- Do not weaken a property (fewer runs, looser tolerances, narrower generators, dropped invariants) just to make it pass. If a property must change, note why in `docs/kiro-log.md`.
- Do not invent a "bug found by PBT" in docs or the write-up. Log only real, shrunk counterexamples.
