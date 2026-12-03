# Kiro session log

Facts only. Append hook results, property failures and fixes, surface comparisons, and anything Kiro got wrong. Do not invent counterexamples or hook counts.

## Surfaces

- [x] Kiro CLI V3 (kiro-cli 3.8.1, headless `chat --no-interactive --trust-all-tools --trust-workspace`, model auto)
- [ ] Kiro IDE
- [ ] Kiro Web
- [ ] Kiro Crew

Notes:

- nutrition-engine tasks 1–5 were run in a non-interactive Kiro CLI session (Node v24.22.1, npm 11.21.1). Scaffold was written by hand (no create-vite) to keep existing files. `@playwright/test` is installed with `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`; no browsers were downloaded and no e2e tests exist yet.
- Scripts: `scripts/claims-lint.mjs` (src/ui and README.md; brand names stored reversed so the script holds none in plain text) and `scripts/secret-scan.mjs` (repo-wide, never prints matched values). Both wired into `npm run check`. Each was run once against a temporary file with a violation and exited 1; the temporary files were deleted.
- Design choices where the spec was silent: with a known weight, only the g/kg limits apply (no extra 20–250 g cap); under the kidney flag, non-clinician kinds return `OUT_OF_RANGE`; `SMALL` hint ranks fewest non-drinkable foods first, then volume; `LARGE` ranks like `NORMAL`; `MealLog` is `{ id, day, protein: Interval }`.

- meal-vision-pipeline, ghost-week task 1, usda-fdc-mcp-power tasks 1.1, 1.2, 2.1, 3.1 were run in a second non-interactive Kiro CLI session with no network keys (`GEMINI_API_KEY`, `FDC_API_KEY` absent).
- Missing keys: both functions return HTTP 503 `NOT_CONFIGURED` without any upstream call (design table updated; it said `CONFIG_MISSING`). The client turns it into a `ServiceError` with fallbacks `demo` and `manual`. Non-JSON replies (no function behind `/api`) become `UNAVAILABLE` with the same fallbacks.
- Fixtures under `tests/fixtures/` are hand-written to the documented Gemini and FDC response shapes. They are not recordings. Some FDC ids in them are synthetic (`9990xx`). No fixture claims to be verified.
- The Gemini model id `gemini-3.8-flash` comes from the spec and was not checked against current Gemini documentation (no network use). Confirm it before the first live call.
- `src/data/curated-foods.json`: 28 foods built from remembered USDA values, not from the MCP tools. Every entry had `"verified": false` at that time. `fdcId` and `dataType` are recorded for 6 entries (hard-boiled egg, plain nonfat Greek yogurt, light tuna in water, farmed Atlantic salmon, roasted chicken breast, boiled lentils); the other 22 are `null` because the id was not certain. `CuratedFood.fdcId` in `src/domain/suggest.ts` became `number | null` for this. **Task 3.2 (nutrition-verifier / `verify_food_list`) is pending an FDC key.** Demo Mode fdc lookups use only entries that have an id. (superseded: see Update below)
- Not exercised: the real canvas path of `prepareImage` (unit tests use a fake codec; the Playwright check comes with the UI), installing the power in the Kiro IDE, and any live Gemini or FDC call.
- Added dependencies: `@modelcontextprotocol/sdk` (the MCP server, in the `packages/usda-fdc-mcp` workspace) and `zod` for that package. No `@netlify/functions` types: the functions use the standard `Request`/`Response` signature, and `netlify.toml` maps `/api/*` to them.

## Analyze Requirements / Correctness

- Kiro IDE Correctness pass for nutrition-engine requirements 2, 5 and 6 (task 4): skipped. This session was non-interactive and ran without the IDE. Requirements are covered by the unit and fast-check tests only.

## Hook runs

## Property-based tests (real counterexamples only)

- nutrition-engine tasks 1–5: property tests for Properties 1–9 and 11 in `tests/property/*.prop.test.ts`, with 1,000 runs for the interval core and Property 6, and 300–500 runs elsewhere. Every property passed on its first run, so no counterexample was found or fixed.
- Test count at the end: 69 tests in 9 files, all passing.

- meal-vision-pipeline Property 12 (`tests/property/vision-sanitizer.prop.test.ts`, 500 runs per property) and ghost-week Property 10 (`tests/property/cycle.prop.test.ts`, 1,000 runs on range and periodicity, 500 on the dose-weekday case). All passed on the first run, so no counterexample was found.
- Test count at the end: 148 tests in 18 files, all passing.

## Custom agents

## MCP / powers

- `packages/usda-fdc-mcp` (stdio, tools `search_foods`, `get_food`, `protein_per_100g`, `verify_food_list`) builds with `npm run build:mcp`. It is registered in `.kiro/settings/mcp.json` and packaged in `powers/usda-fooddata`. Started once without `FDC_API_KEY`, it printed the setup message and exited 1. It has never talked to the real FDC API. (superseded: see Update below)

## What Kiro got wrong

- Nothing observed in nutrition-engine tasks 1–5 beyond a first-pass `MAX_FOODS` constant left unused in `src/domain/suggest.ts`, which `tsc` flagged (noUnusedLocals) and was removed.

- `netlify/functions/vision.ts` first assigned `items = null` and then reassigned it in a try/catch. ESLint (`no-useless-assignment`) flagged it, and it became a small `parseCandidates` helper.
- An image-prep unit test used a size figure that fit under 2 MB at the second quality step, so the expected third step never ran. The test arithmetic was corrected (3.2 bytes per pixel), not the code.
- A `cycleStats` unit test added fourteen extra days by mistake and counted three logged days instead of one. The test setup was fixed.
- Task 3.1 says to build the list "using the MCP tools". That was not possible without a key, so the list is unverified (see above). (superseded: see Update below)

## ghost-ui tasks 1–3 and 4.1, ghost-week tasks 2.1–2.3

- Built the app UI (`src/ui`), storage (`src/services/db.ts`), Demo Mode (`src/demo`) and Ghost Week. Added dependencies: `@fontsource/atkinson-hyperlegible` (self-hosted open-license font), `@axe-core/playwright` and `fake-indexeddb` (dev only; the second runs Property 13 against the Dexie code in Node).
- Property 13 (`tests/property/storage.prop.test.ts`, 200 runs each on the memory and IndexedDB backends) passed on its first run. No counterexample was found.
- Deviations from the design doc: `Settings.target`/`targetGrams` are optional so every onboarding field can be skipped (Today then shows a "No target yet" state). `FoodItem.fdcId` can be `null` for curated entries not yet matched to FDC; the review chip says so and shows no source link. Demo "sample meal photos" are three bundled fixtures shown as buttons, not images.
- Playwright: `desktop` (1280×800) and `mobile` (390×844) projects against `npm run build && npx vite preview`. 58 tests per project, 116 total. Of six full runs, five passed completely. In one run, two desktop Ghost Week tests timed out inside `page.evaluate` and `click` while the machine's load average was about 12 because other Chromium processes were running. The next three runs passed with no change, so this is logged as load-related and not as an app bug. Each test fails on console `error` and `pageerror`, runs axe (WCAG 2.0/2.1/2.2 A and AA tags, zero serious or critical) on every screen it visits, and writes a full-page screenshot to `test-results/screenshots/<project>/<flow>-<step>.png`. A throwaway test with a low-contrast paragraph and an unnamed button confirmed axe reports `color-contrast` and `button-name`.
- One allowance in the console guard: Chromium logs "Failed to load resource" as a console error when a mocked `/api/*` call returns 4xx/5xx or is aborted. Only tests that call `allowApiFailureLogs()` skip that exact message for an `/api/` URL; any other console error still fails them.

### Bugs the e2e run found

- Settings controls (cadence radios, pause switch) and the hunger check-in updated the store only after the IndexedDB write finished. The controlled input snapped back for a moment and Playwright's `check()` reported "did not change its state". Fixed in `saveSettings` and `setCheckin` by updating the store first and writing after.
- After that fix, a test that reloaded right after a check-in failed once on mobile, because the write had not finished. The app was left as is, and the test now polls IndexedDB for the row before reloading.
- A keyboard-onboarding test tried to Tab to the "120 g" radio. Native radio groups are one tab stop, so the test now Tabs to the group and uses arrow keys. This was a test error, not an app bug.
- axe found no serious or critical violations on any screen on the first run. The token set (`muted` `#B9B3CC`, `line` `#8F89A6`) was chosen against the contrast test before the UI was built.

### Not done at that point

- ghost-ui 4.2, 4.3, 4.4 and 5.x were open (see the next section).

## ghost-ui 4.2, 4.3, 5.2 and user-testing fixes

Input: screenshot review plus a Lighthouse mobile run (performance 93, accessibility 100, best practices 96, SEO 82).

- **Ghost Week ring**: the old arcs used round caps, uneven stroke widths and dash patterns, which produced the cluster of white dashes. `src/ui/ring.ts` now computes seven arcs with equal sweep (360/7 − 6°) and equal gaps; strokes are solid with butt caps and colours come from CSS tokens. A pointer marks today. The `aria-label` text and the list remain. Checks: `tests/unit/ring.test.ts` (count, equal sweep and gaps, no overlap) and `tests/e2e/polish.spec.ts` (equal `getTotalLength`, one today arc and marker, no dash arrays, token colours).
- **Bottom nav**: `.screen` bottom padding is now `5.5rem + env(safe-area-inset-bottom)`, the tab bar adds the same inset, and the viewport meta has `viewport-fit=cover`. e2e scrolls to the bottom of Today, Review, Ghost Week and Settings and checks `elementFromPoint` at the last control's centre and that the last content block ends above the nav, at 390×844 and 1280×800. I did not confirm that this test fails against the old 6rem padding, so it may not have caught the original problem.
- **Head and assets**: `public/favicon.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` (PNGs rendered from the SVG with Playwright's Chromium), `manifest.webmanifest`, `robots.txt`; description and theme-color meta tags. e2e requests each linked asset and expects 200; the existing console-error guard covers the old `/favicon.ico` 404.
- **Performance**: Review, Ghost Week, Settings, About, the demo samples and the demo seed load on demand. Dexie is imported on first storage open. `motion` uses `LazyMotion` with `m` components and loads `domAnimation` as a separate chunk. Fonts import only the `latin` subsets (`font-display: swap` was already set by the package). Main chunk went from 609.8 kB to 394.0 kB, and the build prints no 500 kB warning. I did not re-run Lighthouse, so the TBT, unused-JS, render-blocking and CLS numbers are not re-measured. No font preload was added.
- **Haunted polish (4.3)**: done by hand against the haunted-ui steering, not by running the haunt-designer subagent. Fog is now a CSS cloud behind Boo whose opacity (0 to 0.8) and scale follow `fogLevel` (`src/ui/fog.ts`, unit-tested). The meter has tick marks, a glowing low-estimate bar, a striped possible-range bar and a legend. Banished adds a one-shot glow and three sparkles (about 1.6 s, no flashing); with `prefers-reduced-motion` there are no sparkles and the static badge shows. The tokens and the contrast test are unchanged. I viewed the mobile screenshots of the ring and the fog; the fog is subtle at moderate uncertainty.
- **Claims audit (4.2)**: the claims-auditor subagent read `src/ui/**` and `README.md`. No findings in `src/ui`. Two low findings in the README (disclaimer lacked "talk to your care team"; "need a trustworthy protein picture" wording) were fixed. It also noted that Demo Mode skips the first-launch disclaimer screen because settings are seeded; this was left as is, and the disclaimer is on About. It did not read strings outside `src/ui` (service error messages, `PRIVATE_MODE_BANNER`, sample names).
- **README (5.2)**: status, setup, environment, feature status and a factual "How Kiro built this" section replace the scaffold text. The live URL stays `[FILL AFTER DEPLOY]`. Screenshots are not added.
- **Tooling**: `playwright.config.ts` now starts `vite preview` with `--bypass-lock`, because another preview process for this project was already running on port 4174 and blocked the test server.

## Demo first impression, demo disclaimer banner, load-time tweaks

- **Seeded demo day (`src/demo/seed.ts`)**: Demo Mode now also seeds two meals for today: the yogurt/egg/tuna sample (protein per 100 g from the bundled list, matched by `curatedSearch`) and a 100–160 g roasted chicken portion. One meal could not do it: its protein range is about 26–53 g against the 100 g target, which stays Haunting, and Lingering needs the upper bound to reach the target. With both meals Today opens Lingering with a visible range, fog and a "to go" range. In Lingering the lower end of the gap is 0 by definition, so the text reads "0–N g to go". The 14 prior days are unchanged. Exit-discard behaviour is unchanged (the existing exit and no-leak tests pass).
- **Tests changed deliberately**: demo `Today` now expects Lingering (`demo.spec`); Ghost Week expects today's segment as LINGERING instead of NONE (`week.spec`); the two Banished tests (`today.spec`, `polish.spec`) use a 60 g custom target instead of 40 g, because the seeded lower bound (about 57 g) already exceeded 40 g; the "removed meal" test compares the eaten text before and after instead of the literal "100 g to go" and removes the newly logged meal by name. The Haunting-with-suggestion test now starts from a fresh onboarding (non-demo). New tests: truly empty Today outside demo (Haunting, 0 g, fog opacity 0, "Nothing logged" line, no Logged today list), Demo Mode opens Lingering with range, fog and a "N–M g to go" format, and `tests/unit/demo-seed.test.ts` (today's seed is Lingering with a real range; 14 prior days; no dose-amount fields). No assertion was loosened.
- **Demo disclaimer banner (`App.tsx`, `copy.ts`)**: a compact notice (food logging and education, no medical or dosing advice, talk to your care team) shows at the top of every demo load until dismissed. Dismissal is kept in `sessionStorage` for the tab and nothing is stored in the app database. It does not block the page. e2e: banner text, the demo stays usable (meter and three sample buttons visible), dismiss removes it and it stays gone across tabs; the "Try demo" test expects it too. The first-launch disclaimer screen is unchanged for normal use.
- **Load time**: dropped the `@fontsource` CSS imports (which also shipped `.woff` fallbacks) in favour of two `@font-face` rules for the Latin 400 and 700 `.woff2` files only, and added a small Vite plugin (`preloadMainFont` in `vite.config.ts`) that injects a `<link rel="preload" as="font">` for the hashed 400 file into the built HTML. Both weights are used (regular text, bold headings), so none was removed. Motion features were already deferred through `LazyMotion` in the previous round. The `.woff` files no longer appear in `dist/`, and the CSS file went from 17.91 kB to 17.75 kB, so the render-blocking CSS barely changed. I did not run Lighthouse this round, so the effect on render-blocking time, unused JS and CLS is not measured. The banner renders in the same pass as the screen and does not cause a layout shift by itself, but that is untested too.
- **Results**: `npm run check` passes (178 unit tests, 2 added). `npm run build` passes. `npm run test:e2e` passes 138 of 138 (69 per project). One earlier full run had two mobile `states.spec` failures that passed when re-run alone and in the next full run; this was not investigated further and is logged as load-related, as before.

## Run index (orchestration facts, recorded by the operator)

All application code, tests and spec checkbox updates were written by Kiro CLI 3.8.1 (V3 engine, model `auto`) in five headless sessions started from the repo root. The operator wrote the prompts, ran the verification commands again, and made the commits. The operator did not edit app source. Prompts are kept outside the repo in `/workspace/kiroween/kiro-runs/p1.txt` … `p5.txt`.

| # | Prompt scope (vibe/spec instruction) | Commit |
|---|---|---|
| 1 | nutrition-engine tasks 1–5 (scaffold, intervals, targets, ghost state, tightening, suggestions, PBT) | c841300 |
| 2 | meal-vision-pipeline (all), ghost-week task 1, usda-fdc-mcp-power 1.1/1.2/2.1/3.1 (no keys, fixture-based) | b411ce7 |
| 3 | ghost-ui tasks 1–3, ghost-week UI 2.1/2.2, Playwright e2e (desktop 1280×800 and mobile 390×844) with axe and console-error guards | 86e3d9a |
| 4 | user-testing fixes from screenshot review and Lighthouse: ring geometry, nav overlap, favicon/manifest, code-splitting, haunted polish, claims audit (4.2), README (5.2) | 54bf4a5 |
| 5 | demo opens Lingering, demo disclaimer banner, font preload | 49de956 |

- Steering files (`.kiro/steering/*`) and specs were loaded through `--trust-workspace`. Each prompt told Kiro to read the steering first.
- **Hooks:** `.kiro/hooks/*.json` were present. Headless sessions don't show whether IDE file-save hooks ran, so no hook run counts are claimed here.
- **Not done:** the Kiro IDE Correctness pass, installing the power in the IDE, and the nutrition-verifier run with a live FDC key.
- **Credits:** no credit or usage-limit message appeared in any of the five runs.

### Favicon fix

- Netlify served its own logo for `/favicon.ico` because the origin had none. Added `public/favicon.ico` (16/32/48 px, downscaled from `icon-512.png`) and a `<link rel="icon" href="/favicon.ico" sizes="48x48">` in `index.html`, keeping the SVG icon link.
- `tests/e2e/polish.spec.ts` now asserts `/favicon.ico` returns 200 with an `image/x-icon`, `image/vnd.microsoft.icon` or `image/png` content type, replacing the old "not an image" assertion.

### NOT_CONFIGURED hardening (vision, fdc)

- Live symptom: with no env vars set by us, `POST /api/vision` returned 400/502, which are only reachable after the key check. The source check (`if (!key)`) was correct for unset keys, and it was only unit-tested with `env: {}`. We could not inspect the deployed runtime env, so the exact value that passed the check is not confirmed. Any truthy non-key value (whitespace, a literal `undefined`, a placeholder) would pass the old check and reach Gemini, which then rejects it (the quick 502).
- Fix: `netlify/functions/lib/env.ts` adds `readApiKey` (trims, rejects empty, whitespace-containing, under 8 characters, `undefined`/`null`/`false` and placeholder-style values) and `runtimeEnv`, a Proxy that reads `process.env` on each access instead of holding the object from module load. Both `vision.ts` and `fdc.ts` use them. The 503 code and message are unchanged, and no key values are logged.
- Tests: vision unit tests cover absent, empty, whitespace-only, `undefined` and placeholder keys with a valid body (and a bad body), with zero upstream calls. FDC has the same cases. A fake key `fake-key` still works.

### Security headers and 404 page

- The live site sent no CSP, framing, sniffing, referrer or permissions headers, and unknown paths showed Netlify's default 404.
- `netlify.toml` now sets, for `/*`: a CSP (`default-src 'self'`, scripts from self only, inline styles allowed for Motion, `img-src` with `data:`/`blob:`, `connect-src 'self'`, `frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and a Permissions-Policy that allows camera for same origin and disables microphone, geolocation and other unused features.
- Added `public/404.html` (Boo-themed, no scripts). Netlify serves it with status 404 for unknown paths. No `/* → /index.html` rewrite was added, so probes such as `/.env` still return 404.
- Not verified against the live deploy; no tests changed. The "Powered by Netlify" badge is handled in project settings.

### Vision: Netlify AI Gateway SDK, cheaper model, smaller images (step A of 3)

- Cause of the live 502 `VISION_UPSTREAM`: `/api/vision` called `generativelanguage.googleapis.com` with `fetch`, but on Netlify Free `GEMINI_API_KEY` is a gateway key, which Google rejects.
- `netlify/functions/vision.ts` now uses `@google/genai` (3.6.1, new dependency) with `new GoogleGenAI({})` and `models.generateContent`. Checked in `node_modules/@google/genai/dist/node/index.mjs`: the no-arg Node client reads `GEMINI_API_KEY` and `GOOGLE_GEMINI_BASE_URL` from `process.env` (`getEnv('GOOGLE_GEMINI_BASE_URL')` feeds `getBaseUrl`). So no explicit `httpOptions.baseUrl` is passed.
- `readApiKey` still runs first, so a missing or placeholder key returns 503 `NOT_CONFIGURED` before any SDK call. `VisionDeps.fetch` is replaced by `generate(request)`; tests inject a fake and never reach the network. 405, 400, 413, 422, 502, the burst limiter, `sanitizeCandidates` and the no-nutrients prompt are unchanged.
- Model: `gemini-3.1-flash-lite` (cheapest text-output flash vision model in Netlify's gateway list, $0.25 / $1.50 per 1M input / output tokens, per api.netlify.com/api/v1/ai-gateway/providers/detailed). Optional `VISION_MODEL` override, accepted only if it matches `/^[a-z0-9.\-]+$/`. The gateway list was not re-fetched in this step.
- Request: `maxOutputTokens` 400, temperature 0.2, JSON response schema, `thinkingConfig.thinkingLevel = MINIMAL` (the SDK type for this config offers `thinkingBudget` and `thinkingLevel`; the level was chosen because Gemini 3 models use levels; not tried against the live gateway), `httpOptions.timeout` and an `AbortSignal.timeout` of 8 s.
- Sizes: client `MAX_SIDE_PX` 1024 to 768 (same JPEG quality steps); `MAX_IMAGE_BYTES` 2 MiB to 1.5 MiB for client and server. Unit tests and the meal-vision-pipeline spec text were updated to the new numbers. The image-prep test arithmetic now uses 768 px and 5 bytes per pixel.
- Not done: daily caps (next step), a live call, deploy, e2e run.


### Vision: hard server-side caps in Netlify Blobs (step B1 of 3)

- Why: the Netlify Free plan has 300 credits per month as a hard limit, and AI usage costs $1 = 180 credits, so photo reads need caps that hold across function instances and fail closed.
- `@netlify/blobs` 11.1.12 added. API checked in `node_modules/@netlify/blobs/dist/main.d.ts`: `getStore({ name, consistency: 'strong' })`, `getWithMetadata(key, { type: 'json' })` returning `{ data, etag }`, and `setJSON(key, data, { onlyIfNew } | { onlyIfMatch })` returning `{ modified }`.
- `netlify/functions/lib/caps.ts`: store `vision-caps` with three JSON counters: `ip/<UTC date>/<24 hex chars of SHA-256(ip)>`, `day/<UTC date>`, `month/<UTC year-month>`. No raw IP is stored. Defaults 3 / 50 / 300 (the daily default was 20 until Dec 2026, see the R-H step below) via `VISION_IP_DAILY_CAP`, `VISION_DAILY_CAP`, `VISION_MONTHLY_CAP`; only digit strings are accepted, otherwise the default is used, and values are clamped to 1000.
- Increment: read count and etag, write count+1 only if the etag still matches (`onlyIfNew` when the key is missing), up to 6 attempts, then a `CapUnavailableError`. Slots are taken in order IP, month, day before the Gemini call. A failed upstream call still counts. If a later counter denies, earlier ones are decremented best effort; a failed refund only makes caps stricter. Each Blobs call has a 2.5 s timeout.
- Fail closed: any store error, timeout, missing Blobs configuration or exhausted retries gives 503 `CAP_UNAVAILABLE` and no Gemini call. A reached cap gives 429 `DAILY_LIMIT` with `retryAfter` and `Retry-After` (seconds to next UTC midnight, or next UTC month start for the monthly counter). The body does not say which counter tripped and has no counts.
- Order in `handleVision`: 405, key check (`NOT_CONFIGURED`), burst limiter, body size and validation (400/413), cap reservation, upstream call. 400, 413 and `NOT_CONFIGURED` do not touch the store.
- Test-only header `x-hauntein-cap-override: <non-negative int>`: effective limit of all three counters is `min(configured, override)`, so it can only make a request stricter; malformed values are ignored. `0` always gives 429 without a Gemini call, which lets the live 429 path be checked without spending calls.
- `DAILY_LIMIT` and `CAP_UNAVAILABLE` added to `ERROR_CODES` with messages and fallbacks `['manual', 'demo']`. No UI changes (next step).
- Tests: `tests/unit/caps.test.ts` (in-memory store, injected clock: per-IP, daily, monthly, day and month rollover, parallel takes, injected ETag conflicts, exhausted retries, refund, no raw IP, config parsing, override, fast-check property that N takes against cap C allow exactly min(N, C)) and new cases in `vision.contract.test.ts`. No real Blobs or upstream calls. Not verified against live Blobs; not deployed.

### UI for the photo budget errors (step B2 of 3)

- `src/ui/store.ts` `toDraftError`: `DAILY_LIMIT` is not retryable (no "Try again"); `CAP_UNAVAILABLE` stays retryable. `DraftError` now carries the error `code`.
- `src/ui/retry-hint.ts` (pure, unit-tested in `tests/unit/retry-hint.test.ts`): for `DAILY_LIMIT` the hint is "within the hour", "about N hours (UTC midnight)", "about 2 days", or "next month" (over 2 days); other codes keep "Try again in about N min."
- `src/ui/Review.tsx`: titles "Boo has read all the photos for now" (`DAILY_LIMIT`) and "Boo is resting from photos" (`CAP_UNAVAILABLE`); button order Try Demo Mode, Add by hand, (Try again), Back to Today. Same `ErrorState` (`role="alert"`).
- Checked end to end: "Add by hand" from the error reaches a saved meal; "Try Demo Mode" goes to `?demo=1` and shows the demo badge. No fix was needed.
- `tests/e2e/errors.spec.ts`: four mocked-response tests (hours hint, manual entry, no Try again, no overflow, axe; month wording; demo mode; `CAP_UNAVAILABLE` with Try again). No real API calls. `npm run check`, `npm run build` and the full Playwright suite (146 tests, both projects) pass. Not deployed.


### Product pass, step 1 of 4: specs first (no app code)

- Goal: make "the ghost is the mechanic" and the honesty rule visible on screen (Gemini names food and a portion range; protein comes from the curated list or USDA; ranges always shown; Banished only when the low end clears the target).
- `ghost-ui` gained requirements 12–15 (meal reaction, clear range copy, trust explainer, error and empty copy), a design section and unchecked tasks 6–10. `ghost-week` gained requirements 16–17 (haunting trail, "week banished", shared wording and empty copy), a design section and unchecked tasks 3–5.
- Decision: "week banished" means at least 3 logged days in the current week or cycle and every logged day Banished by the low estimate. The cycle model has no week-level threshold, so the 3-day minimum is a new, named constant; unlogged days are not counted as misses.
- `.kiro/steering/haunted-ui.md` gained a short section on reaction motion, gap wording, state-not-by-colour and error copy.
- No app code, tests or food data changed. Nothing deployed.


### Product pass, step 2 of 4: meal reaction (R-A) and range copy (R-B)

- `src/domain/reaction.ts`: pure `mealEffect(before, after, target)` and `reactionLine`. Gain is measured on the LOW end; `share` = lowGain / prior low gap (1 when the meal banishes the ghost or the gap was 0). Kinds: `BANISHED_BY_MEAL` (state changes to Banished), `BIG` (share ≥ 0.5, a threshold chosen here), `SOME`, `CALM` (share < 0.15, gain 0, or already Banished). `src/domain/gapCopy.ts`: pure `gapCopy(target, eaten)` returns state, headline and detail. A gap that would start at 0 reads "Up to N g to go"; under 1 g reads "Less than 1 g to go".
- `logMeal` in the store is the only log path (photo review, manual, demo sample, accepted suggestion). It sets a transient `lastReaction` (not saved, not exported), cleared by `go`, `removeMeal`, delete, and the dismiss button. Paused tracking or no target gives no reaction.
- `ReactionStrip` sits under Boo on Today. An always-mounted `role="status"` (sr-only) region carries the same words. Boo recoils in proportion to `share`; under reduced motion it is a static pose (`data-pose`) with the same text. It quiets after 8 s.
- `gapCopy` is used on Today (meter and suggestion card), the Review totals ("After this meal: ...") and a worked example on About. Ghost Week has no gap text yet, so nothing changed there (ghost-week spec tasks).
- Boo's `testId` prop keeps test ids unique when a second ghost is on the screen.
- Tests: `tests/unit/reaction.test.ts`, `tests/property/reaction.prop.test.ts` (banished only when low end crosses; share monotonic in low gain; no range starting at 0), `tests/e2e/reaction.spec.ts`, `tests/e2e/gapcopy.spec.ts`. Old "N g to go" assertions updated. `npm run check`, `npm run build`, and the full Playwright suite (182 tests, both projects) pass. No network calls added; not deployed. Tasks 8-10 (trust explainer, error copy, claims audit) are left for later steps.


### Product pass, step 3 of 4: week banished and the haunting trail (R-C)

- `src/domain/cycle.ts`: pure `weekTrail(logs, today, doseWeekday | null, target)` and `weekSummary(trail)`, with the named `WEEK_BANISHED_MIN_DAYS = 3`. Statuses come from `ghostState`, so a day is Banished only when its low estimate reaches the target. Days with no meals are `NOT_LOGGED` (never Haunting), later days `AHEAD`. A week is banished only with at least 3 logged days that are all Banished; zero logged days is never banished. `hitRate` and `MIN_LOG_DAYS` are unchanged.
- Decision: the non-weekly calendar week starts on Monday, to match the ring already on the screen. The design doc said Sunday; it now says Monday.
- `src/ui/GhostWeek.tsx`: `WeekSummaryCard` (banished Boo, with the existing static badge under reduced motion, and "Every logged day cleared the target at the low estimate. N logged days."; otherwise a neutral count, or "No meals logged this week yet" with a "Log a meal" button) and `HauntingTrail` (seven rows, each with a distinct SVG shape plus a text label, a Today marker, names like "Day 3, Wednesday: Lingering", and a detail line using `gapCopy`). The `role="status"` region is mounted empty and filled shortly after the week first reads as banished. The ring and hit-rate sections are unchanged.
- Demo Mode only: `?demo=1&week=banished` (`demoWeekVariant` in `src/services/mode.ts`, `buildDemoData(today, 'banished')`) seeds a banished week. Without `demo=1` the parameter does nothing.
- Tests: `tests/unit/week-trail.test.ts`, `tests/property/week-trail.prop.test.ts`, seed cases in `tests/unit/demo-seed.test.ts`, `tests/e2e/trail.spec.ts` (in-progress, banished, reduced motion, calendar fallback, check-in, axe, overflow, no console errors; both viewports). `npm run check`, `npm run build` and the full Playwright suite (194 tests) pass. No network calls added; no curated food data touched; not deployed.


### Product pass, step 4 of 4: trust explainer (R-D) and error/empty copy (R-E)

- `src/ui/Review.tsx` `TrustExplainer`: native `<details>` titled "Why you can trust this number", closed by default, above the meal total. It says the photo model only named the food and a portion range, protein comes from the curated list or USDA FoodData Central (source links stay on each item), the range is always shown, only the low end counts toward banishing the ghost, and any food or portion can be changed. No percentages. Manual-only reviews say no photo was read; Demo Mode samples are described as ready-made.
- `src/services/errors.ts` now exports `errorTitle` and `errorMessage`. `DAILY_LIMIT` title is "Boo's photo allowance is used up" and the message gives the next actions; the reset hint is still appended. `VISION_SCHEMA` message no longer repeats the default title. `Review.tsx` takes its title from `errorTitle`. Light mischief added to Today empty, week empty and no-target copy and a few error messages; no medical wording.
- Tests: unit check that title and message differ for every error code; `tests/e2e/trust.spec.ts` (demo and manual reviews, collapsed by default, Enter/Space and tap, content, axe, no overflow, zero API requests); `errors.spec.ts` checks `DAILY_LIMIT` title ≠ message. Changed-copy assertions updated. README Judges' TL;DR gained a short honesty-mechanic paragraph. `ghost-ui` tasks 8 and 9 ticked; task 10 (verification and claims-auditor pass) left open.
- Whole pass (steps 1-4): meal reaction, range copy, week banished and haunting trail, trust explainer, error/empty copy. No network calls, accounts or nutrients added; no curated or USDA data edited; not deployed.
- Results: `npm run check` and `npm run build` pass; full Playwright suite 196 tests passed before a one-line assertion fix in `errors.spec.ts`; that file was rerun after the fix.


### Product pass, step 5 of 5: claims audit and verification

- Ran the `claims-auditor` subagent (read-only) over `src/ui/**`, `src/domain/gapCopy.ts`, `src/domain/reaction.ts`, `src/services/errors.ts` and `README.md`. It ran headless. It did not read `src/demo/**`, curated food names, `index.html`, the manifest or the claims-lint script.
- Found no brand names, treatment or dosing claims, shame or "eat less" wording, and no "0–N g to go". Banished was tied to the low estimate everywhere it checked. It reported 7 findings.
- Changed (smallest copy edits): the model-confidence percentage on item cards is now a qualitative line ("fairly clear" or "unsure, check the name and portion"); the Ghost Week patterns card drops its percentage and says "banished at the low estimate on N of M logged days" ("Patterns appear after N days of logs"); "Why you can trust this number" is now "How this range is made" (UI, README, ghost-ui requirement 14, tests); "come only from USDA" in About and "Every protein gram comes from USDA" in the README now say values come from USDA FoodData Central and never from the photo reader, and the explainer says "bundled list" (the bundled values are not all USDA-verified yet); "Boo will keep the lantern lit" is "Boo keeps the lantern lit"; the README "dose-day aware" suggestion line now describes adapting to the user's own hunger check-ins. Tests updated for each changed string.
- Not changed: the Demo Mode shortcut on the first screen shows a dismissible disclaimer banner instead of requiring "I understand" first. This is older behaviour and a product decision, so it is left for the owner.
- Task 10.1 in `ghost-ui` ticked. `ghost-week` had no open tasks.
- Results: `npm run check` (241 unit and property tests) and `npm run build` pass; full Playwright suite 198 passed after updating one assertion in `trust.spec.ts`. No network calls added, no food data edited, not deployed.


### Product pass, step 6: reaction layout, before→after line, explainer position, header fix

- `ReactionStrip`: text now uses the full card width (ghost and text on one row, Dismiss on its own row below with a 44 px target). It shows a `reaction-change` line, "Haunting → Lingering" or "Still Lingering", from the existing `stateBefore`/`stateAfter`, repeated in the `role="status"` text. The old "Now: …" line is replaced by it. The static ghost gets fog proportional to the low-end share (none when Banished) on top of the existing opacity and shift; with motion allowed a single recoil/fade plays once. Test ids unchanged, plus `reaction-change`.
- `Review.tsx`: "How this range is made" now sits right under the item list, before "Add a food by hand" and the Log button. Still collapsed by default.
- `netlify.toml`: removed `bluetooth=()` and `interest-cohort=()` from Permissions-Policy. No test asserted the old value.
- Tests: `reaction.spec.ts` (before→after, text width, Dismiss size, no overflow, axe, reduced-motion fog), `trust.spec.ts` (explainer before the Log button and the manual form in DOM order). No network calls, no food data edited, not deployed.


### Step 7: CSP eval issue (Lighthouse best-practices 96 → 100)

- Cause: zod v4 probes JIT support with `Function('')`. Our CSP (`script-src 'self'`) blocks it, and Chrome logs a `ContentSecurityPolicyIssue` (`kEvalViolation`) on every load.
- Fix without loosening the CSP: `src/zodConfig.ts` calls `z.config({ jitless: true })` and is the first import in `src/main.tsx`. Netlify functions run in Node where the CSP does not apply, so they are unchanged.
- Test: `tests/e2e/csp.spec.ts` (both viewports) attaches a CDP session with `Audits` enabled, loads `/` and `/?demo=1`, walks Today → Ghost Week → Settings, and applies the netlify.toml CSP to documents (`vite preview` sends none; without this the test passed even without the fix) and asserts no `ContentSecurityPolicyIssue`, no `securitypolicyviolation` events and no CSP console messages.
- No network calls added, no food data touched, not deployed.


### Step 8: demo matching bug (lentils matched to cod)

- Cause: `curatedSearch` scored by shared tokens, so the generic word "cooked" tied "Cooked lentils" with "Cod, Atlantic, cooked" and the alphabetical id tie-break put cod first (22.83 g per 100 g instead of 9.02), inflating the sample range to about 23-41 g.
- Fix in `src/services/match.ts` (no network): the generic words cooked, boiled, roasted, grilled, baked, fried, raw, fresh, plain, sliced, canned, whole, and, with, the are ignored for scoring unless the query is only such words. Order is distinctive-token matches, then exact preparation matches, then cooking-method synonyms (cooked~boiled~roasted, tie-breaks only), then id. Simple plurals are folded (lentils~lentil, eggs~egg, -ies). At most 5 results, deterministic.
- Tag audit of `src/data/curated-foods.json`: read every entry. `lentils-cooked` already had `["plant"]` (fixed by the other worker before this step); the rest (egg, dairy, fish, meat, soy+plant, nuts+plant) are consistent with the `TAGS` enum used by the exclusion UI. No data file changes were needed or made.
- Effect on Demo Mode: "Chicken and lentils" now sums about 34-63 g for the whole plate (lentils alone 9-16 g instead of 23-41 g); the seeded day stays Lingering. The e2e test "the default Demo Mode day is banished by the sample meal" was wrong after the fix (the low end no longer clears the 100 g target on top of the seeded meals); it now asserts Lingering and the `BIG` reaction, and is renamed. The lower-target banished reaction test is unchanged.
- Tests: `tests/unit/match.test.ts` (every sample label matches the expected food first, "Cooked lentils" → "Lentils, boiled", plural folding, at most 5 and deterministic, sample ranges equal ranges computed from expected foods and the lentil range is about 9-16 g), `tests/property/match.prop.test.ts` (adding generic words never changes the first result when the distinctive words single out one food; a generic word never lifts a food lacking the distinctive word). Cases where several foods share the distinctive word may reorder by preparation match, by design.
- Results: `npm run check` (247 tests) and `npm run build` pass; Playwright 204 passed and 2 failed (the reaction test above); after the test change `reaction.spec.ts` passes 28/28 and the other 176 tests were unchanged.

## Update, Dec 2, 2026 evening

Records the live state. Earlier entries are kept as history; the ones marked "superseded" above are replaced by this section.

### Live USDA verification of the curated list

- All 28 curated foods were checked against live USDA FoodData Central on Dec 2, 2026 (commit 19e0128). Every entry now has `fdcId`, `dataType`, USDA protein and kcal per 100 g, and `verified: true`.
- Three stored ids from the earlier remembered-values list were wrong and were corrected.
- The check used the repo's own `verifyFoodList` from `packages/usda-fdc-mcp`, run against the live API from an operator-side script.
- Not done: the MCP server was not exercised through the Kiro IDE, the power was not installed in the IDE, and the `nutrition-verifier` agent was not run as an agent.

### Live deploy and photo reads

- Live at https://hauntein.netlify.app (Demo Mode: `/?demo=1`), Netlify free plan, auto-deploy from `main`. It was not deployed through a Kiro Netlify power.
- `/api/fdc` returns live USDA matches (`FDC_API_KEY` is set on Netlify, server-side only).
- Real photo reads were exercised on the live site on Dec 2, 2026: two real meal photos returned labels and portion ranges, and no nutrients from the model. Server-side caps (3 per IP per day, 20 per day at the time, 300 per month) stay in force. The daily default is now 50.

### Live test totals

- `npm run check`: 247 unit and property tests pass.
- Playwright: 206 tests (103 per viewport, 1280x800 and 390x844) pass locally and passed 206/206 against the live site on two runs.
- Live mobile Lighthouse on `/` and `/?demo=1`: 100 performance, 100 accessibility, 100 best practices, 100 SEO.

### Bugs found during live verification

1. A CSP `eval` violation from zod's JIT probe. Fixed with `z.config({ jitless: true })`; the CSP is unchanged. A CDP Audits e2e test covers it.
2. Demo Mode sample "Cooked lentils" matched "Cod, Atlantic, cooked" because the generic word "cooked" tied with "lentils". The matcher now ignores generic preparation words, and the sample range went from 23–41 g to 9–16 g. A regression test covers it.

Both were fixed by Kiro CLI with regression tests.

### Still not observed

- Hook run counts: none observed, none claimed.
- IDE Correctness pass, Kiro Web and Kiro Crew: not used.

### Error voice, announced errors, photo budget, explainer wording: spec pass (step 1 of 3)

- Specs and steering only; no app code or tests changed in this step. Added ghost-ui Requirements 16–18 (one error voice, announced errors, explainer wording) and meal-vision-pipeline Requirements 13–14 (function message voice, `VISION_DAILY_CAP` default 20 → 50), with design notes and unchecked tasks. `.kiro/steering/haunted-ui.md` now states the error pattern and the alert/status rule.
- Cost reasoning recorded: about 0.09 credit typical and 0.33 credit worst case per accepted read on Netlify Free. The monthly cap of 300 binds, so the worst case is about 100 credits.
- Implementation and tests follow in steps 2 and 3. Not yet done.

### Error voice, announced errors, photo budget, explainer wording: implementation (step 2 of 3)

- R-F: `src/services/errors.ts` rewritten to cause, retry statement, next action; titles are distinct and carry no banned words. The same voice applies to store notes, the search-failure note, the storage banner (`PRIVATE_MODE_BANNER`), the Review no-match text and Settings. Function messages live in `netlify/functions/lib/messages.ts` (`FN_MESSAGES`) and are used by `vision.ts` and `fdc.ts`; `lib/http.ts` and `lib/caps.ts` hold no user-facing text. Codes, statuses and response shapes are unchanged. `UNAVAILABLE` no longer offers a retry button, because its message says retrying will not help.
- `src/ui/retry-hint.ts` now adds only timing ("It resets in about 5 hours (UTC midnight).", "Suggested wait: about 2 min."), so it neither repeats nor contradicts the message. `DAILY_LIMIT` says "The photo budget is used up", since it also covers the monthly cap.
- R-G: `ErrorState` puts `role="alert"` on the title and message only (not the buttons). The storage banner is `role="alert"`. The Review match area and the per-food note are `role="status"` regions that stay mounted. A failed meal save (new `saveError` on the draft) shows inside a mounted `role="alert"` and keeps the draft open. Empty states have no alert role.
- R-H: `DEFAULT_CAPS` is now `{ ip: 3, day: 50, month: 300 }`. `.env.example` and the README env section show 50. Overrides, digit-string validation and the hard maximum of 1000 are unchanged. Earlier log entries that say 20 describe what was true at the time.
- R-I: the Review explainer now says protein per 100 g comes from USDA FoodData Central values, that the curated foods are checked against it, and that the model never supplies protein. The source badge for unmatched curated foods reads "Curated list".
- Tests: `tests/unit/error-voice.test.ts` (every `ErrorCode`, `FN_MESSAGES`, and the messages the functions return for NOT_CONFIGURED, CAP_UNAVAILABLE, bad query and wrong method), `tests/unit/caps.test.ts` (defaults 3/50/300, env override), `tests/unit/retry-hint.test.ts`, and `tests/e2e/announce.spec.ts` (every `ErrorCode` from mocked `/api/vision` inside `role="alert"`, every code from mocked `/api/fdc` inside `role="status"`, axe, no overflow, private-mode alert, no "bundled"). No real network calls; `src/data/curated-foods.json` untouched; not deployed.

### Test counts (step 3 of 3)

- README test statement updated: `npm run check` runs 283 unit and property tests; Playwright runs 264 tests (132 per viewport, 1280x800 and 390x844) and passed 264/264 against the live site twice in a row on December 2, 2026. Earlier log entries keep the counts that were true at the time.

### Kiro CLI agent `hauntein-dev`: spec pass (step 1 of 2)

- Added `.kiro/specs/kiro-cli-agent/` (requirements, design, tasks; all tasks unchecked). It specifies a project CLI agent, `scripts/hook-log.mjs` as the single hook entry point, `scripts/hook-summary.mjs`, and an append-only `docs/hook-log.jsonl`.
- Basis: on this machine, custom-agent hooks fired in headless `kiro-cli chat --no-interactive --agent <name>` with a small demo agent outside this repository. The IDE-format files in `.kiro/hooks` have not been observed running and are not claimed.
- Not done yet: the agent file, scripts, tests, the log and `docs/kiro-cli-agent.md`. No hook firings are recorded for `hauntein-dev`.

### Kiro CLI agent `hauntein-dev`: implementation (step 2 of 2)

- Added `.kiro/agents/hauntein-dev.json` (V3 format: four hooks, steering resources, `usda-fdc` MCP server with `env.FDC_API_KEY` set to the reference `${FDC_API_KEY}`, no value). `kiro-cli agent validate --path` accepted it and left no `.bak` file.
- Added `scripts/hook-core.mjs` (pure functions, with a `.d.mts` for types), `scripts/hook-log.mjs` (entry point), `scripts/hook-summary.mjs`, the `hook-summary` npm script, an empty `docs/hook-log.jsonl`, `docs/kiro-cli-agent.md` and a README line. Hook timeouts: 10, 60, 300 and 10 seconds.
- Added `tests/unit/hook-core.test.ts` (examples and one fast-check property; no process is spawned).
- Not done: the agent was not run, so spec tasks 4.1–4.3 and 5.2 stay unchecked and no hook firings are recorded. The `tool_input.path` key for `fs_write` is as observed earlier; the script also accepts `file_path` and `filePath`. The IDE-format hooks in `.kiro/hooks` are still not claimed as observed.
- `npm run check` now runs 297 unit and property tests and passes; the README count was updated.

## Session: hauntein-dev agent, first run

- This session ran under the hauntein-dev agent; the hook counts are in docs/hook-log.jsonl.

## MCP session: usda-fdc inside the hauntein-dev agent

- `verify_food_list` on `src/data/curated-foods.json`: 28 rows, 28 with `ok: true`, 0 with `ok: false`. The largest differences between stored and returned protein were 0.003 g per 100 g (soy milk, unsweetened: 3.55 expected, 3.546875 returned) and 0.001 g per 100 g (Greek yogurt, plain, whole milk: 8.78 expected, 8.77888 returned). All other rows had a difference of 0.
- `search_foods` for "lentils, cooked": top result fdcId 175254, "Lentils, mature seeds, cooked, boiled, with salt" (SR Legacy), 9.02 g protein per 100 g in the search result.
- `protein_per_100g` for fdcId 175254: 9.02 g per 100 g.

### Show the math (R-J): spec pass (step 1 of 2)

- Added ghost-ui Requirement 19 (R-J), a design section and unchecked tasks 14.1–14.6: the Review explainer will print per-item arithmetic, a meal total and the low-end sentence, from a new pure `src/domain/mathCopy.ts` that reuses `scale` and `add`.
- No app code or tests changed in this step.

### Show the math (R-J): implementation (step 2 of 2)

- Added `src/domain/mathCopy.ts` (`mathRows`, pure; uses `scale`, `add` and `display` from `interval.ts`). `src/ui/Review.tsx` renders its strings in a `<ul>` inside the existing "How this range is made" details, below the existing explainer text (the "USDA FoodData Central" wording is unchanged). Rows wrap (`break-words`, tabular numerals), no role or live region, no fetch.
- Tests: `tests/unit/mathCopy.test.ts` (single, rounding to one number, manual-only, mixed, empty, and every demo sample against `mealProtein`), `tests/property/mathCopy.prop.test.ts` (three fast-check properties tagged R-J, 300 runs each: displayed values equal `scale`/`sum`, manual rows never change the total, no "%" or accuracy words), `tests/e2e/mathpanel.spec.ts` (Demo Mode "Sample: Chicken and lentils", keyboard open, one row per item, total and low-end sentence, total equals the Review meal total and the Today reaction line's low and high after logging, no `/api/*` request, no overflow, axe).
- Ran: `npm run check` (308 unit and property tests passed), `npm run build`, and `npx playwright test` (266 passed, both viewports). The first Playwright run failed only on my new spec (it read a Today element while still on Review); the test was fixed, not weakened. I viewed the 390 px screenshot: rows are readable and unclipped. The full-page screenshot shows the fixed bottom nav over the middle of the page, which is a capture artifact.
- Curated data and other features untouched. Not deployed. Task 14.5's claims lint is part of `npm run check`.

### Low-end honesty unit test

- Added `tests/unit/lowend-honesty.test.ts` (5 examples, no mocks): `ghostState` decides Banished from the exact `eaten.lo`, so 33.8 g against 34 g is Lingering although `display` prints 34 g, 34.0 g is Banished, and the high end never changes the result. `npx vitest run tests/unit/lowend-honesty.test.ts`: 5 passed. No src files changed.

### Displayed ranges contain the exact range (R-K): spec pass (step 1 of 2)

- Added nutrition-engine Requirement 8 (R-K) with design notes, a revised Property 11 (floor the low end, ceil the high end, at most 1 g wider per side) and a new Property 14 (Banished and the printed low end for integer targets), plus unchecked tasks 6.1–6.4.
- Added ghost-ui Requirement 20 (R-K) with a design section and unchecked tasks 15.1–15.5 (copy, one shared formatting path, e2e updates at both viewports).
- Reason for the change: `display` currently rounds to nearest, so exact 33.8 g against a 34 g target prints "34 g" while the ghost is Lingering (shown by `tests/unit/lowend-honesty.test.ts`). Property 11 changes because its old form allowed that; the new form is stricter, not weaker.
- No app code or tests changed in this step.


### Displayed ranges contain the exact range (R-K): implementation (step 2 of 2)

- `src/domain/interval.ts`: `display` now prints `floor(lo)` and `ceil(hi)`. New exported helpers `displayLow` (floor) and `displayHigh` (ceil). `gapCopy.ts`, `reaction.ts`, `mathCopy.ts`, `GhostWeek.tsx` and `ReactionStrip.tsx` call them; none rounds on its own. Domain math, thresholds, stored values and `ghostState` are unchanged. Left alone on purpose: image sizes, retry hours, the Review portion midpoint, the Settings target display, SVG and CSS `toFixed`.
- Float noise rule, decided once in `displayHigh`: a high end within 1e-9 above an integer prints that integer (30.000000000000004 prints 30). A low end is not snapped. This differs from the design draft, which snapped both ends. Snapping a low end up (33.99999999999999 to 34) would print a Banished-looking number while `ghostState`, which compares the exact value, says Lingering. The design note was updated to match.
- Property 11 was rewritten (not weakened: 1000 runs, same generator) to the R-K form: the printed range contains the exact range, each side is under 1 g wider, and a single number appears only when `floor(lo) = ceil(hi)`. Property 14 was added (integer target: Banished iff `displayLow(eaten.lo) ≥ target`). The old Property 11 asserted round-to-nearest, which allowed "34 g" for an exact 33.8 g.
- Unit tests updated: `interval`, `mathCopy`, `reaction`, `lowend-honesty` (33.8 against 34 now prints "33–34 g" and its counted low end is 33; 34.0 is Banished). New `tests/unit/no-local-rounding.test.ts` fails on `Math.round` or a gram-printing `toFixed` in `src/domain` and `src/ui`, except the helper file and the three unrelated files. One e2e assertion changed (`errors.spec.ts`: "18 g" became "18–19 g"); the other e2e specs match patterns and passed unchanged.
- Ran: `npm run check` (317 unit and property tests passed), `npm run build`, `npx playwright test` (266 passed, both viewports). The first Playwright run had the one failure above, fixed by updating the expected number.
- Demo Mode on-screen changes (old to new): today's eaten range 57–102 g to 57–103 g; Chicken and lentils: chicken row 25–47 to 24–47 g, lentils row 9–16 to 9–17 g, total 34–63 to 33–63 g, low-end sentence 34 g to 33 g, reaction "+34 g. Could be up to +63 g" to "+33 g. Could be up to +63 g"; Salmon and cottage cheese: total 24–48 to 23–48 g, reaction +24 to +23 g; Yogurt, egg and tuna plate: yogurt row 12–22 to 12–23 g, tuna row 8–18 to 7–18 g (total 26–53 g and +26 g unchanged). The figures come from a temporary Vitest script that was deleted.

- Docs step: README test counts updated to 317 unit and property tests and 266 Playwright tests (133 per viewport), matching the R-K run above. No code changed.
