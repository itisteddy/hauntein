# Requirements Document

## Introduction

A project Kiro CLI agent named `hauntein-dev`. It loads the project steering, can use the `usda-fdc` MCP server, and runs real CLI-agent hooks that leave an append-only evidence log. This spec covers developer tooling only. It changes no app behavior.

Terms. "CLI-agent hook": an entry in the `hooks` array of `.kiro/agents/hauntein-dev.json`. "IDE-format hook": a file in `.kiro/hooks/*.json`. Only CLI-agent hooks observed in headless sessions are in scope for evidence. IDE-format hooks have not been observed running and are not claimed.

## Requirements

### Requirement 1: Agent file

**User Story:** As a developer, I want a project agent that already knows the rules and tools, so that every headless session starts with the same context.

#### Acceptance Criteria

1. THE file `.kiro/agents/hauntein-dev.json` SHALL pass `kiro-cli agent validate --path`.
2. THE agent SHALL load every file in `.kiro/steering/*.md` as a resource.
3. THE agent SHALL allow the read, write and shell tools and the MCP server `usda-fdc`.
4. THE agent SHALL define the `usda-fdc` MCP server as `node packages/usda-fdc-mcp/dist/index.js`, passing the key only as the reference `"${FDC_API_KEY}"` in `env`.
5. THE repository SHALL NOT contain a value for `FDC_API_KEY`, `GEMINI_API_KEY` or any other key, in the agent file, scripts, logs or docs.

### Requirement 2: Hooks

**User Story:** As a developer, I want hooks that check my work as the agent acts and record each firing, so that there is evidence of what ran.

#### Acceptance Criteria

1. THE agent SHALL define a SessionStart hook (trigger `agentSpawn`) that runs `scripts/hook-log.mjs` with the check name `session-start`.
2. THE agent SHALL define a PreToolUse hook with matcher `shell` that runs `scripts/secret-scan.mjs` through `scripts/hook-log.mjs` with the check name `secret-scan`.
3. IF the secret scan fails, THEN the hook SHALL exit with code 2 so the shell call is blocked, and SHALL still log the failure.
4. THE agent SHALL define a PostToolUse hook with matcher `write` that runs `npm run -s claims-lint` with the check name `claims-lint`.
5. WHEN the written path ends in `.ts` or `.tsx`, THE PostToolUse hook SHALL also run `npm run -s typecheck` with the check name `typecheck`.
6. THE agent SHALL define a Stop hook that logs session end with the check name `session-end`.
7. WHEN a PostToolUse check fails, THE hook SHALL log `fail` and SHALL exit 0, because the tool call has already happened.
8. EACH hook SHALL have a timeout, and a check that times out SHALL be logged as `fail`.
9. THE log line SHALL contain: ISO timestamp `ts`, `event`, `check`, `ok`, `ms`, the `session` id, and, only when present in the event, `tool` and `path`.
10. THE log SHALL NOT contain `tool_input` text bodies, `tool_response` bodies, command text, environment values or keys. The path is the only part of `tool_input` that may be read.

### Requirement 3: Entry point and summary

**User Story:** As a developer, I want one hook script and one summary script, so that the evidence is simple to produce and to read.

#### Acceptance Criteria

1. `scripts/hook-log.mjs` SHALL be the only hook entry point. It SHALL read one JSON event from stdin, run the checks named on its command line, append one line to `docs/hook-log.jsonl` per check, and exit non-zero only for the secret-scan block (code 2).
2. IF stdin is empty or not valid JSON, THEN `hook-log.mjs` SHALL log a `fail` line for the check and exit 0, except for `secret-scan`, which SHALL exit 2.
3. `scripts/hook-summary.mjs` SHALL read `docs/hook-log.jsonl` and print exact counts per event and per check, with pass and fail totals and the number of distinct sessions.
4. THE summary SHALL count only lines present in the file. Lines that are blank or not valid JSON SHALL be reported as a skipped count and not counted as events. An absent file SHALL print zero for every count.
5. THE logic SHALL be pure functions (event to log line, path-suffix rule, log-line sanitizing, summary reducer) in a module that does no I/O, covered by unit tests that spawn no process.
6. THE package scripts SHALL include `hook-summary`, which runs the summary script.

### Requirement 4: Evidence and honesty

**User Story:** As a judge, I want to know exactly what was observed, so that I can trust the claims.

#### Acceptance Criteria

1. `docs/hook-log.jsonl` SHALL be append-only and committed, and SHALL NOT be edited by hand.
2. `docs/kiro-cli-agent.md` SHALL state plainly that these are CLI-agent hooks observed in headless `kiro-cli chat --no-interactive --agent hauntein-dev` sessions.
3. `docs/kiro-cli-agent.md` SHALL state that the IDE-format hooks in `.kiro/hooks` are not claimed as observed.
4. WHEN the log has no lines, THE docs SHALL say no firings have been recorded. They SHALL NOT quote counts that the summary does not print.
5. THE `docs/kiro-log.md` entry SHALL record only what was done and observed.
