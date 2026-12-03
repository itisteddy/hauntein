# Implementation Plan

Constraints: no key values anywhere; no git; no deploy; `src/data/curated-foods.json` untouched.

- [x] 1. Pure module and tests
  - [x] 1.1 Create `scripts/hook-core.mjs` with the functions listed in the design.
    - _Requirements: 2.9, 2.10, 3.5_
  - [x] 1.2 Create `tests/unit/hook-core.test.ts` (examples plus one fast-check property). No process spawning.
    - _Requirements: 2.3, 2.5, 2.7, 3.4, 3.5_

- [x] 2. Scripts
  - [x] 2.1 Create `scripts/hook-log.mjs` (entry point; secret-scan fails closed with exit 2).
    - _Requirements: 2.2, 2.3, 2.8, 3.1, 3.2_
  - [x] 2.2 Create `scripts/hook-summary.mjs` and add `hook-summary` to `package.json` scripts.
    - _Requirements: 3.3, 3.4, 3.6_

- [x] 3. Agent file
  - [x] 3.1 Create `.kiro/agents/hauntein-dev.json` as specified; run `kiro-cli agent validate --path .kiro/agents/hauntein-dev.json`.
    - _Requirements: 1.1–1.5, 2.1–2.6_

- [ ] 4. Observe
  - [ ] 4.1 Run a short headless session: `kiro-cli chat --no-interactive --agent hauntein-dev "<small write and shell task>"`. Confirm the real `tool_input` path key and fix `extractPath` if needed.
    - _Requirements: 2.9, 4.2_
  - [ ] 4.2 Show a secret-scan block once, using a harmless fixture string that does not look like a real key, and confirm exit code 2 is logged.
    - _Requirements: 2.3_
  - [ ] 4.3 Run `npm run -s hook-summary`. Record the printed counts only.
    - _Requirements: 3.3, 4.1_

- [ ] 5. Docs
  - [x] 5.1 Write `docs/kiro-cli-agent.md` with the statements in Requirement 4, how to run the agent, and the `npm run build:mcp` and `FDC_API_KEY` notes (names only).
    - _Requirements: 4.2–4.4_
  - [ ] 5.2 Add a factual entry to `docs/kiro-log.md` from the observed counts. Link the doc from the README.
    - _Requirements: 4.5_

- [x] 6. Final check
  - [x] 6.1 `npm run check` passes, and the claims lint finds no brand name or banned phrase in the new files.
