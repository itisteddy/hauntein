---
inclusion: always
---

# Technology

## Stack

- **App:** Vite + React + TypeScript, mobile-first PWA. Camera via `<input type="file" accept="image/*" capture>`.
- **UI:** Tailwind CSS, Motion (Framer Motion) for animation, self-hosted open-license fonts only.
- **State:** Zustand. Persistence: IndexedDB via Dexie. No user accounts.
- **Server:** two Netlify Functions in TypeScript: `/api/vision` (Gemini `gemini-3.8-flash` or the current equivalent, strict JSON schema) and `/api/fdc` (USDA FoodData Central, server-side key, 24-hour cache).
- **Tests:** Vitest, fast-check for property-based tests, Playwright for e2e at a 390×844 viewport.
- **Validation:** zod for vision and FDC payloads.
- **Hosting:** Netlify free plan, preferably deployed through Kiro's curated Netlify power. Keep production deploys low (a hard monthly credit cap). Cloudflare Pages is the backup if Netlify credits run out, because the demo must stay up through 29 January 2027.
- **Developer tooling:** `packages/usda-fdc-mcp` (MCP TypeScript SDK, stdio) and `powers/usda-fooddata`. These are created in the usda-fdc-mcp-power spec, not guessed in application files.

## Rules

- Do not add a dependency without a short reason. Prefer the stack above.
- API keys live in environment variables only (`FDC_API_KEY`, `GEMINI_API_KEY`). Never in client code, README examples, fixtures, or git.
- The repository must include `.env.example` with variable names only.
- Demo Mode (`?demo=1`) must not call `/api/vision` or `/api/fdc`.
- Domain math is TypeScript, tested with examples and fast-check. Do not move domain functions into React components.
- Target Node and package-manager versions should be recorded here once the scaffold is generated: `[FILL AFTER SCAFFOLD]`.
