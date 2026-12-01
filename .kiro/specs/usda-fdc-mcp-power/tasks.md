# Implementation Plan

Needs `FDC_API_KEY` in the environment for live verification. Fixtures can be written first without a key.

- [ ] 1. MCP server
  - [ ] 1.1 Implement `packages/usda-fdc-mcp` (stdio, MCP TypeScript SDK) with `search_foods`, `get_food`, `protein_per_100g` and `verify_food_list`, plus the `FDC_API_KEY` check.
    - _Requirements: 13.1–13.3_
  - [ ] 1.2 Contract tests with recorded fixtures, including missing-key failure and a verify mismatch.
    - _Requirements: 13.2, 13.3_

- [ ] 2. Power and registration
  - [ ] 2.1 Register the server in `.kiro/settings/mcp.json`. Create `powers/usda-fooddata` (`plugin.json`, `mcp.json`, `skills/usda-lookup/SKILL.md`) and install it in the Kiro IDE from the folder when the IDE is available.
    - _Requirements: 13.4_

- [ ] 3. Curated list
  - [ ] 3.1 Using the MCP tools, build `src/data/curated-foods.json` with 25–40 foods as specified. No medication or supplement brand names.
    - _Requirements: 7.7_
  - [ ] 3.2 Run the `nutrition-verifier` subagent (`verify_food_list`) and fix mismatches over 0.5 g.
    - _Requirements: 7.7, 13.2_
