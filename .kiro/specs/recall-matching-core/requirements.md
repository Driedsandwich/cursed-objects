# Requirements — Recall Matching Core

Scope: `src/core` (framework-free matching logic) and `src/data` (CPSC and NHTSA adapters).  
Not in scope: React UI, MCP server, snapshot build scripts.

---

## R1 — Shared Types

**US-R1.1** — As a consumer of the matching core, I need a stable set of shared types so that adapters, matchers, and tests all speak the same language without reimplementing definitions.

### Acceptance criteria

- **WHEN** `src/core` is imported, **THEN** the following TypeScript types are exported:
  - `UserItem` — a user-registered belonging with fields: `id: string`, `name: string`, `category: 'general' | 'vehicle' | 'car-seat'`, optional `make?: string`, `model?: string`, `year?: number`.
  - `RecallRecord` — a normalised recall entry with fields: `id: string`, `source: 'cpsc' | 'nhtsa'`, `title: string`, `description: string`, `severity: Severity`, `remedyInstructions: string`, `remedyOptions: RemedyOption[]`, `url: string`, `recallDate: string`, optional `productNames: string[]`, optional `modelNumbers: string[]`, optional `make?: string`, optional `vehicleModel?: string`, optional `modelYear?: string`.
  - `RecallMatch` — a tuple-like type with fields: `item: UserItem`, `recall: RecallRecord`, `confidence: Confidence`, `severity: Severity`.
  - `Confidence` — `'confirmed' | 'likely' | 'check'`.
  - `Severity` — `'death' | 'fire-burn' | 'injury' | 'other'`.
  - `RemedyOption` — `'Refund' | 'Repair' | 'Replace' | 'Dispose'`.
- **WHEN** a type changes in `src/core`, **THEN** TypeScript compilation fails at every call site that no longer satisfies the new shape (strict mode enforced).

---

## R2 — Name Normalisation

**US-R2.1** — As the matching engine, I need to normalise user-entered item names and recall product names into a consistent token set so that surface differences in capitalisation, punctuation, and stop words do not prevent valid matches.

### Acceptance criteria

- **WHEN** `normalise(text: string): string[]` is called, **THEN** it returns lowercase tokens with punctuation stripped, common English stop words removed (`a`, `an`, `the`, `and`, `or`, `of`, `for`, `with`, `by`, `in`, `on`, `to`, `from`, `is`, `are`, `was`, `were`), and remaining tokens sorted to a canonical order.
- **WHEN** `normalise` is called on a string that is already normalised, **THEN** calling it again produces the same output (idempotency).
- **WHEN** `normalise` receives an empty string, **THEN** it returns an empty array without throwing.
- **WHEN** `normalise` receives a string containing only stop words or punctuation, **THEN** it returns an empty array.
- **WHEN** two strings differ only in capitalisation or punctuation (e.g. `"Crib Mattress"` vs `"crib mattress!"`), **THEN** `normalise` returns identical token arrays for both.

**Property (fast-check):** For any string `s`, `normalise(normalise(s).join(' '))` deep-equals `normalise(s)`.

---

## R3 — Severity Classification

**US-R3.1** — As the matching core, I need to map free-text hazard or consequence descriptions to a `Severity` tier so that every `RecallRecord` and `RecallMatch` carries a consistent severity label.

### Acceptance criteria

- **WHEN** `classifySeverity(text: string): Severity` is called with text containing any of `death`, `fatal`, `fatality`, or `killed` (case-insensitive), **THEN** it returns `'death'`.
- **WHEN** called with text containing any of `fire`, `burn`, `ignit`, `smoke`, `overheat` (case-insensitive), and no death keywords, **THEN** it returns `'fire-burn'`.
- **WHEN** called with text containing any of `injur`, `lacerat`, `fracture`, `fall`, `chok`, `strangulat` (case-insensitive), and no higher-tier keywords, **THEN** it returns `'injury'`.
- **WHEN** called with any other text (including an empty string), **THEN** it returns `'other'`.
- **WHEN** called with text that matches multiple tiers, **THEN** the highest-severity tier takes precedence (`death` > `fire-burn` > `injury` > `other`).

**Property (fast-check):** `classifySeverity` returns one of the four valid `Severity` values for all string inputs.

**Property (fast-check):** The severity ordering is total — for any two calls `classifySeverity(a)` and `classifySeverity(b)`, the result is comparable under a fixed numeric rank (`death`=3, `fire-burn`=2, `injury`=1, `other`=0).

---

## R4 — CPSC Adapter and Normalisation

**US-R4.1** — As the data layer, I need a CPSC adapter that converts raw SaferProducts.gov API records into `RecallRecord` objects so that the matching core receives clean, typed data regardless of API quirks.

### Acceptance criteria

- **WHEN** `normaliseCpsc(raw: unknown): RecallRecord` is called with a valid CPSC response object, **THEN** it maps fields as follows:
  - `id` ← `String(RecallID)`
  - `source` ← `'cpsc'`
  - `title` ← `Title`
  - `description` ← `Description` with HTML tags stripped
  - `severity` ← `classifySeverity` applied to `Hazards[].Name` joined; falls back to `Injuries[].Name` joined if `Hazards` is empty
  - `remedyInstructions` ← `Remedies[].Name` joined with a newline (holds full remedy instructions text, not a short type label)
  - `remedyOptions` ← `RemedyOptions[].Option` values cast to `RemedyOption[]`; defaults to `[]` if the field is absent or empty
  - `url` ← `URL` if non-empty; otherwise `https://www.cpsc.gov/Recalls/${RecallNumber}`
  - `recallDate` ← `RecallDate` (ISO datetime string, e.g. `"2026-08-06T00:00:00"`)
  - `productNames` ← `Products[].Name` as a string array
  - `modelNumbers` ← `Products[].Model` values filtered to non-empty strings (may be empty array)
- **WHEN** `Hazards` is a non-empty array and `Hazards[0].Name` is a narrative paragraph, **THEN** the full paragraph text is passed to `classifySeverity` unchanged (do not truncate).
- **WHEN** `RemedyOptions` is absent from the raw object, **THEN** `remedyOptions` is `[]`.
- **WHEN** required fields (`RecallID`, `Title`, `URL`, `RecallNumber`) are missing or non-string, **THEN** the normaliser throws a typed `NormalisationError` with the field name and source.
- **WHEN** `Products` contains items whose `Model` field is an empty string, **THEN** those entries are excluded from `modelNumbers`.

---

## R5 — NHTSA Adapter and Normalisation

**US-R5.1** — As the data layer, I need an NHTSA adapter that converts raw `api.nhtsa.gov/recalls/recallsByVehicle` results into `RecallRecord` objects so that vehicle and car-seat recall checks use the same `RecallRecord` type as CPSC.

### Acceptance criteria

- **WHEN** `normaliseNhtsa(raw: unknown): RecallRecord` is called with a valid NHTSA result object, **THEN** it maps fields as follows:
  - `id` ← `NHTSACampaignNumber`
  - `source` ← `'nhtsa'`
  - `title` ← `Component` (the affected component string, e.g. `"AIR BAGS:FRONTAL:PASSENGER SIDE:INFLATOR MODULE"`)
  - `description` ← `Summary`
  - `severity` ← `classifySeverity` applied to `Consequence`
  - `remedyInstructions` ← `Remedy`
  - `remedyOptions` ← `[]` (NHTSA does not provide structured remedy option types)
  - `url` ← constructed as `https://www.nhtsa.gov/vehicle/${encodeURIComponent(Make)}/${encodeURIComponent(Model)}/${encodeURIComponent(ModelYear)}/recalls`
  - `recallDate` ← `ReportReceivedDate` converted from `DD/MM/YYYY` format to `YYYY-MM-DD` ISO date string
  - `make` ← `Make`
  - `vehicleModel` ← `Model`
  - `modelYear` ← `ModelYear`
- **WHEN** `NHTSAActionNumber` is absent from the raw object, **THEN** normalisation succeeds; `NHTSAActionNumber` is not mapped to `RecallRecord` and its absence is not an error.
- **WHEN** `ReportReceivedDate` is in `DD/MM/YYYY` format, **THEN** `recallDate` is `YYYY-MM-DD` (e.g. `"27/09/2018"` → `"2018-09-27"`).
- **WHEN** `NHTSACampaignNumber`, `Make`, `Model`, `ModelYear`, or `Component` are missing, **THEN** the normaliser throws a typed `NormalisationError`.
- **WHEN** the NHTSA response envelope `{ Count, Message, results }` is passed to `normaliseNhtsa`, **THEN** the adapter extracts `results` and returns `RecallRecord[]`; if `results` is empty, it returns `[]`.

---

## R6 — Matching Typed Items and CSV Rows Against CPSC Records

**US-R6.1** — As a user who typed a product name or uploaded an order-history CSV, I need the app to match my items against CPSC recall records so that I can see whether anything I own is under recall.

### Acceptance criteria

- **WHEN** `matchCpsc(items: UserItem[], recalls: RecallRecord[]): RecallMatch[]` is called, **THEN** it evaluates each `item` against each `recall` whose `source` is `'cpsc'` and returns matches with a `confidence` tier.
- **WHEN** a `UserItem.name` token set exactly matches a non-empty `RecallRecord.modelNumbers` entry, **THEN** the match is `'confirmed'`.
- **WHEN** a `UserItem.name` token set has at least two tokens in common with any `productNames` entry of the recall AND the token overlap ratio is ≥ 0.6 (intersection over union of token sets), **THEN** the match is `'likely'` (unless already `'confirmed'`).
- **WHEN** the head noun of `UserItem.name` (its last significant token as typed, e.g. `crib` in "infant crib") appears in a recall's `title` or any `productNames` entry AND overlap ratio is < 0.6, **THEN** the match is `'check'` (unless already `'confirmed'` or `'likely'`).
  - *Amended 2026-12-04:* the original rule (any shared significant token) matched 811 notices for the 8-item demo home on the real 1,534-record CPSC snapshot, because adjectives such as "infant" or "baby" alone qualified. The head-noun rule keeps the original single-token example (`crib` vs. "crib bumpers recalled") and drops the adjective-only matches.
  - *Amended 2026-12-25:* tokens are compared in the singular, because notices say "Dressers" where people type "dresser" (75 of 78 dresser notices were missed). A product the page knows by name counts wherever it stands in the item name, so a brand or model number at the end does not hide its notices.
- **WHEN** no token overlap exists between the item and a recall, **THEN** no match is emitted for that pair.
- **WHEN** `UserItem.category` is `'vehicle'` or `'car-seat'`, **THEN** `matchCpsc` skips that item (vehicle matching is handled by NHTSA).

**US-R6.2** — As a user who uploads a CSV order history, I need the CSV parser to extract item names from the standard columns so that my purchase history can be matched without manual entry.

### Acceptance criteria

- **WHEN** `parseCsv(csvText: string): UserItem[]` is called with a CSV containing the header row `order_date,item_name,quantity`, **THEN** it returns one `UserItem` per data row with `name` set to the `item_name` column value and `category: 'general'`.
- **WHEN** the CSV has extra columns beyond `order_date`, `item_name`, `quantity`, **THEN** those columns are ignored.
- **WHEN** `item_name` is empty for a row, **THEN** that row is skipped.
- **WHEN** the CSV is empty or contains only the header, **THEN** `parseCsv` returns `[]`.
- **WHEN** the CSV uses Windows line endings (`\r\n`), **THEN** parsing succeeds.

---

## R7 — Matching Vehicles and Child Car Seats Against NHTSA Records

**US-R7.1** — As a user who registered a vehicle by year, make, and model, I need the app to fetch and match NHTSA recall records for that vehicle so that I see open vehicle recalls.

### Acceptance criteria

- **WHEN** `matchNhtsa(item: UserItem, recalls: RecallRecord[]): RecallMatch[]` is called with a `UserItem` where `category` is `'vehicle'` and `make`, `vehicleModel` (derived from `item.model`), and `year` are all set, **THEN** it matches against `RecallRecord` entries where `source` is `'nhtsa'` AND `make` equals `item.make` (case-insensitive) AND `vehicleModel` equals `item.model` (case-insensitive) AND `modelYear` equals `String(item.year)`.
- **WHEN** all three of make, model, and year match exactly, **THEN** the match confidence is `'confirmed'`.
- **WHEN** make and model match but `modelYear` is absent from the recall (edge case), **THEN** the match confidence is `'likely'`.
- **WHEN** `item.category` is `'car-seat'`, **THEN** `matchNhtsa` applies the same exact-match logic and returns matches with `confidence: 'confirmed'` for a full make/model/year match.
  - *Amended 2026-12-25:* the car seat form collects no make, and the NHTSA endpoint covers vehicles only, so this never happens in the app. `assessCoverage` reports every car seat as not checked.
- **WHEN** `UserItem.category` is `'general'`, **THEN** `matchNhtsa` returns `[]`.

---

## R8 — Household Summary Sorted by Severity

**US-R8.1** — As a user viewing my household's recall status, I need a summary of all matches sorted by severity so that the most dangerous items appear first.

### Acceptance criteria

- **WHEN** `buildSummary(matches: RecallMatch[]): RecallMatch[]` is called, **THEN** it returns matches sorted in descending severity order: `death` first, then `fire-burn`, then `injury`, then `other`.
- **WHEN** two matches share the same severity, **THEN** their relative order is stable (matches earlier in the input appear earlier in the output for the same tier).
- **WHEN** `matches` is empty, **THEN** `buildSummary` returns `[]`.
- **WHEN** all matches have `severity: 'other'`, **THEN** their original order is preserved.

**Property (fast-check):** For any array of `RecallMatch[]`, `buildSummary` output is a permutation of the input (no items added or removed).

**Property (fast-check):** For any array of `RecallMatch[]`, the severity of each element in `buildSummary` output is ≥ the severity of every subsequent element (using the fixed numeric rank).

---

## R9 — Correctness Properties for the Matching Functions

These properties must be encoded as fast-check property tests in `tests/core/`.

**US-R9.1** — Matching correctness properties.

### Acceptance criteria

- **Property — idempotency of normalisation:** For any string `s`, `normalise(normalise(s).join(' '))` deep-equals `normalise(s)`.
- **Property — model-number match monotonicity:** For any `UserItem` whose `name` contains an exact model number that appears in a `RecallRecord.modelNumbers`, appending arbitrary words to `item.name` never causes the `'confirmed'` match to disappear. (Formalised: if `matchCpsc([item], [recall])` includes a `confirmed` match, then `matchCpsc([{...item, name: item.name + ' ' + extra}], [recall])` also includes a `confirmed` match for any non-empty `extra`.)
- **Property — determinism:** For any fixed pair of `(UserItem[], RecallRecord[])`, calling `matchCpsc` or `matchNhtsa` twice returns structurally identical results (same matches, same confidences, same order).
- **Property — severity totality:** `classifySeverity` returns one of exactly four values for all string inputs; no input produces `undefined` or throws.
- **Property — summary is a sorted permutation:** `buildSummary(matches)` contains exactly the same elements as `matches` and no element has a lower severity rank than the element before it.
- **Property — empty-input safety:** `matchCpsc([], recalls)`, `matchCpsc(items, [])`, `matchNhtsa(item, [])`, `buildSummary([])`, `parseCsv('')` all return empty arrays without throwing.
