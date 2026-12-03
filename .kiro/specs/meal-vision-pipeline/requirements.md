# Requirements Document

## Introduction

The meal vision pipeline turns a meal photo into USDA-grounded food items. A vision model is allowed to name foods and estimate a portion *range*. It is never trusted to emit nutrient values. USDA FoodData Central supplies protein per 100 g. This spec is intended to be design-first: the request flow and schema are the hard part; requirements follow that shape.

UI review screens are specified in `ghost-ui`. Interval math is specified in `nutrition-engine`. The development-time USDA MCP server is specified in `usda-fdc-mcp-power`.

## Glossary

- **Vision_Service:** the server function that sends a meal photo to the vision model and returns structured food candidates.
- **FDC_Service:** the server function that queries the USDA FoodData Central API.
- **Food_Candidate:** `{ label, portionG: Interval, confidence }` with no nutrient fields.
- **Demo_Mode:** uses bundled fixtures and must not call these services.

## Requirements

### Requirement 3: Meal photo analysis

**User Story:** As a User, I want to snap a photo of my meal and see which foods were recognized with portion ranges, so that I can log protein without weighing everything.

#### Acceptance Criteria

1. WHEN the User captures or uploads a meal photo THE client SHALL downscale it to at most 768 px on the longest side and strip EXIF metadata before sending it to the Vision_Service.
2. WHEN the Vision_Service receives a photo THE Vision_Service SHALL request a response that conforms to a JSON schema containing, per food candidate: a label, a portion Interval in grams, and a confidence between 0 and 1.
3. THE Vision_Service SHALL NOT accept or forward any nutrient values produced by the vision model.
4. IF the vision model response does not conform to the schema THEN THE Vision_Service SHALL retry once and, if it still fails, SHALL return an error code that the App can show as a friendly message offering manual entry.
5. WHEN food candidates are returned THE App SHALL be able to display each candidate with its portion Interval and confidence, and SHALL let the User remove, rename or add items (UI in `ghost-ui`).
6. IF the photo contains no recognizable food THEN THE Vision_Service SHALL return a `NO_FOOD` error code.
7. THE App SHALL NOT store meal photos on any server after the request completes.
8. WHILE the App uses a free-tier vision model THE App SHALL show a notice that photos may be used by the model provider to improve its products (UI in `ghost-ui`; this service must not hide the need for that notice).

### Requirement 4: USDA grounding

**User Story:** As a User, I want every protein number to come from a trusted public database, so that I can trust what I see.

#### Acceptance Criteria

1. WHEN a food candidate is confirmed THE App SHALL match it to an FDC food via the FDC_Service and SHALL receive the matched FDC description and protein per 100 g.
2. THE App SHALL compute protein for a Food_Item as `portion Interval × protein_per_100g / 100`, using only FDC protein values (math in `nutrition-engine`).
3. THE FDC_Service SHALL return up to 5 alternative FDC matches so the User can choose one.
4. THE FDC_Service SHALL include enough data for the App to link to the FDC record (fdcId).
5. THE FDC_Service SHALL keep the FDC API key on the server and SHALL NOT expose it to the client.
6. WHEN the FDC_Service receives a request for a query it has answered within the last 24 hours THE FDC_Service SHALL serve the cached response.
7. Preferred FDC data types are Foundation, SR Legacy, and Survey (FNDDS) first, then Branded. Protein is nutrient number 203 ("Protein") per 100 g.

### Requirement 12: Abuse and cost protection (services)

**User Story:** As the operator, I want the server functions protected, so that free-tier quotas and keys are not abused.

#### Acceptance Criteria

1. THE Vision_Service SHALL reject images larger than 1.5 MB after client downscaling.
2. THE Vision_Service and FDC_Service SHALL limit each client IP to 20 requests per 10 minutes and SHALL return HTTP 429 with a retry hint when the limit is exceeded.
3. THE repository SHALL contain no API keys, and SHALL include an `.env.example` listing required variable names only.

### Requirement 13 (R-F, server side): One error voice in function messages

**User Story:** As a User, I want messages from the photo and food functions to read like the rest of the app, so that every failure tells me the cause, whether retrying helps, and what to do.

#### Acceptance Criteria

1. THE message strings returned by `netlify/functions/vision.ts`, `fdc.ts` and `lib/*` SHALL follow the one error voice in `ghost-ui` Requirement 16: plain cause, explicit retry statement ("Try again in a moment." or "Trying again will not help until <condition>."), next action.
2. THE messages SHALL NOT use the words "server", "resting", "breather", "spirits", "squinted", "fog" or "lantern" for failures, and SHALL NOT contain any key or env value.
3. THE server-side `NOT_CONFIGURED` messages SHALL no longer say "not set up on this server". They SHALL state that photo reading or food search is not available, that trying again will not help until it is switched on, and suggest manual entry or Demo Mode.
4. THE copy for `VISION_SCHEMA`, `VISION_UPSTREAM`, `FDC_UPSTREAM`, `CAP_UNAVAILABLE`, `DAILY_LIMIT`, `RATE_LIMITED`, `NO_FOOD`, `TOO_LARGE`, `BAD_REQUEST` and `METHOD_NOT_ALLOWED` SHALL be rewritten to this pattern. Codes, HTTP statuses and response shapes SHALL NOT change.
5. A contract test SHALL assert the retry sentence and banned words for each function message.

### Requirement 14 (R-H): Photo budget default

**User Story:** As the operator, I want a global daily photo cap that fits the monthly cap, so that a busy judging day does not shut photo reads early while cost stays bounded.

#### Acceptance Criteria

1. THE default `VISION_DAILY_CAP` SHALL be 50 (previously 20).
2. THE default `VISION_IP_DAILY_CAP` SHALL stay 3 and the default `VISION_MONTHLY_CAP` SHALL stay 300.
3. Env overrides, the digit-string validation and the hard maximum of 1000 SHALL NOT change.
4. `README.md`, `.env.example` and the docs SHALL state the new default. No env value is written anywhere.
5. THE cost reasoning SHALL be recorded as: about 0.09 credit typical and 0.33 credit worst case per accepted read on Netlify Free. The monthly cap of 300 binds, so the worst case is about 100 credits per month (300 × 0.33).
