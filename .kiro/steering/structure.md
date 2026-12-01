---
inclusion: always
---

# Project structure

Target layout after Kiro implements the specs. This scaffold may only contain `/.kiro`, docs, LICENSE, README, and `.env.example` until then.

```
hauntein/
  LICENSE  README.md  .env.example  .gitignore   # .gitignore must not exclude .kiro
  .kiro/specs/  .kiro/steering/  .kiro/hooks/  .kiro/agents/  .kiro/settings/
  powers/usda-fooddata/{plugin.json,mcp.json,skills/usda-lookup/SKILL.md}
  packages/usda-fdc-mcp/
  src/domain/     # pure TypeScript, no I/O, no React, no fetch
  src/data/curated-foods.json
  src/services/   # vision, fdc, db, image
  src/ui/         # screens and the Boo ghost
  src/demo/       # fixtures for Demo Mode
  netlify/functions/{vision,fdc}.ts
  tests/unit/  tests/property/  tests/e2e/
  docs/kiro-log.md
```

## Conventions

- `src/domain` stays side-effect free. If a function needs fetch, IndexedDB, the DOM, or the clock (except via an injected date argument), it does not belong in `domain`.
- Name units in types (`Grams`, `Interval`) rather than unexplained numbers.
- Tests for a domain module live under `tests/` and import the domain directly.
- Netlify functions validate input, call upstream APIs, and return typed JSON. They do not implement interval math; they call domain helpers if needed, or leave math to the client domain layer.
- Do not commit `dist/`, `node_modules/`, `.env`, or keys.
- Keep `/.kiro` at the repository root and never add it to `.gitignore`.
