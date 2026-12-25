# Design — Haunted House UI

## Purpose

This document describes the architecture, component structure, visual design, and key implementation decisions for the Cursed Objects haunted house UI. It is a companion to `requirements.md`.

---

## Architecture overview

The app is a pure client-side React SPA. No server-side code runs in production.

```
src/ui/
├── app.tsx                  # Root component: state, routing between views
├── main.tsx                 # Vite entrypoint, ReactDOM.createRoot
├── hooks/
│   ├── use-app-state.ts     # localStorage read/write; wraps all persistent state
│   ├── use-matches.ts       # Derives RecallMatch[] from items + snapshot
│   └── use-live-refresh.ts  # Browser fetch of CPSC / NHTSA APIs
├── components/
│   ├── house/
│   │   ├── haunted-house.tsx  # Outer inline SVG container
│   │   ├── room.tsx           # SVG <g> element for one room, accepts ghost children
│   │   └── ghost.tsx          # SVG ghost shape, button semantics, intensity props
│   ├── panels/
│   │   ├── detail-panel.tsx   # Slide-in/overlay panel: item heading, badges, checklist
│   │   ├── remedy-checklist.tsx # Checklist rows + Exorcise button logic
│   │   └── exorcised-list.tsx   # Below-house list of resolved items
│   ├── forms/
│   │   ├── add-item-form.tsx    # Text + room selector
│   │   ├── csv-upload.tsx       # File input → parseCsv → room assign
│   │   ├── vehicle-form.tsx     # Year / make / model
│   │   └── car-seat-form.tsx    # Model + manufacture date
│   ├── match-list.tsx           # Sorted active-matches list below the house
│   ├── summary-bar.tsx          # "N steps left across M recalls" sentence
│   ├── disclaimer.tsx           # Always-visible disclaimer strip
│   └── live-refresh-button.tsx  # "Check live data" button + status message
└── lib/
    ├── demo-data.ts           # Fixed demo home items + room assignments
    ├── remedy-steps.ts        # deriveRemedySteps(options): Step[]  ← pure function
    ├── sort-matches.ts        # Thin wrapper over src/core buildSummary + confidence sort
    ├── snapshot-loader.ts     # fetch('/data/cpsc.json') + fetch('/data/nhtsa.json')
    └── storage.ts             # localStorage key, serialise/deserialise AppState
```

**Layer boundary:** `src/ui` imports from `src/core` and `src/data` but never the reverse. No matching logic lives in components.

---

## State model

```ts
interface RoomAssignment {
  itemId: string;
  room:   Room;
}

type Room = 'Nursery' | 'Bedroom' | 'Living Room' | 'Kitchen' | 'Garage';

interface AppState {
  items:        UserItem[];          // from src/core types
  rooms:        RoomAssignment[];
  exorcised:    string[];            // item IDs
  tickedSteps:  Record<string, string[]>; // matchKey → ticked step IDs
  snapshot:     { cpsc: RecallRecord[]; nhtsa: RecallRecord[]; fetchedAt?: string };
  liveStatus:   'idle' | 'loading' | 'ok' | 'partial' | 'error';
}
```

`matchKey` is `${item.id}:${recall.id}` — stable across renders, persisted in `tickedSteps`.

The full `AppState` is serialised to `localStorage` under key `cursed-objects-v1`. On version bump the old key is ignored and the state resets cleanly.

> **Amended 2026-12-25 (outside Kiro):** `snapshot` is replaced by `live` (only the notices found live that match an item; the committed copy is loaded on every visit), and `exorcised` holds `matchKey`s, one per notice, instead of item IDs. State stored by the earlier version is still read, except its handled marks: they covered a whole item, so its notices are open again. Points 2 and 6 below change accordingly: the copy is always fetched, and exorcising hides one notice, not the item.

---

## Data flow

1. App mounts → `useAppState` reads `localStorage` → hydrates `AppState`.
2. If no snapshot in state, `snapshot-loader.ts` fetches `./data/cpsc.json` and `./data/nhtsa.json`.
3. `useMatches` derives `RecallMatch[]` by calling:
   - `matchCpsc(generalItems, allRecords)` from `src/core`
   - `matchNhtsa(vehicleItem, allRecords)` per vehicle/car-seat item from `src/core`
4. Ghost components receive their match's severity to set visual intensity.
5. `deriveRemedySteps` in `src/ui/lib/remedy-steps.ts` converts `remedyOptions` to step lists. This is a pure function tested with fast-check (REQ-12).
6. Exorcise flow: when enabled, marks item ID in `exorcised[]` → `useMatches` excludes it from active matches → ghost fades out.

---

## House SVG design

The house is a **fixed-size inline SVG** (viewBox `0 0 900 600`, responsive via `width: 100%; max-width: 900px`).

Room layout (two floors):

```
┌─────────────────────────────────┐
│  Nursery  │  Bedroom  │ ───── ▲ │  ← upper floor
│           │           │  attic  │
├───────────┼───────────┴─────────┤
│  Living Room  │  Kitchen │      │  ← ground floor
│               │          │Garage│
└───────────────┴──────────┴──────┘
```

Each room is a `<g>` element with a `<rect>` background, a `<text>` room label, and a `<title>` for screen readers.

Ghost design: a simple SVG path (rounded teardrop shape with wavy bottom hem). Ghost intensity is communicated through:

| Severity | Opacity | Drop-shadow blur | Scale | Label text |
|----------|---------|-----------------|-------|------------|
| `death` | 1.0 | 16px | 1.15 | "☠ Death" |
| `fire-burn` | 0.88 | 10px | 1.05 | "🔥 Fire/Burn" |
| `injury` | 0.72 | 6px | 1.0 | "⚠ Injury" |
| `other` | 0.50 | 2px | 0.95 | "• Other" |

The label is rendered as `<text>` inside the ghost's `<g>`, always visible (not on hover only), fulfilling the colour-independence requirement (REQ-5).

Each ghost `<g>` has `role="button"` `tabIndex={0}` and `aria-label` = `"${item.name}, ${severity} severity recall"`. Keyboard activation is `onKeyDown` for Enter and Space.

---

## Detail panel

A fixed-position overlay (right-side drawer on wide screens, bottom sheet on narrow screens). Opened state is local component state; closing is via an × button or pressing Escape.

Component structure:
1. `<h2>` — user's item name (not the recall title).
2. Severity badge — pill with text and an icon glyph (not colour-only).
3. Confidence badge — pill + one-line meaning text.
4. `<p>` hazard text.
5. `<a>` to official URL — `target="_blank" rel="noopener noreferrer"`.
6. `<details><summary>Official notice title</summary>` — collapsed by default.
7. `<RemedyChecklist>` — see below.
8. "Exorcise" button.

### Remedy checklist design

`deriveRemedySteps(options: RemedyOption[]): { id: string; text: string }[]`

Mapping (all lists start with "Stop using it"):

| Option | Steps (after "Stop using it") |
|--------|-------------------------------|
| `Refund` | "Contact the manufacturer or retailer for a refund", "Return or dispose of the product as instructed" |
| `Repair` | "Schedule the free repair through the manufacturer", "Do not use the product until the repair is confirmed complete" |
| `Replace` | "Contact the manufacturer for a free replacement", "Return the original product as instructed" |
| `Dispose` | "Follow local disposal or recycling guidelines", "Confirm disposal with the manufacturer if required" |

When `options` is empty, the fallback list is: ["Stop using it", "Check the official notice for instructions"].

Steps are deduplicated by text: "Stop using it" appears once at the top regardless of how many options are present.

The function is in `src/ui/lib/remedy-steps.ts` (framework-free, pure).

---

## Visual design

### Colour palette

| Token | Hex | Use |
|-------|-----|-----|
| `--bg-deep` | `#0a0c14` | Page background |
| `--bg-room` | `#111827` | House room fill |
| `--bg-room-hover` | `#1a2234` | Room hover state |
| `--bg-panel` | `#131a2a` | Detail panel |
| `--text-primary` | `#e8eaf0` | Body text (contrast ≥ 4.5:1 on `--bg-deep`) |
| `--text-secondary` | `#9ba3c0` | Secondary / muted text |
| `--accent-moon` | `#c8d8f8` | Moonlit highlight, links |
| `--accent-ember` | `#ff6b35` | Ember glow, warning |
| `--accent-spectral` | `#7ec8d4` | Ghost fill, spectral UI |
| `--severity-death` | `#c0392b` | Death badge bg |
| `--severity-fire` | `#e67e22` | Fire/burn badge bg |
| `--severity-injury` | `#f1c40f` | Injury badge bg (dark text) |
| `--severity-other` | `#4a5568` | Other badge bg |

All badge and text combinations have been selected to meet WCAG AA. `--severity-injury` uses `--bg-deep` as its text colour to achieve contrast.

No cream, ivory, or beige appears anywhere.

### Typography

**Display font:** "Cinzel" (OFL 1.1, available on Google Fonts) — used only for the app title and room labels. Self-hosted in `public/fonts/Cinzel/`. Licence file `public/fonts/Cinzel/OFL.txt` committed alongside the font files.

**Body:** `system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif` — no additional body font loaded.

Type scale (rem, base 16 px):

| Role | Size | Weight |
|------|------|--------|
| App title | 2.25rem | 700 |
| Section heading | 1.5rem | 600 |
| Panel heading (item name) | 1.25rem | 600 |
| Body | 1rem | 400 |
| Small / badge | 0.8125rem | 500 |
| Disclaimer | 0.875rem | 400 |

### Spacing

4 px base unit. Scale: 4, 8, 12, 16, 24, 32, 48, 64 px. No arbitrary values.

### Motion

Ghost fade-out: 400 ms `opacity` transition. `@media (prefers-reduced-motion: reduce)` sets `transition: none` and `animation: none` globally.

Ghost idle animation: gentle float (`transform: translateY`) on a 3 s loop. Disabled under `prefers-reduced-motion`.

---

## Build configuration

### Vite

- `base: './'` — required for GitHub Pages project-site deployment.
- `build.outDir: 'dist'`
- Font files in `public/fonts/` are served as static assets; no Vite processing needed.
- `rollup-plugin-license` generates `dist/third-party-licenses.txt` during `vite build`.

### TypeScript

The existing `tsconfig.json` is extended for the UI:
- Add `"jsx": "react-jsx"` to `compilerOptions`.
- Add `"lib": ["ES2022", "DOM", "DOM.Iterable"]`.
- Add `src/ui/**/*` and `tests/ui/**/*` to `include`.
- Add `@types/react` and `@types/react-dom` to devDependencies.

### Vitest

- Extend `vitest.config.ts` to add `environment: 'jsdom'` for the `tests/ui/**` glob, keeping `environment: 'node'` for core and data tests via `environmentMatchGlobs`.
- Add `@testing-library/react` and `@testing-library/user-event`.

---

## scripts/build-data.ts

Runs with `npx tsx scripts/build-data.ts`. Key design decisions:

- **Sequential per source**: CPSC queries run sequentially (not concurrently) to avoid rate-limiting; NHTSA vehicle queries also sequential.
- **Write atomically**: each file is written only after all records for that source are collected. On error, the existing file is not touched.
- **Generic demo vehicles** (never brand names): e.g., `{ make: 'GENERIC', model: 'MINIVAN', year: 2018 }` — but since the NHTSA API requires real make/model values to return results, the script uses generic vehicle categories that are known to have recall data (e.g. a year/make/model triple with known airbag or brake recalls — documented in a comment in the script but not exposed to the UI as brand names).
- **Size guard**: after writing, the script logs combined file size and warns if over 2.8 MB, fails if over 3 MB.
- **fetchedAt**: both JSON files wrap their arrays under `{ fetchedAt: string; records: RecallRecord[] }`.

---

## GitHub Actions — `.github/workflows/pages.yml`

> **Amended 2026-12-04 (outside Kiro):** the site is published with `npm run deploy` (the `gh-pages` package pushes `dist/` to the `gh-pages` branch) instead of the GitHub Actions workflow below. No workflow file is committed.

Trigger: `push` to `main`.

Steps:
1. `actions/checkout@v4`
2. `actions/setup-node@v4` with Node 20, `cache: 'npm'`
3. `npm ci`
4. `npm run build` (does **not** run `build:data`)
5. `actions/upload-pages-artifact@v3` with `path: dist`
6. `actions/deploy-pages@v4`

Required permissions: `contents: read`, `pages: write`, `id-token: write`.

---

## Decisions, trade-offs, and what was cut

### Treated as refinement (implemented but details left to implementer)

- Exact ghost SVG path shape — the spec requires a recognisable ghost silhouette; exact bezier curves are an implementation detail.
- Panel animation (slide-in direction, easing) — must respect `prefers-reduced-motion` but exact timing is a refinement.
- Mobile layout breakpoints — the house SVG is `width: 100%`; exact collapse behaviour of the forms panel on small screens is a refinement.
- Exact wording of inline form validation messages.

### Cut from initial scope

- **Ghost sound effects**: excluded; adds complexity and no accessibility fallback path was specified.
- **House room hover tooltips**: room labels are always visible via `<text>` elements; additional tooltips were removed to keep the SVG clean.
- **Animated ghost entry**: ghosts appear immediately (no fly-in) to keep motion minimal by default; idle float animation is opt-in by not being reduced-motion only.
- **Multi-match per room stacking layout**: when two items in the same room both match, ghosts are rendered at different y-offsets within the room; a dedicated stacking algorithm was considered and deferred — simple offset-by-index is sufficient for the demo scale.
- **Confidence filter toggle**: a filter-by-confidence UI was considered but removed to keep the initial scope to 12 tasks; the sorted list exposes confidence clearly.
- **Print stylesheet**: out of scope for a Halloween demo.
- **i18n**: English only as specified.
