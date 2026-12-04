---
inclusion: always
---

# Project Structure

## Directory Layout

```
cursed-objects/
├── public/
│   └── data/               # Committed JSON snapshots built by scripts/
│       ├── cpsc.json
│       └── nhtsa.json
├── src/
│   ├── core/               # Pure matching logic — no DOM, no React, no Node APIs
│   ├── data/               # API adapters and snapshot loaders
│   └── ui/                 # React components and pages
├── mcp/                    # MCP server (stdio transport)
├── scripts/                # Snapshot builder scripts (Node, run outside the browser)
└── tests/                  # Mirrors src/ — tests live alongside the code they cover
    ├── core/
    ├── data/
    └── ui/
```

## Layer Rules

### `src/core`

- **Framework-free.** No React imports, no DOM globals, no Node-only APIs.
- Contains all recall-matching logic: tokenization, scoring, confidence-tier assignment, severity ranking.
- Exported as plain TypeScript functions and types.
- Shared by both `src/ui` (via the React app) and `mcp/` (via the MCP server). Neither consumer reimplements matching logic.
- Property-based tests in `tests/core/` using fast-check are mandatory for the matching and scoring functions.

### `src/data`

- API adapters for CPSC (SaferProducts.gov REST) and NHTSA (`api.nhtsa.gov/recalls`).
- Snapshot loaders that read from `public/data/*.json` at runtime.
- CSV parser for order-history uploads.
- Each adapter normalises its source into the shared internal `RecallRecord` type defined in `src/core`.
- Contract tests in `tests/data/` use recorded fixtures (see `data-sources.md`).

### `src/ui`

- React components only. No business logic that belongs in `src/core`.
- Haunted house floor plan, ghost components, item entry forms, CSV upload, severity display, exorcism flow.
- Reads from `src/core` for matching and from `src/data` for fetching/loading.

### `mcp/`

- MCP server using `@modelcontextprotocol/sdk`, stdio transport.
- Imports `src/core` matching functions directly.
- Exposes the `check_recalls(items)` tool.
- Has its own `tsconfig` extending the root, compiled separately.

### `scripts/`

- Node scripts that call CPSC and NHTSA APIs and write `public/data/*.json`.
- Run via `npm run build:data`; not imported by the browser bundle.
- Must be runnable in isolation without a running dev server.

## Naming Conventions

- Files: `kebab-case` for all source files.
- Types and interfaces: `PascalCase`.
- Functions and variables: `camelCase`.
- Test files: `<subject>.test.ts` or `<subject>.test.tsx`, co-located under `tests/` mirroring the source path.

## Key Shared Types (defined in `src/core`)

- `UserItem` — a user-registered belonging (name, category, optional identifiers).
- `RecallRecord` — normalised recall entry from either CPSC or NHTSA.
- `RecallMatch` — a `(UserItem, RecallRecord, confidence, severity)` tuple.
- `Confidence` — `'confirmed' | 'likely' | 'check'`.
- `Severity` — `'death' | 'fire-burn' | 'injury' | 'other'`.
