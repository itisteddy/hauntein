# Hauntein

Honest protein ranges for people on GLP-1 medication.

Hauntein (haunt + protein) is a mobile-first web app. Snap a meal. See how far you are from a protein target you chose, as a range, not a fake-precise number. Get a small, protein-dense suggestion that still closes the gap at the low estimate.

This project is being built for **Kiroween 2026**, in the **Frankenstein** category: a 2026 multimodal vision model stitched to USDA FoodData Central (public-domain nutrient data whose lineage runs back to Atwater's 1896 tables), plus interval arithmetic and a weekly dose-cycle calendar.

**Status:** live on Netlify (free plan) at https://hauntein.netlify.app, deployed from `main`. Demo Mode, which needs no login and no key: https://hauntein.netlify.app/?demo=1. Photo reading and USDA search work on the live site, with hard daily caps on photo reads. See [Feature status](#feature-status).

**Entrant:** Omoefe Onojeghuo (Teddy), Hyperionix Labs / Folinta.

---

## Judges' TL;DR

- **Who it's for:** adults on GLP-1 medication who want to see their protein intake as an honest range, especially when appetite is smaller.
- **What's different:** the vision model only names foods and estimates a portion _range_. Protein grams come from USDA FoodData Central values, never from the photo reader. The day is an interval. The ghost is Banished only when even the low estimate meets the target.
- **The honesty mechanic, in one paragraph:** Gemini only names the food and a portion range. It never supplies protein. The grams come from USDA FoodData Central values (the curated list was checked against USDA, 28 of 28), every total is shown as a range, and Boo is Banished only when the low end of that range reaches your target. Meal review has a "How this range is made" note that says the same thing.
- **Gap closers:** 1–3 foods from a curated list verified against USDA FoodData Central (28/28), sized so the low end still covers the remaining gap when that's possible.
- **Live photo reading:** `/api/vision` calls Gemini through the Netlify AI Gateway, with hard server-side daily and monthly caps. When a cap is reached, the app falls back to Demo Mode or manual entry.
- **Live USDA search:** `/api/fdc` returns live FoodData Central matches.
- **Ghost Week:** a 7-day ring anchored to the user's injection weekday (never a dose amount), adapted from their own logs.
- **Try it:** https://hauntein.netlify.app/?demo=1 (Demo Mode). No login, no API key, no photos sent. The full app is at https://hauntein.netlify.app.
- **Built with Kiro:** see `/.kiro` and [How Kiro built this](#how-kiro-built-this).

---

## What it does

1. **Onboarding.** Disclaimer, medication cadence (weekly injection / daily / prefer not to say), optional dose _weekday_, protein target with clamps, optional kidney-disease path that will not recommend a target.
2. **Log a meal.** Camera or upload. The client downscales the photo and strips EXIF. The model returns labels, portion ranges, and confidence — never nutrients.
3. **USDA match.** Each item is matched to an FDC food. You can swap the match and open the source record.
4. **Tighten.** Small / medium / large, or a weighed gram amount, narrows the range. A "ghost fog" tracks uncertainty.
5. **Ghost meter and reaction.** Banished, Lingering, or Haunting, with the remaining gap shown as a range. After each logged meal, Boo reacts: the reaction counts the low end, shows the range, and shows the ghost state before and after. A static version is shown when reduced motion is on.
6. **Suggestions.** Robust at the low estimate, exclusion-aware, adapts to the days you mark as less or more hungry, once you have your own history.
7. **Privacy.** On-device IndexedDB. Export, delete all, pause tracking. No account.
8. **Demo Mode.** `?demo=1` loads fixtures and a pre-filled week, with no calls to vision or FDC.

Hauntein is a food-logging and education tool. It does not give medical or dosing advice. Talk to your care team about protein targets, especially if you have kidney disease.

---

## Why Frankenstein

Four pieces that do not belong to each other, sewn into one loop:

1. A current vision model, trusted only to _see_.
2. A public food ledger that cannot _see_, with roots in 1896.
3. Interval math, so uncertainty stays visible.
4. A dose-cycle clock that never collects a dose.

---

## Setup

### Prerequisites

- Node.js 24 and npm 11 (built and tested with Node 24.22.1 and npm 11.21.1).
- Optional: a Gemini API key and a USDA FoodData Central API key for the live functions. Without them the app still runs; see [Environment](#environment).
- Optional: the Netlify CLI (`netlify dev`) to run the two serverless functions locally.
- Optional, for the Kiro tooling: Kiro CLI or Kiro IDE.

### Run it

```bash
npm install
npm run dev          # Vite dev server; add ?demo=1 for Demo Mode
npm test             # unit and property tests (Vitest, fast-check)
npm run test:e2e     # Playwright at 1280x800 and 390x844; builds and serves the app first
npm run check        # claims lint, secret scan, typecheck, lint, unit and property tests
npm run build        # typecheck, then production build into dist/
netlify dev          # optional: serves the app plus /api/vision and /api/fdc
```

Run `npx playwright install chromium` once if Playwright reports a missing browser. `npm run dev` alone does not serve `/api/*`; use `netlify dev` for that.

### Environment

Copy `.env.example` to `.env` and fill in the names you need. These variables are optional and server-side only:

- `GEMINI_API_KEY` enables `/api/vision` (photo analysis). On Netlify, the Netlify AI Gateway supplies `GEMINI_API_KEY` and `GOOGLE_GEMINI_BASE_URL` automatically at runtime, so do not set them there. The function uses the `@google/genai` SDK, at most 400 output tokens, photos downscaled to 768 px and limited to 1.5 MiB. Set your own Gemini key locally only.
- `VISION_MODEL` (optional) overrides the default vision model, `gemini-3.1-flash-lite`.
- `VISION_IP_DAILY_CAP` (default 3), `VISION_DAILY_CAP` (default 50) and `VISION_MONTHLY_CAP` (default 300) are optional caps on photo reads: per client per UTC day, all clients per UTC day, and all clients per UTC month. Counters live in Netlify Blobs. If they cannot be read or written, photo reading stays off (fail closed). Invalid values fall back to the defaults, and no value above 1000 is used.
- `FDC_API_KEY` enables `/api/fdc` (USDA food search) and the development-time `usda-fdc-mcp` server. It is set on Netlify and is only ever read on the server.

When a cap is reached, `/api/vision` answers 429 `DAILY_LIMIT` and the app offers Demo Mode or manual entry. Without the keys, the functions answer `NOT_CONFIGURED` and the app offers Demo Mode or manual entry instead. Demo Mode (`?demo=1`) never calls either function. Never commit `.env`. USDA deactivates keys that appear in public repositories.

### Hosted demo

- Live app: https://hauntein.netlify.app
- Demo Mode (judges): https://hauntein.netlify.app/?demo=1
- Hosting: Netlify free plan, auto-deploy from `main`. It was not deployed through a Kiro Netlify power.
- The site is intended to stay free and public through the end of the Kiroween 2026 Judging Period (January 29, 2027, 1:00 PM PT).

---

## Feature status

| Area                                                                 | Status                                                                                                                         |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Onboarding, disclaimer, target limits, kidney path                   | Done, covered by e2e tests                                                                                                     |
| Photo or manual meal logging, review, USDA match, portion tightening | Done. Live photo analysis exercised on the live site on Dec 2, 2026 (two real meal photos: labels and portion ranges, no nutrients from the model) |
| Banished / Lingering / Haunting meter, gap closers                   | Done                                                                                                                           |
| Meal reaction (Boo after each logged meal)                           | Done. Counts the low end, shows the range and the before and after state, static variant for reduced motion                    |
| Ghost Week (dose-weekday cycle or calendar week)                     | Done, including a "week banished" payoff and a seven-day haunting trail                                                        |
| "How this range is made" explainer on meal review                    | Done                                                                                                                           |
| On-device storage, export, delete all, pause tracking                | Done                                                                                                                           |
| Demo Mode                                                            | Done                                                                                                                           |
| Curated food list                                                    | 28 foods, all verified against live USDA FoodData Central on Dec 2, 2026 (28/28, `verified: true`); three wrong ids were corrected |
| USDA MCP server and Kiro power                                       | Built. The repo's `verifyFoodList` was run against the live API from an operator-side script. The MCP server was not exercised through the Kiro IDE and the power was not installed in the IDE |
| Deploy                                                               | Done on Netlify (free plan) from `main`, not through a Kiro Netlify power                                                      |

Tests: `npm run check` runs 297 unit and property tests. Playwright runs 264 tests (132 at each of 1280x800 and 390x844); they pass locally and passed 264/264 against the live site twice in a row on December 2, 2026 after the error-copy pass. Live mobile Lighthouse on `/` and `/?demo=1`: 100 for performance, accessibility, best practices and SEO.

-------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Onboarding, disclaimer, target limits, kidney path                   | Done, covered by e2e tests                                                               |
| Photo or manual meal logging, review, USDA match, portion tightening | Done. Live photo analysis needs `GEMINI_API_KEY`; not exercised against the real service |
| Banished / Lingering / Haunting meter, gap closers                   | Done                                                                                     |
| Ghost Week (dose-weekday cycle or calendar week)                     | Done                                                                                     |
| On-device storage, export, delete all, pause tracking                | Done                                                                                     |
| Demo Mode                                                            | Done                                                                                     |
| Curated food list                                                    | 28 foods, **not yet verified** against USDA FoodData Central (`"verified": false`)       |
| USDA MCP server and Kiro power                                       | Built; never run against the real FDC API                                                |
| Deploy                                                               | Not done                                                                                 |

---

## How Kiro built this

Everything below is recorded in more detail in `docs/kiro-log.md`, including what Kiro got wrong.

- **Steering** (`.kiro/steering/`): product, tech, structure, medical safety, nutrition math, haunted UI and testing rules. The medical-safety file is always included, and a claims lint (`npm run claims-lint`) enforces its banned phrases in `src/ui` and this README.
- **Specs** (`.kiro/specs/`): `nutrition-engine`, `meal-vision-pipeline`, `ghost-ui`, `ghost-week` and `usda-fdc-mcp-power`, each with requirements, design and tasks. The code was written task by task from these in non-interactive Kiro CLI sessions.
- **Hooks** (`.kiro/hooks/`): five definitions (claims check, secret guard, domain tests on save, typecheck on save, README sync). The log has no record of them firing, so no run counts are claimed.
- **CLI agent** (`.kiro/agents/hauntein-dev.json`): loads the steering, allows the `usda-fdc` MCP server and has four hooks that write `docs/hook-log.jsonl`. No firings are recorded yet. See [docs/kiro-cli-agent.md](docs/kiro-cli-agent.md).
- **Custom agents** (`.kiro/agents/`): `claims-auditor`, `haunt-designer` and `nutrition-verifier`. The claims auditor has been run over `src/ui` and this README. The nutrition verifier agent has not been run as an agent; the curated list was checked with the repo's own `verifyFoodList` instead (below).
- **MCP and power**: `packages/usda-fdc-mcp` (stdio server with `search_foods`, `get_food`, `protein_per_100g`, `verify_food_list`) is registered in `.kiro/settings/mcp.json` and packaged as `powers/usda-fooddata`. On Dec 2, 2026 the repo's `verifyFoodList` was run against the live USDA API from an operator-side script and all 28 curated foods matched. The MCP server was not exercised through the Kiro IDE, and the power was not installed in the IDE.
- **Property-based tests** (`tests/property/`): fast-check properties for the interval math, ghost state, suggestions, targets, the vision sanitizer, the dose cycle and storage. The log records that all passed on their first run, so no counterexamples were found.
- **Bugs Kiro fixed during live verification**, each with a regression test:
  1. A CSP `eval` violation from zod's JIT probe. Fixed with `z.config({ jitless: true })`; the CSP is unchanged.
  2. The Demo Mode sample "Cooked lentils" matched "Cod, Atlantic, cooked" because the generic word "cooked" tied with "lentils". The matcher now ignores generic preparation words, and the sample range went from 23–41 g to 9–16 g.
- **Not done**: the IDE Correctness pass was skipped (no IDE in those sessions), Kiro Web and Kiro Crew were not used, the site was not deployed through a Kiro Netlify power, and the MCP server and power were not run inside the IDE.

---

---

## Pre-existing work and third-party terms

- No Folinta application code and no Folinta backend are included or planned for inclusion.
- Standard libraries (React, Vite, TypeScript, and others listed in package.json) are used under their licenses.
- USDA FoodData Central data is CC0 public domain. Please credit: U.S. Department of Agriculture, Agricultural Research Service. FoodData Central.
- On the hosted site, Gemini is called through the Netlify AI Gateway, and use of the model is subject to Google's terms. Before a photo is sent, the app tells the user that photos sent for reading may be used by the model provider to improve its models while a free-tier model is in use, that Hauntein shrinks the photo and strips its metadata, and that it does not store it. Demo Mode sends no photos.

---

## License

[MIT](./LICENSE) © 2026 Omoefe Onojeghuo.

---

## Disclaimer

Hauntein is for food logging and education only. It does not diagnose, treat, or give medical or dosing advice. It never collects a medication dose. Please talk to your care team about your protein needs and your medication. If you have kidney disease or another condition that affects protein needs, use the target your care team gave you.
