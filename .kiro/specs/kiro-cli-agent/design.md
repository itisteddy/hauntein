# Design Document

## Overview

One agent file, one hook entry script, one pure module, one summary script. The agent file only wires triggers to `node scripts/hook-log.mjs <check>`. All decisions live in tested pure code.

## Files

| Path | Role |
| --- | --- |
| `.kiro/agents/hauntein-dev.json` | Agent: resources, tools, MCP, hooks (V3 format) |
| `scripts/hook-core.mjs` | Pure functions, no I/O |
| `scripts/hook-log.mjs` | Entry point: stdin, spawn checks, append, exit code |
| `scripts/hook-summary.mjs` | Reads the log, prints the summary via `hook-core` |
| `docs/hook-log.jsonl` | Evidence, append-only |
| `docs/kiro-cli-agent.md` | Plain statement of what is and is not observed |
| `tests/unit/hook-core.test.ts` | Unit tests for the pure functions |

## Agent file

Format follows the verified V3 sample: `hooks` is an array of `{ name, trigger, matcher?, action: { type: "command", command }, timeout }`. Triggers: `agentSpawn`, `preToolUse`, `postToolUse`, `stop`. Tool matchers: `shell`, `write`.

- `resources`: `file://.kiro/steering/*.md`.
- `tools`: `read`, `write`, `shell`, `@usda-fdc`. `allowedTools`: `fs_read`, `fs_write`, `execute_bash`, `@usda-fdc`. Exact field names are settled by `kiro-cli agent validate`, not guessed.
- `mcpServers.usda-fdc`: `command: node`, `args: ["packages/usda-fdc-mcp/dist/index.js"]`, `env: { "FDC_API_KEY": "${FDC_API_KEY}" }`. The server needs `npm run build:mcp` first. The agent never holds a value.

| Name | Trigger | Matcher | Command | Timeout (s) |
| --- | --- | --- | --- | --- |
| session-start | agentSpawn | none | `node scripts/hook-log.mjs session-start` | 10 |
| secret-scan | preToolUse | shell | `node scripts/hook-log.mjs secret-scan` | 30 |
| post-write | postToolUse | write | `node scripts/hook-log.mjs claims-lint typecheck?` | 120 |
| session-end | stop | none | `node scripts/hook-log.mjs session-end` | 10 |

`typecheck?` means conditional: `hook-log.mjs` runs `typecheck` only when `shouldTypecheck(path)` is true.

## Event handling

The stdin event has `session_id`, `hook_event_name`, `cwd`, and for tool events `tool_name`, `tool_input`, `tool_response`. `hook-log.mjs` reads only `session_id`, `hook_event_name`, `tool_name` and a path from `tool_input` (the first string among `path`, `file_path`, `filePath`; the exact key is confirmed from a real event in task 4, and the script copies no other `tool_input` field).

## Pure functions (`hook-core.mjs`)

- `extractPath(toolInput): string | undefined`. Reads path keys only. Returns a repo-relative form when `cwd` is given.
- `shouldTypecheck(path): boolean`. True for `.ts` and `.tsx`, case-sensitive.
- `plannedChecks(event, argvChecks): string[]`. Applies the typecheck rule.
- `buildLogLine({ event, check, ok, ms, now }): LogLine`. Builds the allow-listed fields only. Unknown fields are dropped. `ms` is a non-negative integer.
- `serializeLine(line): string`. One JSON line ending in `\n`.
- `exitCodeFor(check, ok): 0 | 2`. 2 only for `secret-scan` with `ok = false`.
- `parseLog(text): { lines, skipped }`. Blank and malformed lines count as skipped.
- `summarize(lines, skipped)`. Counts per event, per check (pass, fail), totals, distinct `session` ids, and `skipped`.
- `formatSummary(summary): string`.

`LogLine` is `{ ts, event, check, ok, ms, session, tool?, path? }`. There is no field that can hold a body.

## Entry script

1. Read stdin to a string. Parse it. A parse error produces an empty event.
2. For each planned check, time it and run it with `spawnSync`, `shell: false`, stdout and stderr discarded or captured only for exit status. Checks: `secret-scan` runs `node scripts/secret-scan.mjs`. `claims-lint` and `typecheck` run `npm run -s <name>`. `session-start` and `session-end` run nothing and are `ok`.
3. Append the line with `appendFileSync` (single write per line, creates `docs/` if absent).
4. Exit with `exitCodeFor`. On secret-scan failure, write one short sentence to stderr, which Kiro shows the agent. It names the check, not any matched value.
5. Any unexpected error inside the logger is swallowed except for `secret-scan`, which fails closed (exit 2).

## Testing

Unit tests call the pure functions with literal events. They cover: path extraction, the `.ts`/`.tsx` rule, the allow-list (a `tool_input` carrying `content`, `command` and a fake key-shaped string yields a line that contains none of them), `exitCodeFor`, `parseLog` on blank and malformed lines, and `summarize` on a fixed list with exact expected counts, including distinct sessions and an empty input. No test spawns a process. A property test checks that `serializeLine(buildLogLine(...))` for arbitrary event strings parses back to only allow-listed keys.

Evidence comes from running headless sessions after implementation. The log is not seeded and not edited.

## Risks

- Hook command timing or field names may differ from the sample. Mitigation: validate the agent file, then observe one headless session before documenting.
- `typecheck` is slow. Timeout 120 s, and a timeout is logged as `fail`.
