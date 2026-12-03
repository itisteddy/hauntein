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
