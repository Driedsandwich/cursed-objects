# Cursed Objects

A household recall checker for US families. See which of your belongings are "haunted" by an open product recall.

**Live demo:** https://driedsandwich.github.io/cursed-objects/ — press **Load demo home**. No login, no account; everything stays in your browser.

## What it is

Cursed Objects lets US households check their belongings against live US government recall data from the CPSC (Consumer Product Safety Commission) and NHTSA (National Highway Traffic Safety Administration). Items with open recalls appear as ghosts on a haunted house floor plan. The severity of the recall determines the ghost's visual intensity. Completing the official remedy steps exorcises the ghost.

## Who it's for

US households with small children or elderly parents — people most at risk from recalled products who have the least time to track official notices.

## How to run

**Prerequisites:** Node.js 20+, npm.

```bash
npm install
npm run dev        # start the Vite dev server at http://localhost:5173
npm run build      # production build to dist/
npm run preview    # preview the production build locally
npm run build:data # fetch fresh CPSC and NHTSA snapshots to public/data/
npm test           # run the full test suite
```

The `public/data/` snapshots are committed to the repository (CPSC: 1,534 nursery and household records, NHTSA: 30 vehicle records, fetched 2026-12-03). `npm run build:data` regenerates them from the live APIs and requires a network connection. The production build uses only the committed snapshots.

### Deploy

```bash
npm run deploy     # build and publish dist/ to the gh-pages branch (GitHub Pages)
```

## Data sources

- **CPSC** — Consumer Product Safety Commission via [SaferProducts.gov Recall REST API](https://www.saferproducts.gov/RestWebServices)
- **NHTSA** — National Highway Traffic Safety Administration via [api.nhtsa.gov/recalls](https://api.nhtsa.gov/recalls/recallsByVehicle)

Both APIs support CORS, so the browser can optionally re-fetch live data via the "Check live data" button.

## Disclaimer

Not a substitute for official recall notices. Matches are candidates; confirm on the official page. This tool is a convenience aid, not a legal notice. Always verify any match against the official CPSC or NHTSA recall page linked from each result.

## How matching works

Each item you add is compared with every recall notice in the snapshot:

| Confidence | Rule |
|---|---|
| confirmed | a model number in the notice appears in your item name |
| likely | your item name and a product name in the notice overlap by 60% or more |
| check | the head noun of your item name ("crib" in "infant crib") appears in the notice title or a product name |

The house draws **one ghost per item**: the most severe notice, then the most confident. The other notices that also name that kind of product are counted ("+98 more notices"), because a generic name such as "infant crib" honestly matches many crib recalls. Adding the brand or model number narrows them down.

## How Kiro was used

Everything below is in this repository: see `.kiro/`.

| Kiro feature | What it produced |
|---|---|
| Steering (`.kiro/steering/`) | `product.md`, `tech.md`, `structure.md` (always included) and `data-sources.md` (included only when files under `src/data/` are in context). They fix the principles every later task followed: no login, data stays in the browser, every match links to the official notice, confidence tiers, "not a substitute for official recall notices". |
| Spec: `recall-matching-core` | EARS requirements, design and 12 tasks for the matching core (`src/core`) and the API adapters (`src/data`). Kiro wrote them from recorded real API responses, and the design records 8 corrections to earlier assumptions (for example: CPSC `Products[].Model` is usually an empty string; NHTSA `ReportReceivedDate` is DD/MM/YYYY). |
| Spec-driven implementation | Kiro CLI executed the 12 core tasks, including **fast-check property tests** derived from the acceptance criteria (normalisation is idempotent, severity ordering is total, the summary is a severity-sorted permutation). |
| Spec: `haunted-house-ui` | Requirements, design (palette, type scale, motion rules) and 12 tasks for the haunted-house interface, written in about 4 minutes. |
| UI implementation | Kiro CLI implemented the interface (`src/ui`, `tests/ui`, `scripts/build-data.ts`). The run stopped before it finished because the machine running it ran out of memory, so the task checkboxes in `tasks.md` are not ticked. |

Kiro CLI was used throughout; the Kiro IDE was not used.

### Changes made outside Kiro after the UI run

Stated plainly so the history is accurate:

- The demo home crashed on a real CPSC remedy option, `New Instructions` (11 records), that the type did not model. Added it to `RemedyOption`, made the normaliser keep only known options, and made remedy-step derivation tolerate unknown values.
- The `check` tier matched 811 notices for the 8-item demo home, because adjectives such as "infant" alone qualified. The rule now requires the item's head noun; the requirement in `.kiro/specs/recall-matching-core/requirements.md` is amended with the reason.
- The house now draws one ghost per item instead of one per notice.
- Added `tests/data/snapshot-integrity.test.ts`, which runs every committed record through the same code paths the UI uses, and Testing Library cleanup between UI tests.
- Deployment uses the `gh-pages` branch instead of the GitHub Actions workflow planned in the UI spec.
- Bundled the Cinzel font licence (`public/licenses/cinzel-OFL-1.1.txt`) with the site and linked it in the footer.
