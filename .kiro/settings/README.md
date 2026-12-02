# Kiro settings

`mcp.json` registers the development-time `usda-fdc` MCP server from `packages/usda-fdc-mcp`.
Build it first with `npm run build:mcp`, and export `FDC_API_KEY` in the shell that starts Kiro.
The file holds only a `${FDC_API_KEY}` reference. Do not commit API keys here.
