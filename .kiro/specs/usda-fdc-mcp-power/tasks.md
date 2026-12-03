# Implementation Plan

Needs `FDC_API_KEY` in the environment for live verification. Fixtures can be written first without a key.

- [x] 1. MCP server
  - [x] 1.1 Implement `packages/usda-fdc-mcp` (stdio, MCP TypeScript SDK) with `search_foods`, `get_food`, `protein_per_100g` and `verify_food_list`, plus the `FDC_API_KEY` check.
    - Tests in `tests/unit/usda-fdc-mcp.test.ts` use an in-memory MCP transport and a fake `fetch`.
    - _Requirements: 13.1–13.3_
  - [x] 1.2 Contract tests with recorded fixtures, including missing-key failure and a verify mismatch.
    - Fixtures are hand-written to the documented FDC shapes (`tests/fixtures/README.md`). Missing-key behavior is tested on `requireApiKey`; the built binary was also run once without a key and exited 1.
    - _Requirements: 13.2, 13.3_

- [x] 2. Power and registration
  - [x] 2.1 Register the server in `.kiro/settings/mcp.json`. Create `powers/usda-fooddata` (`plugin.json`, `mcp.json`, `skills/usda-lookup/SKILL.md`) and install it in the Kiro IDE from the folder when the IDE is available.
    - Registered in `.kiro/settings/mcp.json` (run `npm run build:mcp` first). Installing the power from the folder in the Kiro IDE is pending: no IDE in this session.
    - _Requirements: 13.4_

- [x] 3. Curated list (3.1 and 3.2 done)
  - [x] 3.1 Using the MCP tools, build `src/data/curated-foods.json` with 25–40 foods as specified. No medication or supplement brand names.
    - Built without an FDC key from remembered USDA values. Every entry has `"verified": false`; `fdcId` and `dataType` are recorded only for 6 entries where the id is known, the rest are `null`. `suggestFromCurated` in `src/data/curated.ts` is the consumer entry point.
    - _Requirements: 7.7_
  - [x] 3.2 Run the `nutrition-verifier` subagent (`verify_food_list`) and fix mismatches over 0.5 g.
    - Done 2026-12-02 with live USDA FoodData Central lookups. All 28 entries now carry `fdcId`, `dataType`, FDC protein and kcal per 100 g, and `verified: true`. The greek-yogurt-nonfat id was corrected from 170903 (lowfat) to 170894.
    - _Requirements: 7.7, 13.2_
