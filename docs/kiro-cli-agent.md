# Kiro CLI agent: `hauntein-dev`

A project agent for developer work on Hauntein. It changes no app behavior.

## What it does

- Loads every file in `.kiro/steering/*.md` as context.
- Allows the read, write and shell tools and the `usda-fdc` MCP server.
- Runs four CLI-agent hooks (defined in `.kiro/agents/hauntein-dev.json`). Each calls `scripts/hook-log.mjs`, which appends one line per check to `docs/hook-log.jsonl`.

| Hook | Trigger | Matcher | Check |
| --- | --- | --- | --- |
| session-start | agentSpawn | none | `session-start` |
| secret-scan | preToolUse | shell | `secret-scan` (exit 2 blocks the shell call if it fails) |
| post-write | postToolUse | write | `claims-lint`, plus `typecheck` when the path ends in `.ts` or `.tsx` |
| session-end | stop | none | `session-end` |

A log line holds `ts`, `event`, `check`, `ok`, `ms`, `session`, and, when present, `tool` and `path`. It never holds file text, command text, tool output or environment values.

## How to run

Build the MCP server once, then start the agent. The key is read from your environment; this repository never stores a value.

```sh
npm run build:mcp
FDC_API_KEY=... kiro-cli chat --agent hauntein-dev
# headless:
FDC_API_KEY=... kiro-cli chat --no-interactive --agent hauntein-dev "your task"
```

Check the agent file with `kiro-cli agent validate --path .kiro/agents/hauntein-dev.json`. Read the evidence with `npm run hook-summary`, which prints exact counts per event and per check, pass and fail totals, distinct sessions and skipped lines.

## What is and is not claimed

- These are CLI-agent hooks. They are meant to be observed in headless `kiro-cli chat --no-interactive --agent hauntein-dev` sessions.
- The IDE-format hooks in `.kiro/hooks` are not claimed as observed.
- `docs/hook-log.jsonl` is append-only and is not edited by hand. It currently has no lines, so no firings of this agent have been recorded. Any counts come only from `npm run hook-summary`.
- Hook behavior on this machine was checked with a small demo agent outside this repository, not with `hauntein-dev`.
