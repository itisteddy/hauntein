# Design Document

## Overview

This pipeline is design-first. The vision model may only emit labels, portion ranges, and confidence. Protein values come only from USDA FoodData Central. Keys stay on the server. Demo Mode never calls these functions.

## Architecture

```mermaid
sequenceDiagram
  participant U as User
  participant A as App (client)
  participant V as /api/vision
  participant G as Gemini
  participant F as /api/fdc
  participant D as USDA FDC
  U->>A: capture photo
  A->>A: downscale ≤768px, strip EXIF, ≤1.5MB
  A->>V: POST image (base64)
  V->>G: generateContent(image, responseSchema=FoodCandidates)
  G-->>V: {items:[{label, portionG:{lo,hi}, confidence}]}
  V->>V: validate schema, drop any nutrient fields, retry once on failure
  V-->>A: candidates
  loop each candidate
    A->>F: GET ?q=label
    F->>D: /foods/search (cached 24h)
    D-->>F: matches
    F-->>A: top 5 {fdcId, description, proteinPer100g}
  end
  A->>A: domain.scale() per item
```

## Components

### Client (`src/services`)

- `image.ts`: `prepareImage(file): Promise<Blob>` — canvas ≤768 px, JPEG quality 0.8 (drops EXIF), enforce ≤1.5 MB.
- `vision.ts`: `analyzeMeal(blob): Promise<FoodCandidate[]>` — POST `/api/vision`. In Demo Mode, read `src/demo/fixtures/*.json` and do not fetch.
- `fdc.ts`: `searchFoods(q): Promise<FdcMatch[]>` — GET `/api/fdc`, with an in-memory LRU cache.

### Server (`netlify/functions`)

- `vision.ts`:
  - Validate method, size, and rate limit (in-memory token bucket per IP, best effort).
  - Call Gemini `gemini-3.8-flash` (or the current documented flash model if that id has changed) with `responseMimeType: application/json` and a `responseSchema` for `FoodCandidates`.
  - Validate with zod. Strip unknown fields, including any `protein`, `calories`, or `macros`.
  - Retry once on schema failure.
  - Errors: `VISION_SCHEMA`, `VISION_UPSTREAM`, `RATE_LIMITED`, `TOO_LARGE`, `NO_FOOD`.
- `fdc.ts`:
  - Proxy `GET /fdc/v1/foods/search` with `dataType=Foundation,SR Legacy,Survey (FNDDS)` first, then Branded.
  - Extract protein (nutrient number 203) per 100 g.
  - 24 h cache (Netlify Blobs if available on the free plan, otherwise per-instance memory).
  - Keys: `GEMINI_API_KEY` and `FDC_API_KEY` from env only.

### Types

```ts
interface FoodCandidate { label: string; portionG: Interval; confidence: number }
interface FdcMatch { fdcId: number; description: string; dataType: string; proteinPer100g: number }
```

## Correctness Properties

- **Property 12: Vision output never carries nutrients.** For any JSON object (fuzzed, including extra `protein`, `calories`, and `macros` keys), the sanitizer outputs only `{label, portionG, confidence}` per item, or rejects the object. *Validates: 3.2, 3.3*

## Error Handling

| Condition | Behavior |
|---|---|
| Image > 1.5 MB after prep | client and/or function: `TOO_LARGE` |
| Schema fails twice | `VISION_SCHEMA` |
| No food | `NO_FOOD` |
| Upstream 5xx/timeout (8 s) | one retry with jitter, then `VISION_UPSTREAM` / equivalent |
| Rate limit | HTTP 429 + `retryAfter` |
| FDC no match | empty list; UI offers manual search |
| Missing env keys | 503 `NOT_CONFIGURED` (logged, no key in the body). The client suggests Demo Mode or manual entry. |

## Testing Strategy

- Property 12 on the sanitizer.
- Contract tests for both functions against recorded fixtures. No live API calls in CI.
- Image-prep unit tests: longest side ≤1024, output ≤1.5 MB, EXIF stripped (re-encode).

## Error voice and budget (R-F, R-H)

- Function messages are built as cause, retry statement, next action, using the same wording rules as the client. A shared constants module in `netlify/functions/lib` holds the strings; the client copy in `src/services/errors.ts` stays separate and is tested for the same rules.
- Caps defaults become 3 per IP per day, 50 per day, 300 per month. The monthly cap binds first: 300 accepted reads at the worst case of 0.33 credit is about 100 credits, and at the typical 0.09 credit about 27. The daily cap of 50 only spreads those reads across days. Fail-closed behaviour when counters cannot be read is unchanged.
