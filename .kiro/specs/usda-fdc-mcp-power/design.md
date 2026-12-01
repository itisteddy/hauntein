# Design Document

## Overview

A TypeScript stdio MCP server, used only at development time, plus a Kiro power so the same tools can be installed from a folder or later from the public repo URL. The app's runtime FDC path remains `netlify/functions/fdc.ts`. This server does not ship in the browser.

## Components

- `packages/usda-fdc-mcp`: MCP TypeScript SDK, stdio transport. Tools from Requirement 13. `FDC_API_KEY` required at process start; exit with a clear error if missing. Protein is nutrient 203 per 100 g, same as the runtime function.
- `.kiro/settings/mcp.json`: register the local server for Kiro sessions once the package builds.
- `powers/usda-fooddata/plugin.json`: name, version, description, keywords `["usda","nutrition","protein","food","fdc"]`.
- `powers/usda-fooddata/mcp.json`: launches `node packages/usda-fdc-mcp/dist/index.js` (or the actual built path).
- `powers/usda-fooddata/skills/usda-lookup/SKILL.md`: when to verify nutrients instead of guessing; how to run `verify_food_list`.

`verify_food_list` reads a JSON file of curated foods, calls FDC for each `fdcId`, and returns `{ fdcId, exists, expectedProtein, actualProtein, delta, ok }` with `ok` when the id exists and `|delta| ≤ 0.5`.

## Testing Strategy

Unit tests with recorded FDC fixtures for each tool, including a missing-key startup failure and a list with one deliberately wrong protein (in a test fixture, not in the shipped curated file). After the curated file is built, run the `nutrition-verifier` agent and fix mismatches over 0.5 g.
