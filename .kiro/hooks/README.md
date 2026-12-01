# Planned Kiro hooks

JSON files in this folder use the documented `version: "v1"` schema and the documented `PostFileSave` and `PreToolUse` trigger names.

Before the first implementation session, re-check trigger IDs, matcher syntax, and deny/exit codes against [Hook types](https://kiro.dev/docs/hooks/types/). The plan also calls for a **post-task verify** hook (full `vitest --run` plus a build, appending to `docs/kiro-log.md`). That trigger ID was not committed here because it was not confirmed in the saved hook-types list at scaffold time. Add it during setup once the official name is confirmed. Do not invent a trigger.

`test-domain-on-save`, `typecheck-on-save`, and `secret-guard` assume `scripts/` and the Vite toolchain exist. They will fail until nutrition-engine task 1 has been run. It is fine to set `"enabled": false` until then.

The secret-guard matcher should be tightened to the official write-tool selector once hook types are checked. A failed scan must block the write, not just log.
