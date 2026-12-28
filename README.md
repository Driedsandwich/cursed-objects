# Cursed Objects

A household recall checker for US families. See which of your belongings are "haunted" by a product recall.

> **Nothing found does not mean safe.** The page compares your items with a copy of the recall data saved on 2026-12-03, not with today's notices. It **cannot check child car seats**, and the saved copy covers only some household products and three vehicles ([what is covered](#what-it-can-and-cannot-check)). Check car seats and vehicles on the [NHTSA recalls page](https://www.nhtsa.gov/recalls) and other products on the [CPSC recalls page](https://www.cpsc.gov/Recalls).

**Live demo:** https://driedsandwich.github.io/cursed-objects/ — press **Load demo home**. No login, no account; your list stays in your browser. **Check live data** downloads the full CPSC list (about 6 MB compressed) and compares it on the page, so product names are not sent; for each vehicle it sends the make, model and year to the NHTSA API.

## What it is

Cursed Objects lets US households compare their belongings with a saved copy of US government recall notices from the CPSC (Consumer Product Safety Commission) and NHTSA (National Highway Traffic Safety Administration). Items with a matching notice appear as ghosts on a haunted house floor plan. The severity of the recall determines the ghost's visual intensity. Completing the official remedy steps exorcises that notice; the item's other notices stay, and so does the same notice if its title or severity changes later.

## What it can and cannot check

| Item | Saved copy (2026-12-03) | "Check live data" |
|---|---|---|
| Baby and toddler products, dressers, bunk beds, space heaters, pressure cookers, power banks, hair dryers | 1,534 CPSC notices picked by these words in the title, description or product name (a few unrelated ones came along) | compared with every notice in the CPSC list |
| Any other product | not covered; the page says **Not checked**, or **Only partly checked** when some notice happens to match | compared with every notice in the CPSC list |
| Vehicle | 2018 Ford F-150, 2019 Toyota Camry and 2020 Honda Civic only; any other vehicle is **Not checked** | NHTSA lookup by make, model and year. A complete but empty answer is shown as **Not confirmed**, because the same happens when NHTSA writes the model another way |
| Child car seat | **cannot be checked**. An item from the car seat form, or with a name such as "infant car seat", is marked **Not checked**. A seat under another name ("Graco SnugRide 35", "toddler booster") is not recognised as one and is compared with product notices, so every typed item says that a child car seat was not checked | same |

Every typed item, every car seat, and every vehicle without a matching notice is listed under **What this page did not check**, with the reason and a link to the official page. A product that did match is listed there too, as **Checked as a product only**, because the notice may be about something else. Food, medicine and cosmetics are not in this data. A car typed as a product with its year ("2018 Ford F-150") is marked **Not checked as a vehicle**. If the recall data does not load, the page says so; if a live lookup fails or is incomplete, it names the affected items and keeps every notice already shown, along with any readable notices from the reply. A vehicle reply is incomplete if it gives a count that does not match the number of notices returned.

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

If a fetch fails or the command detects incomplete or unreadable data, it reports the problem and exits with an error without changing either snapshot. It writes both new snapshots to temporary files before replacing the saved copies.

### Add belongings

**Upload order history** reads the `item_name` column. A quoted name with both a comma and a line break can also look like several rows joined by a stray quote. When the readings differ, the upload form shows both item counts and name lists. Choose **with quotes** to keep the name together or **line by line** to recover separate rows. Other uploads add items as soon as the file is read, including line-by-line recovery when a quote cannot be parsed. Code using the CSV helpers can call `previewCsv` for the named `quoted` and `recovered` results when the readings differ. `readCsv` and `parseCsv` keep their existing default.

**Add child car seat** requires the manufacture date. The page saves it with the seat in your browser and shows it beside the seat under **What this page did not check**. Older seats added through the form show **Not recorded**. The date is never sent to a recall service.

### Deploy

```bash
npm run deploy     # build and publish dist/ to the gh-pages branch (GitHub Pages)
```

## Data sources

- **CPSC** — Consumer Product Safety Commission via [SaferProducts.gov Recall REST API](https://www.saferproducts.gov/RestWebServices)
- **NHTSA** — National Highway Traffic Safety Administration via [api.nhtsa.gov/recalls](https://api.nhtsa.gov/recalls/recallsByVehicle)

Both APIs support CORS, so the browser can look up the current items via the "Check live data" button. The answers are added to the saved notices. When a notice is in both, the later text is shown and the old names still count for matching. Live notices that match your items are kept in your browser, including the older names that matched, until you press **Reset**. If there is no room for them, the page says so. **Reset** also clears your household list and ignores replies from checks you started before pressing it. The CPSC API ignores its `ProductSearch` parameter and returns its whole list (10,144 notices for every term tried on 2026-12-25), so the page asks for the list once.

## Disclaimer

Not a substitute for official recall notices. Matches are candidates; confirm on the official page. This tool is a convenience aid, not a legal notice. Always verify any match against the official CPSC or NHTSA recall page linked from each result.

## How matching works

A product name is compared with the CPSC notices the page holds, using the table below. A vehicle is compared with the NHTSA notices it holds; make, model and year must all be the same. A child car seat added with its form is not compared with anything.

| Confidence | Rule |
|---|---|
| confirmed | vehicle: the same make, model and year. Product: a model number in the notice appears in your item name; CPSC leaves that field empty, so this does not happen with today's data |
| likely | your item name and a product name in the notice overlap by 60% or more (regular plurals count as the same word) |
| check | what the item is ("crib" in "infant crib" and in "infant crib Graco 3250") appears in the notice title or a product name |

The house draws **one ghost per item**: the most severe notice, then the most confident. The other notices that also name that kind of product are counted ("+199 more notices"), because a generic name such as "infant crib" honestly matches many crib recalls. The detail panel lists them with links to the official notices, those with most of your words first. For the products this page knows by name (`SNAPSHOT_TERMS` in `src/core/coverage.ts`, such as crib, dresser and stroller), adding a brand or model number does not hide any of them. For anything else, put the plain product name last ("Cosori air fryer", not "air fryer Cosori").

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
- The page used to show "No active recall matches" for items it had never compared with anything: child car seats (always), vehicles and products outside the saved copy, every item added after **Reset**, and every item when the data or a live lookup failed. It now says what was not checked and why, states the date and range of the saved copy, and shows an NHTSA campaign for each vehicle it covers. The rules are in `src/core/coverage.ts`; the affected requirements in `.kiro/specs/` are amended.
- Warnings could also disappear, and no longer do. A failed or empty live lookup replaced the saved notices while the page said it had loaded; it now adds to them and names what failed. Exorcising one notice hid every other notice of the same item. Typing "dresser" missed most notices, which say "Dressers", and adding a brand or model number to a crib, a dresser or another product the saved copy covers hid them all. Live notices the browser had no room for were dropped without a word. Quoted CSV fields with a comma were cut in half.
- Bundled the Cinzel font licence (`public/licenses/cinzel-OFL-1.1.txt`) with the site and linked it in the footer.
