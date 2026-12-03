# Implementation Plan

Depends on the project scaffold and on `src/domain/interval.ts` from `nutrition-engine`.

- [x] 1. Image preparation
  - [x] 1.1 Implement `src/services/image.ts` (≤768 px, JPEG re-encode to strip EXIF, ≤1.5 MB).
    - _Requirements: 3.1, 12.1_

- [x] 2. Vision function
  - [x] 2.1 Implement `netlify/functions/vision.ts`: size check, IP rate limit, Gemini call with a response schema, zod sanitizer that drops nutrient fields, one retry, and the error codes.
    - _Requirements: 3.2–3.4, 3.6, 12.1, 12.2_
  - [x] 2.2 Write a property test for Property 12 (fuzzed responses), plus contract tests against recorded fixtures.
    - Note: fixtures in `tests/fixtures/` are hand-written to the documented Gemini and FDC response shapes, not live recordings (no keys were available). See `tests/fixtures/README.md`.
    - _Requirements: 3.2, 3.3_

- [x] 3. FDC function
  - [x] 3.1 Implement `netlify/functions/fdc.ts`: search with data-type preference, protein extraction (nutrient 203), a 24 h cache, rate limit, and a server-side key.
    - _Requirements: 4.1, 4.3–4.7, 12.2, 12.3_
  - [x] 3.2 Write contract tests with recorded FDC fixtures (no live calls in CI).
    - Note: same hand-written fixtures as 2.2.
    - _Requirements: 4.1, 4.6_

- [x] 4. Client wrappers
  - [x] 4.1 Implement `src/services/vision.ts` and `src/services/fdc.ts` with Demo Mode fixture routing that makes no network calls when demo is on.
    - Missing keys: functions return `NOT_CONFIGURED` (HTTP 503); the client maps it to a `ServiceError` whose `fallbacks` are `['demo', 'manual']`.
    - _Requirements: 3.7, Demo Mode contract (see `ghost-ui`)_
  - [x] 4.2 Confirm `.env.example` lists `GEMINI_API_KEY` and `FDC_API_KEY` only, and that no key is committed.
    - _Requirements: 12.3_
- [ ] 5. One error voice in functions (R-F)
  - [ ] 5.1 Rewrite the message strings in `vision.ts`, `fdc.ts` and `lib/*` to cause, retry statement, next action, without changing codes or statuses.
    - _Requirements: 13.1–13.4_
  - [ ] 5.2 Add a contract test for the retry sentence and banned words.
    - _Requirements: 13.5_
- [ ] 6. Photo budget default (R-H)
  - [ ] 6.1 Change the `VISION_DAILY_CAP` default from 20 to 50 in `lib/caps.ts`, `README.md` and `.env.example`, and update the cap tests.
    - _Requirements: 14.1–14.5_
