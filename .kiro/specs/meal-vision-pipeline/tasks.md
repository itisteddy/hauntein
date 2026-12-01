# Implementation Plan

Depends on the project scaffold and on `src/domain/interval.ts` from `nutrition-engine`.

- [ ] 1. Image preparation
  - [ ] 1.1 Implement `src/services/image.ts` (≤1024 px, JPEG re-encode to strip EXIF, ≤2 MB).
    - _Requirements: 3.1, 12.1_

- [ ] 2. Vision function
  - [ ] 2.1 Implement `netlify/functions/vision.ts`: size check, IP rate limit, Gemini call with a response schema, zod sanitizer that drops nutrient fields, one retry, and the error codes.
    - _Requirements: 3.2–3.4, 3.6, 12.1, 12.2_
  - [ ] 2.2 Write a property test for Property 12 (fuzzed responses), plus contract tests against recorded fixtures.
    - _Requirements: 3.2, 3.3_

- [ ] 3. FDC function
  - [ ] 3.1 Implement `netlify/functions/fdc.ts`: search with data-type preference, protein extraction (nutrient 203), a 24 h cache, rate limit, and a server-side key.
    - _Requirements: 4.1, 4.3–4.7, 12.2, 12.3_
  - [ ] 3.2 Write contract tests with recorded FDC fixtures (no live calls in CI).
    - _Requirements: 4.1, 4.6_

- [ ] 4. Client wrappers
  - [ ] 4.1 Implement `src/services/vision.ts` and `src/services/fdc.ts` with Demo Mode fixture routing that makes no network calls when demo is on.
    - _Requirements: 3.7, Demo Mode contract (see `ghost-ui`)_
  - [ ] 4.2 Confirm `.env.example` lists `GEMINI_API_KEY` and `FDC_API_KEY` only, and that no key is committed.
    - _Requirements: 12.3_
