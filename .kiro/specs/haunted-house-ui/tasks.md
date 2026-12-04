# Tasks — Haunted House UI

Tasks are ordered by dependency. Each task has a "done when" check that can be verified without running the full app.

---

## Task 1 — Project scaffold

Set up the Vite + React + TypeScript build, extend the existing config, and add all new dependencies.

**Work:**
- Add `vite`, `react`, `react-dom`, `@types/react`, `@types/react-dom`, `@testing-library/react`, `@testing-library/user-event`, `tsx`, `rollup-plugin-license` to `devDependencies`.
- Create `vite.config.ts` with `base: './'`, `build.outDir: 'dist'`, and `rollup-plugin-license` emitting `dist/third-party-licenses.txt`.
- Update `tsconfig.json`: add `"jsx": "react-jsx"`, `"lib": ["ES2022", "DOM", "DOM.Iterable"]`, include `src/ui/**/*` and `tests/ui/**/*`.
- Update `vitest.config.ts`: add `environmentMatchGlobs` so `tests/ui/**` uses `jsdom` and all other tests keep `node`.
- Create `index.html` at the repo root with a `<div id="root">` and a `<script type="module" src="./src/ui/main.tsx">`.
- Create `src/ui/main.tsx` (ReactDOM.createRoot stub) and `src/ui/app.tsx` (renders `<h1>Cursed Objects</h1>`).
- Add npm scripts to `package.json`: `dev`, `build`, `preview`, `test` (replace existing), `typecheck`, `build:data`.

**Done when:**
- `npm run typecheck` exits 0.
- `npm run build` exits 0 and `dist/index.html` exists.
- `dist/third-party-licenses.txt` exists after build.
- `npm test` exits 0 (even with no UI tests yet).

---

## Task 2 — Snapshot data pipeline (`scripts/build-data.ts`)

Write the data pipeline script that fetches CPSC and NHTSA recall data and writes the committed snapshots.

**Work:**
- Create `scripts/build-data.ts` using `tsx` (Node, no browser APIs).
- CPSC: iterate the 12 generic product query terms; call `https://www.saferproducts.gov/RestWebServices/Recall?format=json&ProductSearch={term}`; normalise each response with `normaliseCpsc` from `src/data`; deduplicate by `RecallRecord.id`.
- NHTSA: query `api.nhtsa.gov/recalls/recallsByVehicle` for 2–3 demo vehicles; normalise with `normaliseNhtsaEnvelope` from `src/data`.
- Write `public/data/cpsc.json` as `{ fetchedAt: string; records: RecallRecord[] }`.
- Write `public/data/nhtsa.json` as `{ fetchedAt: string; records: RecallRecord[] }`.
- Guard: log combined size; exit non-zero if over 3 MB; do not overwrite on error.
- Commit the resulting snapshot files.

**Done when:**
- `npm run build:data` exits 0.
- `public/data/cpsc.json` and `public/data/nhtsa.json` exist and are valid JSON matching `{ fetchedAt: string; records: RecallRecord[] }`.
- Combined file size is under 3 MB.
- Running `npm run build:data` a second time overwrites files with fresh data.

---

## Task 3 — App state, localStorage, and snapshot loader

Implement the state model, `localStorage` persistence, and snapshot loading before any UI is wired.

**Work:**
- Create `src/ui/lib/storage.ts`: define `AppState` interface; `loadState()` / `saveState(state)` using `localStorage` key `cursed-objects-v1`; return `null` on parse failure.
- Create `src/ui/lib/snapshot-loader.ts`: `loadSnapshot()` fetches `./data/cpsc.json` and `./data/nhtsa.json`, parses envelopes, returns `{ cpsc: RecallRecord[]; nhtsa: RecallRecord[] }`. Handles fetch errors gracefully (returns empty arrays for failing source).
- Create `src/ui/hooks/use-app-state.ts`: initialises from `localStorage` or empty state; loads snapshot on first mount; exposes `state`, `dispatch` (or setter functions).
- Create `src/ui/lib/demo-data.ts`: export `DEMO_ITEMS: (UserItem & { room: Room })[]` — 6–8 items covering Nursery, Bedroom, Living Room, Kitchen, Garage, with one vehicle and one car seat. Generic names only.

**Done when:**
- `loadState()` returns `null` when `localStorage` is empty.
- `loadState(saveState(state)) === state` (round-trip test in `tests/ui/storage.test.ts`).
- `snapshot-loader.ts` does not import any React.
- `DEMO_ITEMS` contains no brand names (manual review).

---

## Task 4 — Demo home and matching integration

Wire the demo data through the matching core and verify the ≥ 3 matches / ≥ 2 severities requirement.

**Work:**
- Create `src/ui/hooks/use-matches.ts`: takes `items: UserItem[]`, `records: RecallRecord[]`, `exorcised: string[]`; calls `matchCpsc` and `matchNhtsa` from `src/core`; returns active `RecallMatch[]` (excluding exorcised item IDs).
- Create `tests/ui/demo-home.test.ts`: import `DEMO_ITEMS`, import committed snapshot from `public/data/cpsc.json` and `public/data/nhtsa.json`, call `useMatches` logic (or the underlying core functions directly) and assert ≥ 3 matches and ≥ 2 distinct severity values.
- Wire "Load demo home" button in `app.tsx` to load `DEMO_ITEMS` into state.

**Done when:**
- `tests/ui/demo-home.test.ts` passes (`npm test`).
- Loading the demo in the browser (dev server) renders the app without console errors.

---

## Task 5 — House cutaway SVG

Build the inline SVG house with rooms and ghost components (no matching data yet — accept match props).

**Work:**
- Create `src/ui/components/house/haunted-house.tsx`: inline SVG, viewBox `0 0 900 600`, two floors, 5–6 labelled rooms.
- Create `src/ui/components/house/room.tsx`: `<g>` with `<rect>`, `<text>` label, and `<title>` for accessibility.
- Create `src/ui/components/house/ghost.tsx`: props `{ match: RecallMatch; onSelect: () => void }`. SVG ghost shape with intensity properties derived from severity. Visible severity label text. `role="button"`, `tabIndex={0}`, `aria-label`. Keyboard handler for Enter/Space.
- CSS: ghost idle float animation; `@media (prefers-reduced-motion: reduce)` disables it.
- Render ghosts in the house: for each active match, place a ghost in its item's room using room positions from a room-coordinate map.

**Done when:**
- `npm run typecheck` exits 0.
- House SVG renders in the browser with room labels visible.
- Each ghost shows a severity text label (not colour-only).
- Tab key cycles through all ghosts; each has a unique accessible name (verified with browser DevTools accessibility tree).

---

## Task 6 — Remedy steps logic and property test

Implement `deriveRemedySteps` and its fast-check property test before wiring it into the UI.

**Work:**
- Create `src/ui/lib/remedy-steps.ts`: pure function `deriveRemedySteps(options: RemedyOption[]): { id: string; text: string }[]`. Maps each `RemedyOption` to 3 steps per the design table; deduplicates; always starts with "Stop using it". Fallback for empty options.
- Create `tests/ui/remedy-checklist.test.ts`: fast-check property tests:
  1. Any non-empty subset of `RemedyOption` values → result is non-empty.
  2. First step text is always `"Stop using it"`.
  3. No duplicate step text within one result.

**Done when:**
- `tests/ui/remedy-checklist.test.ts` passes.
- `deriveRemedySteps(['Refund', 'Repair', 'Replace', 'Dispose'])` returns a list starting with "Stop using it" with no duplicates.
- The function has no React imports.

---

## Task 7 — Detail panel and exorcise flow

Build the detail panel component and wire the exorcise flow.

**Work:**
- Create `src/ui/components/panels/remedy-checklist.tsx`: renders step checkboxes; tracks ticked steps against `tickedSteps[matchKey]` in app state; "Exorcise" button disabled with visible message until all ticked.
- Create `src/ui/components/panels/detail-panel.tsx`: drawer overlay; heading = user item name; severity badge; confidence badge with one-line meaning; hazard text; official URL link (new tab); `<details>` disclosure for official title; `<RemedyChecklist>`; "Exorcise" button.
- Wire exorcise action in `use-app-state.ts`: add item ID to `exorcised[]`, persist to localStorage.
- Ghost fade-out: CSS `opacity` transition 400 ms on exorcised state; `prefers-reduced-motion` skips it.
- Create `src/ui/components/panels/exorcised-list.tsx`: list of items in `exorcised[]` state.
- Create `tests/ui/exorcise-flow.test.tsx`: render detail panel with one match; assert Exorcise button is disabled; tick all steps; assert button is enabled; click; assert item moves to exorcised list.

**Done when:**
- `tests/ui/exorcise-flow.test.tsx` passes.
- Detail panel heading is the user's item name, not the recall title (checked in test).
- Exorcise button disabled text is visible in the DOM when steps are incomplete.
- Ghost opacity visually changes on exorcise in the browser.

---

## Task 8 — Item entry forms

Implement all four entry methods for adding items.

**Work:**
- Create `src/ui/components/forms/add-item-form.tsx`: text input + room selector + submit; validates non-empty name.
- Create `src/ui/components/forms/csv-upload.tsx`: `<input type="file">` accepting `.csv`; reads file text; calls `parseCsv` from `src/data`; prompts for room assignment; adds items to state.
- Create `src/ui/components/forms/vehicle-form.tsx`: year (number input), make (text), model (text); validates all three fields; adds `UserItem` with `category: 'vehicle'`.
- Create `src/ui/components/forms/car-seat-form.tsx`: model (text), manufacture date (date input); adds `UserItem` with `category: 'car-seat'`.
- Each form clears itself on successful submit and focuses the first field.

**Done when:**
- `npm run typecheck` exits 0.
- Adding a text item in the browser immediately shows a ghost for it if a match exists in the snapshot.
- Submitting an empty form shows a validation error without adding an item.
- Uploading the sample CSV from `tests/fixtures/` adds its items to the list.

---

## Task 9 — Match list, summary bar, and disclaimer

Add the below-house list, summary sentence, and always-visible disclaimer.

**Work:**
- Create `src/ui/components/match-list.tsx`: renders active matches sorted by `SEVERITY_RANK` (from `src/core/summary`) descending then confidence descending. Each row shows item name, severity badge, confidence badge, and links to open the detail panel.
- Create `src/ui/components/summary-bar.tsx`: computes N (total unchecked steps) and M (distinct active recall IDs); renders "N remedy steps left across M active recalls". Updates reactively.
- Create `src/ui/components/disclaimer.tsx`: renders the exact disclaimer text from REQ-10; always visible; never conditionally hidden.
- Create `tests/ui/match-list.test.ts`: given a mixed severity/confidence match set, assert rendered list order matches expected sort.

**Done when:**
- `tests/ui/match-list.test.ts` passes.
- Disclaimer text is present in the rendered DOM at all times (checked in test).
- Summary sentence updates when a ghost is exorcised (browser manual check).

---

## Task 10 — Visual design and font

Apply the Halloween night visual design as specified in `design.md`.

**Work:**
- Create `src/ui/styles/tokens.css`: CSS custom properties for all colour and spacing tokens from the design.
- Create `src/ui/styles/global.css`: base resets, body background (`--bg-deep`), font stack.
- Create `src/ui/styles/components.css`: badge styles for severity and confidence; ghost glow filters; detail panel drawer; form styles.
- Download and commit Cinzel font files to `public/fonts/Cinzel/` (Regular and Bold weights minimum) with `OFL.txt` licence file.
- Apply Cinzel to app title and room labels; system font to everything else.
- Verify WCAG AA contrast for all text/background pairs from the token table in `design.md`.
- Footer: add link to `./third-party-licenses.txt`.

**Done when:**
- Page background is dark (not cream/ivory/beige) — verified visually.
- Room labels use Cinzel; body text uses system font.
- `public/fonts/Cinzel/OFL.txt` exists.
- `dist/third-party-licenses.txt` is linked in the footer.
- Running a colour contrast checker on the token pairs confirms AA compliance.

---

## Task 11 — Live data refresh and Reset

Wire the "Check live data" button and the Reset control.

**Work:**
- Create `src/ui/hooks/use-live-refresh.ts`: `checkLive(items)` calls CPSC and NHTSA APIs in the browser for the user's current items; on success merges into snapshot state; on failure preserves existing results for that source; updates `liveStatus` in `AppState`.
- Create `src/ui/components/live-refresh-button.tsx`: renders "Check live data" button; shows a calm status message when `liveStatus` is `'partial'` or `'error'`; disables button while loading.
- Wire Reset button in `app.tsx`: clears `localStorage`, resets to empty `AppState`.

**Done when:**
- Clicking "Check live data" with no network triggers the calm failure message (test with network disabled in browser DevTools).
- Reset clears all items, ghosts, and exorcised items.
- `liveStatus: 'error'` message text does not contain alarming language (review in test snapshot or manual check).

---

## Task 12 — GitHub Actions, LICENSE, and README

> **Amended 2026-12-04 (outside Kiro):** published with `npm run deploy` to the `gh-pages` branch instead of a workflow file.

Add the deployment workflow and repository files.

**Work:**
- Create `.github/workflows/pages.yml`: triggers on push to `main`; steps: checkout, setup-node (v20, npm cache), `npm ci`, `npm run build`, upload pages artifact (`dist/`), deploy to GitHub Pages. Does not run `npm run build:data`. Sets permissions `pages: write`, `id-token: write`.
- Create `LICENSE` at repo root: MIT licence, current year.
- Create `README.md` with sections: what it is, who it is for, how to run (`npm install`, `npm run dev`, `npm run build`, `npm run build:data`), data sources (CPSC SaferProducts.gov and NHTSA api.nhtsa.gov), disclaimer (mirrors REQ-10 text), "How Kiro was used" (placeholder: "This project was built with Kiro. [Details to be added.]").

**Done when:**
- `LICENSE` exists at repo root and contains "MIT".
- `README.md` contains all required sections.
- `.github/workflows/pages.yml` does not reference `build:data`.
- Pushing to `main` on GitHub triggers the workflow (verified in GitHub Actions tab).
