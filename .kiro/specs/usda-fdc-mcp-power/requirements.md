# Requirements Document

## Introduction

Developer tooling: a stdio MCP server for USDA FoodData Central, and a Kiro power that packages it, so agents can look up and verify real nutrient data instead of guessing. The curated snack list used by gap closers is built and verified with these tools during development.

## Requirements

### Requirement 13: USDA MCP server and Kiro power

**User Story:** As a developer using Kiro, I want an MCP server and power for USDA FoodData Central, so that agents can look up and verify real nutrient data instead of guessing.

#### Acceptance Criteria

1. THE usda-fdc-mcp server SHALL expose the tools `search_foods(query, dataType?, pageSize?)`, `get_food(fdcId)`, `protein_per_100g(fdcId)` and `verify_food_list(path)`.
2. WHEN `verify_food_list` is called on a curated-food file THE server SHALL report, per entry, whether the FDC ID exists and whether the stored protein per 100 g matches FDC within 0.5 g.
3. THE server SHALL read the API key from the `FDC_API_KEY` environment variable and SHALL fail with a clear message if it is missing.
4. THE repository SHALL include a Kiro power folder containing `plugin.json`, `mcp.json` and at least one skill that explains when and how to use the server.

### Requirement 7.7: Verified curated list

**User Story:** As a developer, I want the gap-closer list checked against FDC, so that suggestions use real numbers.

#### Acceptance Criteria

1. Every Curated_Food SHALL have an FDC ID verified against the FDC API during development, with its protein per 100 g recorded.
2. THE curated list SHALL contain 25–40 low-volume, protein-dense foods (for example Greek yogurt, cottage cheese, eggs, canned tuna, salmon, chicken breast, tofu, edamame, lentils, string cheese, milk, soy milk, peanut butter, and generic protein-fortified FDC entries), each with protein and kcal per 100 g, a typical portion Interval, volume, a drinkable flag, and tags.
3. Medication brand names SHALL NOT appear in the list. Supplement brand names, including GHOST, SHALL NOT appear.
