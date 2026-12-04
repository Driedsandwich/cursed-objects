---
inclusion: always
---

# Tech Stack

## Languages and Runtime

- **TypeScript** — strict mode; no implicit `any`.
- **Node.js** — for build scripts and the MCP server.

## Frontend

- **Vite** — bundler and dev server.
- **React** — UI framework (functional components, hooks only; no class components).

## Testing

- **Vitest** — unit and integration tests.
- **fast-check** — property-based tests for the matching core (src/core) and data parsers (src/data).

## Data Pipeline

Recall data is served as static JSON snapshots so the app works on **GitHub Pages without a backend**:

- Node scripts in `scripts/` fetch from CPSC and NHTSA APIs and write bundled snapshots to `public/data/*.json`.
- The browser loads snapshots on startup.
- **Optional live refresh**: both CPSC (SaferProducts.gov) and NHTSA APIs support CORS, so the browser may re-fetch on demand. This is an enhancement, not a requirement for static deployment.

## MCP Server

An MCP server lives in `mcp/`, implemented with **`@modelcontextprotocol/sdk`** (stdio transport).

- Exposes a `check_recalls(items)` tool.
- Reuses the matching core from `src/core` directly — no duplicated logic.
- Licensed MIT.

## Deployment Target

GitHub Pages (static). No server-side code runs in production. The MCP server is a local developer/integration tool.

## License

MIT.

## Language

English UI copy throughout.

## Constraints

- No backend in the deployed app.
- No build-time calls to external APIs that could break CI; snapshot scripts run separately and their output is committed.
- Node scripts that build snapshots must be runnable independently (`npm run build:data` or similar).
