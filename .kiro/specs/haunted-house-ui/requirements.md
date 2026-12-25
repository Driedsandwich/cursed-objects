# Requirements — Haunted House UI

Feature spec for the full-stack React application described in the Kiroween Costume Contest brief.
Builds on the existing `src/core` matching logic and `src/data` normalisers; neither is duplicated here.

---

## REQ-1 Project scaffold

**WHEN** a developer runs `npm run dev`
**THEN** the system SHALL start a Vite dev server that serves the React application from `src/ui/`.

**WHEN** a developer runs `npm run build`
**THEN** the system SHALL emit a production bundle to `dist/` with Vite base `'./'`
AND SHALL emit a third-party licence notices file into `dist/third-party-licenses.txt`.

**WHEN** a developer runs `npm run typecheck`
**THEN** the system SHALL run `tsc --noEmit` across all TypeScript source files with no errors.

**WHEN** a developer runs `npm test`
**THEN** the system SHALL execute the full Vitest suite (including `tests/ui/`) and report results.

**WHEN** `index.html` is opened from a GitHub Pages project-site path (e.g. `/cursed-objects/`)
**THEN** all asset references SHALL resolve correctly because Vite base is set to `'./'`.

---

## REQ-2 Snapshot data pipeline

**WHEN** a developer runs `npm run build:data` (executed with `tsx`)
**THEN** the script `scripts/build-data.ts` SHALL query the SaferProducts.gov Recall REST API for each of the following generic product terms:
`sleeper`, `crib`, `bassinet`, `dresser`, `high chair`, `stroller`, `baby walker`, `space heater`, `pressure cooker`, `power bank`, `hair dryer`, `bunk bed`
AND SHALL query `api.nhtsa.gov/recalls/recallsByVehicle` for 2–3 demo vehicles specified in the script.

**WHEN** the script completes successfully
**THEN** it SHALL write `public/data/cpsc.json` and `public/data/nhtsa.json`,
each containing an array of `RecallRecord` objects normalised via `src/data` normalisers
AND each file SHALL include a top-level `fetchedAt` timestamp (ISO string).

**WHEN** both files are written
**THEN** their combined size on disk SHALL be less than 3 MB.

**WHEN** `npm run build:data` encounters a network error for one source
**THEN** it SHALL exit with a non-zero code and SHALL NOT overwrite the existing snapshot for that source.

---

## REQ-3 Demo home

**WHEN** a user clicks "Load demo home"
**THEN** the system SHALL load a fixed set of 6–8 generic household items into the app state,
each assigned to a room from: Nursery, Bedroom, Living Room, Kitchen, Garage.
The set SHALL include at least one vehicle (year/make/model) and one child car seat item.

**WHEN** the demo home is loaded with the committed snapshot
**THEN** the system SHALL produce at least 3 active `RecallMatch` entries
AND those matches SHALL span at least 2 distinct `Severity` values.
(This requirement is verified by a test in `tests/ui/demo-home.test.ts` that imports the committed snapshot.)

**WHEN** the demo is loaded
**THEN** item names SHALL contain no brand names, trademarks, or logos.

---

## REQ-4 Item entry

**WHEN** a user submits the "Add item" form with a non-empty item name and a room selection
**THEN** the system SHALL add a `UserItem` with `category: 'general'` to the item list
AND SHALL run recall matching immediately against the loaded snapshot.

**WHEN** a user uploads an order-history CSV with a valid `item_name` column
**THEN** the system SHALL parse it via `parseCsv` from `src/data`
AND SHALL add the resulting items to the item list, each associated with a room selected at upload time.

**WHEN** a user submits the vehicle entry form with year, make, and model
**THEN** the system SHALL add a `UserItem` with `category: 'vehicle'`
AND SHALL run NHTSA matching via `matchNhtsa` from `src/core`.

**WHEN** a user submits the car-seat entry form with model and manufacture date
**THEN** the system SHALL add a `UserItem` with `category: 'car-seat'`
AND SHALL run CPSC matching against car-seat records in the snapshot.

*Amended 2026-12-25:* the last clause was never met, and a CPSC match could not answer the question anyway: car seat recalls are published by NHTSA, whose public API used here looks up vehicles only. The system SHALL instead label every car seat "Not checked" and link to the official NHTSA page.

**WHEN** an item has no matching notice
**THEN** the system SHALL list it as "Not checked", "Not confirmed" or "Nothing found" with the reason and an official link
(added 2026-12-25).

**WHEN** any form is submitted with missing required fields
**THEN** the system SHALL display a validation error and SHALL NOT add the item.

---

## REQ-5 House cutaway SVG

**WHEN** the app renders
**THEN** the system SHALL display an inline SVG cross-section of a two-storey house containing 5–6 labelled rooms.

**WHEN** a `RecallMatch` exists for an item assigned to a room
**THEN** the system SHALL render a ghost SVG element inside that room
AND the ghost's visual intensity (opacity, glow strength, or size) SHALL reflect severity:
`death` strongest → `fire-burn` → `injury` → `other` faintest.

**WHEN** a ghost is rendered
**THEN** it SHALL carry a visible text label indicating its severity tier (e.g. "Death", "Fire/Burn", "Injury", "Other")
so that severity is communicated by text and not by colour alone.

**WHEN** a ghost is rendered
**THEN** it SHALL be a keyboard-focusable element with an accessible name that includes the item name and severity.

**WHEN** a user activates (click or Enter/Space) a ghost
**THEN** the system SHALL open the detail panel for that match.

---

## REQ-6 Detail panel

**WHEN** the detail panel opens for a match
**THEN** the heading SHALL be the user's own item name (not the official recall title).

**WHEN** the detail panel renders
**THEN** it SHALL display:
- a severity badge (`death` / `fire-burn` / `injury` / `other`)
- a confidence badge (`confirmed` / `likely` / `check`) with a one-line plain-English explanation:
  - `confirmed` → "Strong identifier match — high confidence"
  - `likely` → "Good description match — verify on the official page"
  - `check` → "Weak signal — worth a look, low confidence"
- the recall's hazard text
- a hyperlink to the official recall URL that opens in a new tab with `rel="noopener noreferrer"`
- the official notice title inside a `<details>`/`<summary>` disclosure element (collapsed by default)
- a remedy checklist (see REQ-6a)
- the "Exorcise" button (see REQ-6b)

### REQ-6a Remedy checklist

**WHEN** the recall's `remedyOptions` array contains one or more of `Refund`, `Repair`, `Replace`, `Dispose`
**THEN** the system SHALL render a checklist of steps derived from those options,
where the first step for every option SHALL be "Stop using it"
AND each option SHALL map to exactly 3 concrete steps with no duplicates within a checklist.

**WHEN** `remedyOptions` is empty
**THEN** the system SHALL fall back to a single generic step list (minimum 1 step).

### REQ-6b Exorcise button

**WHEN** not all checklist steps are ticked
**THEN** the "Exorcise" button SHALL be disabled
AND the button or an adjacent element SHALL display visible text explaining why (e.g. "Complete all steps to exorcise").

**WHEN** all checklist steps are ticked
**THEN** the "Exorcise" button SHALL become enabled.

**WHEN** a user activates the enabled "Exorcise" button
**THEN** the match SHALL transition to `exorcised` state; other matches of the same item SHALL stay active (clarified 2026-12-25)
AND the ghost SHALL fade out visually (CSS transition or animation).

**WHEN** `prefers-reduced-motion: reduce` is set
**THEN** the fade-out SHALL be omitted; the ghost SHALL disappear immediately.

**WHEN** an item is exorcised
**THEN** it SHALL appear in an "Exorcised" list below the house, separate from active matches.

---

## REQ-7 Active matches list and summary

**WHEN** active matches exist
**THEN** the system SHALL render a list of all active (non-exorcised) matches below the house
AND the list SHALL be ordered by severity descending (`death` first) then by confidence descending (`confirmed` first)
using the `SEVERITY_RANK` exported from `src/core/summary`.

**WHEN** active matches exist
**THEN** the system SHALL display a summary sentence in the form:
"N remedy steps left across M active recalls"
where N is the total unchecked steps across all active matches and M is the count of distinct active recalls.

*Amended 2026-12-25:* the list shows one notice per item (the most severe) and counts the others. The sentence therefore reads "N remedy steps left across the M notices shown, and K more open", so the notices that are not shown are not left out of the count.

---

## REQ-8 Persistence

**WHEN** a user adds items or exorcises a ghost
**THEN** the system SHALL persist the full app state to `localStorage` under a single key.

**WHEN** the app loads
**THEN** the system SHALL restore state from `localStorage` if present.

**WHEN** a user clicks "Reset"
**THEN** the system SHALL clear `localStorage` and reset the app to its empty initial state.
(*Amended 2026-12-25:* the committed snapshot stays loaded; clearing it left every later item uncompared.)

---

## REQ-9 Live data refresh

**WHEN** a user clicks "Check live data"
**THEN** the system SHALL re-fetch CPSC and NHTSA for the user's current items using their respective CORS-enabled APIs.

**WHEN** the live fetch succeeds
**THEN** the system SHALL merge results with snapshot results and update the displayed matches.
(*Amended 2026-12-25:* "or replace" is removed. Replacing dropped every notice the answer did not contain.)

**WHEN** the live fetch fails (network error or non-2xx response) for one or both sources
**THEN** the system SHALL retain the snapshot-derived results for the failing source
AND SHALL display a calm, visible message that names the items not looked up (e.g. "Live update failed. Notices already shown are kept."; amended 2026-12-25).
The message SHALL NOT use alarming language.

---

## REQ-10 Disclaimer

**WHEN** the app is rendered
**THEN** the system SHALL display the following disclaimer text at all times, never hidden:
"Not a substitute for official recall notices. Matches are candidates; confirm on the official page."

---

## REQ-11 Visual design

**WHEN** the app renders in any browser with WCAG-supported colour support
**THEN** all body text SHALL meet WCAG AA contrast ratio (≥ 4.5:1 against its background).

**WHEN** the app renders
**THEN** the background SHALL be a deep dark colour suitable for a Halloween night mood
AND SHALL NOT use cream, ivory, or beige backgrounds.

**WHEN** the app bundles fonts
**THEN** at most one display font (OFL-licensed) SHALL be self-hosted in `public/fonts/`
AND its licence file SHALL be co-located in `public/fonts/`
AND the footer SHALL link to `dist/third-party-licenses.txt`.

---

## REQ-12 Tests

**WHEN** `npm test` runs
**THEN** the following test assertions SHALL pass:

1. **Demo load ghost count** (`tests/ui/demo-home.test.ts`): loading the demo home against the committed snapshot produces ≥ 3 `RecallMatch` entries spanning ≥ 2 distinct severity values.

2. **Exorcise disabled until complete** (`tests/ui/exorcise-flow.test.tsx`): the Exorcise button is disabled when at least one checklist step is unticked; it becomes enabled only when all steps are ticked.

3. **List sort order** (`tests/ui/match-list.test.ts`): given a mixed set of `RecallMatch` inputs, the rendered list order matches sort by `SEVERITY_RANK` descending then confidence descending.

4. **Remedy checklist property test** (`tests/ui/remedy-checklist.test.ts`, using fast-check):
   - For any non-empty subset of `RemedyOption` values, `deriveRemedySteps` returns a non-empty array.
   - The first step of every derived list is `"Stop using it"`.
   - No step appears more than once within a single derived list.

---

## REQ-13 GitHub Actions deployment

**WHEN** a commit is pushed to the `main` branch
**THEN** the workflow `.github/workflows/pages.yml` SHALL:
1. Check out the repository.
2. Install dependencies.
3. Run `npm run build`.
4. Deploy the contents of `dist/` to GitHub Pages.

**WHEN** the build step runs in CI
**THEN** it SHALL NOT call `npm run build:data` (snapshots are pre-committed).

---

## REQ-14 Repository files

**WHEN** the repository is cloned
**THEN** the following files SHALL be present:
- `LICENSE` — MIT licence at the repository root.
- `README.md` — containing sections: what it is, who it is for, how to run, data sources, disclaimer, and "How Kiro was used" (placeholder text acceptable).
