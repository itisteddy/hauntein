---
name: usda-lookup
description: Look up or verify a food's protein per 100 g in USDA FoodData Central. Use whenever a nutrient number or FDC id would otherwise be written from memory.
---

# USDA lookup

Use this skill before writing or changing any protein value, kcal value or FDC id in Hauntein (for example `src/data/curated-foods.json` or a fixture that claims to be verified). Do not type these numbers from memory.

## Setup

1. Get a free key from https://fdc.nal.usda.gov/api-key-signup.
2. Export `FDC_API_KEY` in the shell that starts Kiro. Never write the key into a file.
3. From the repository root run `npm run build:mcp`. The server starts at `packages/usda-fdc-mcp/dist/index.js` and exits with an error if the key is missing.

## Tools

- `search_foods(query, dataType?, pageSize?)`: candidates with `fdcId`, `description`, `dataType` and protein per 100 g. Prefer Foundation, SR Legacy and Survey (FNDDS) over Branded.
- `get_food(fdcId)`: one record, or null if the id does not exist.
- `protein_per_100g(fdcId)`: protein (nutrient number 203) in grams per 100 g.
- `verify_food_list(path)`: checks a JSON file of foods. Each row reports `{ fdcId, exists, expectedProtein, actualProtein, delta, ok }`. `ok` means the id exists and `|delta| ≤ 0.5`.

## Verifying the curated list

1. Call `verify_food_list` with `src/data/curated-foods.json`.
2. For every row where `ok` is false, search for the right record, show the delta, then update the stored `fdcId`, `dataType` and `proteinPer100g`.
3. Set `"verified": true` only on entries whose row is `ok`.

If the server or key is unavailable, say so and stop. Do not guess values.
