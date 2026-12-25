# Design — Recall Matching Core

Scope: `src/core` and `src/data`. No React, no DOM, no Node-only APIs in `src/core`.

---

## 1. Module Map

```
src/
├── core/
│   ├── types.ts            # All shared types (R1)
│   ├── normalise.ts        # normalise() token function (R2)
│   ├── severity.ts         # classifySeverity() (R3)
│   ├── match-cpsc.ts       # matchCpsc() (R6)
│   ├── match-nhtsa.ts      # matchNhtsa() (R7)
│   └── summary.ts          # buildSummary() (R8)
└── data/
    ├── normalise-cpsc.ts   # normaliseCpsc() adapter (R4)
    ├── normalise-nhtsa.ts  # normaliseNhtsa() adapter (R5)
    ├── parse-csv.ts        # parseCsv() (R6.2)
    └── errors.ts           # NormalisationError (R4, R5)
```

---

## 2. Shared Types (`src/core/types.ts`)

```ts
export type Confidence    = 'confirmed' | 'likely' | 'check';
export type Severity      = 'death' | 'fire-burn' | 'injury' | 'other';
export type RemedyOption  = 'Refund' | 'Repair' | 'Replace' | 'Dispose';

export interface UserItem {
  id:        string;
  name:      string;
  category:  'general' | 'vehicle' | 'car-seat';
  make?:     string;
  model?:    string;
  year?:     number;
}

export interface RecallRecord {
  id:                 string;
  source:             'cpsc' | 'nhtsa';
  title:              string;
  description:        string;
  severity:           Severity;
  remedyInstructions: string;
  remedyOptions:      RemedyOption[];
  url:                string;
  recallDate:         string;        // ISO date string: YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss
  productNames?:      string[];      // CPSC only
  modelNumbers?:      string[];      // CPSC only; often empty in practice
  make?:              string;        // NHTSA only
  vehicleModel?:      string;        // NHTSA only
  modelYear?:         string;        // NHTSA only (four-digit string)
}

export interface RecallMatch {
  item:       UserItem;
  recall:     RecallRecord;
  confidence: Confidence;
  severity:   Severity;
}
```

`severity` on `RecallMatch` mirrors `recall.severity` for convenience in sorting; they are always equal.

---

## 3. Normalisation (`src/core/normalise.ts`)

**Algorithm:**

1. Lowercase the input.
2. Replace all non-alphanumeric characters (except spaces) with a space.
3. Split on whitespace.
4. Remove tokens that appear in the stop-word set.
5. Sort tokens lexicographically.
6. Return the deduped, sorted array.

**Stop words** (exact set, all lowercase):

```
a, an, the, and, or, of, for, with, by, in, on, to, from, is, are, was, were
```

**Idempotency** is guaranteed because step 1–4 produce tokens that contain only lowercase alphanumeric characters not in the stop-word list; re-joining with a space and re-applying the algorithm yields the same set.

---

## 4. Severity Classifier (`src/core/severity.ts`)

```ts
export function classifySeverity(text: string): Severity
```

The classifier scans for keyword patterns in priority order. The first tier whose pattern matches wins.

| Priority | Tier         | Patterns (case-insensitive substring match) |
|----------|--------------|---------------------------------------------|
| 1        | `'death'`    | `death`, `fatal`, `fatality`, `killed`      |
| 2        | `'fire-burn'`| `fire`, `burn`, `ignit`, `smoke`, `overheat`|
| 3        | `'injury'`   | `injur`, `lacerat`, `fracture`, `fall`, `chok`, `strangulat` |
| 4        | `'other'`    | (default)                                   |

CPSC `Hazards[].Name` values are full narrative paragraphs; the classifier must accept arbitrary-length strings. NHTSA `Consequence` values are shorter but equally free-form.

---

## 5. CPSC Adapter (`src/data/normalise-cpsc.ts`)

### Raw shape (from fixture)

The raw API returns a JSON array. Each element has:

| Raw field        | Type                        | Notes                                              |
|------------------|-----------------------------|---------------------------------------------------|
| `RecallID`       | `number`                    | Cast to string for `id`.                          |
| `RecallNumber`   | `string`                    | Used in fallback URL.                             |
| `RecallDate`     | `string`                    | ISO datetime e.g. `"2026-08-06T00:00:00"`.        |
| `Title`          | `string`                    |                                                   |
| `Description`    | `string`                    | May contain HTML tags; strip before storing.      |
| `URL`            | `string`                    | Always present in observed data.                  |
| `Hazards`        | `{Name:string, HazardType:string, HazardTypeID:string}[]` | `HazardType` / `HazardTypeID` typically empty. |
| `Injuries`       | `{Name:string}[]`           | Fallback for severity when `Hazards` is empty.    |
| `Products`       | `{Name:string, Model:string, ...}[]` | `Model` is typically an empty string.    |
| `Remedies`       | `{Name:string}[]`           | Each `Name` is full remedy instructions text.     |
| `RemedyOptions`  | `{Option:string}[]`         | Option values: `Refund`, `Repair`, `Replace`, `Dispose`. |

> **Important corrections vs. earlier assumptions:**
> - `Remedies[].Name` is a full instructions paragraph, not a short type label like "Refund".
> - `RemedyOptions` is an array of `{Option: string}` objects, not a string.
> - `Products[].Model` is an empty string in practice across this dataset; model-number matching should not be assumed to be populated.
> - `RecallDate` is an ISO datetime string, not a plain date.

### Normalisation steps

1. Validate required string fields; throw `NormalisationError` if missing.
2. Strip HTML from `Description` with a simple tag-stripping regex (`/<[^>]*>/g`).
3. Build `hazardText` by joining `Hazards[].Name`; if empty, join `Injuries[].Name`.
4. Call `classifySeverity(hazardText)`.
5. Filter `Products[].Model` to non-empty strings for `modelNumbers`.
6. Set `url` to `URL` or `https://www.cpsc.gov/Recalls/${RecallNumber}`.
7. Map `RemedyOptions[].Option` to `RemedyOption[]`.

---

## 6. NHTSA Adapter (`src/data/normalise-nhtsa.ts`)

### Raw shape (from fixture)

The API returns `{ Count: number, Message: string, results: NhtsaResult[] }`.

Each `NhtsaResult` has:

| Raw field              | Type      | Notes                                             |
|------------------------|-----------|--------------------------------------------------|
| `NHTSACampaignNumber`  | `string`  | Canonical recall ID.                             |
| `NHTSAActionNumber`    | `string?` | Optional; absent from some records. Not mapped.  |
| `ReportReceivedDate`   | `string`  | Format: `DD/MM/YYYY` (e.g. `"27/09/2018"`).      |
| `Component`            | `string`  | Affected component; becomes `title`.             |
| `Summary`              | `string`  | Recall summary; becomes `description`.           |
| `Consequence`          | `string`  | Consequence text; feeds severity classifier.     |
| `Remedy`               | `string`  | Remedy instructions.                             |
| `Notes`                | `string`  | Present in all observed records; not mapped to `RecallRecord`. |
| `Make`                 | `string`  | Uppercase, e.g. `"HONDA"`.                       |
| `Model`                | `string`  | Uppercase, e.g. `"ACCORD"`.                      |
| `ModelYear`            | `string`  | Four-digit string, e.g. `"2012"`.                |
| `parkIt`               | `boolean` | Operational flag; not mapped.                    |
| `parkOutSide`          | `boolean` | Operational flag; not mapped.                    |
| `overTheAirUpdate`     | `boolean` | Operational flag; not mapped.                    |
| `Manufacturer`         | `string`  | Present; not mapped to `RecallRecord`.           |

> **Important corrections vs. earlier assumptions:**
> - `ReportReceivedDate` is `DD/MM/YYYY`, not an ISO date.
> - `NHTSAActionNumber` is optional and absent from roughly half of records.
> - `parkIt`, `parkOutSide`, `overTheAirUpdate` are present booleans; they are not mapped.
> - `Notes` is always present but not mapped.

### Normalisation steps

1. Accept either an `NhtsaResult` object or the envelope `{Count, Message, results}`.
2. If the envelope form is detected, iterate `results` and normalise each.
3. Validate required fields; throw `NormalisationError` if missing.
4. Convert `ReportReceivedDate` from `DD/MM/YYYY` to `YYYY-MM-DD`.
5. Construct the recall URL with `encodeURIComponent` on each of `Make`, `Model`, `ModelYear`.
6. Call `classifySeverity(Consequence)`.

---

## 7. CSV Parser (`src/data/parse-csv.ts`)

Parses a plain-text CSV with the mandatory header `order_date,item_name,quantity`.

**Algorithm:**

1. Split on `\n` (after normalising `\r\n` to `\n`).
2. Parse the header row; find the index of `item_name`.
3. For each subsequent row, extract the `item_name` column value.
4. Skip rows where `item_name` is empty after trimming.
5. Return `UserItem[]` with `category: 'general'`, a generated `id`, and `name` set to the trimmed `item_name`.

Extra columns are ignored. The parser is forgiving of quoted fields (strip surrounding double quotes if present).

> **Amended 2026-12-25 (outside Kiro):** a quoted field may hold commas, doubled quotes and line breaks. A file with a stray quote is read line by line, as above, so that no row is swallowed.

---

## 8. CPSC Matcher (`src/core/match-cpsc.ts`)

```ts
export function matchCpsc(items: UserItem[], recalls: RecallRecord[]): RecallMatch[]
```

For each `item` where `category === 'general'`, evaluate against each `recall` where `source === 'cpsc'`:

### Confidence decision tree

```
1. modelNumbers non-empty AND item tokens contain exact model token → 'confirmed'
2. token overlap ratio (IoU) ≥ 0.6 with any productName → 'likely'
3. at least one significant shared token with title or any productName → 'check'
4. no match → omit
```

**Token overlap (IoU):** `|A ∩ B| / |A ∪ B|` where `A = normalise(item.name)` and `B = normalise(productName)`.

**Exact model match:** check whether any token in `normalise(item.name)` exactly equals any token in `normalise(modelNumber)` for every entry in `modelNumbers`.

**Significant token:** a token that survives stop-word removal and has length ≥ 3.

---

## 9. NHTSA Matcher (`src/core/match-nhtsa.ts`)

```ts
export function matchNhtsa(item: UserItem, recalls: RecallRecord[]): RecallMatch[]
```

Only processes items where `category` is `'vehicle'` or `'car-seat'`; returns `[]` for `'general'`.

Match logic against each `recall` where `source === 'nhtsa'`:

- Full match (make + model + year all match, case-insensitive): `'confirmed'`
- Make + model match but `recall.modelYear` is absent: `'likely'`
- No match for the pair: omit

String comparisons for make, model, year are case-insensitive after trimming.

---

## 10. Summary Builder (`src/core/summary.ts`)

```ts
export function buildSummary(matches: RecallMatch[]): RecallMatch[]
```

Sort by descending severity using a stable sort. Use the numeric rank:

| Severity    | Rank |
|-------------|------|
| `'death'`   | 3    |
| `'fire-burn'`| 2   |
| `'injury'`  | 1    |
| `'other'`   | 0    |

JavaScript's `Array.prototype.sort` is guaranteed stable as of ES2019 (Node ≥ 11, all modern browsers). Use it directly.

---

## 11. Error Handling (`src/data/errors.ts`)

```ts
export class NormalisationError extends Error {
  constructor(
    public readonly source: 'cpsc' | 'nhtsa',
    public readonly field:  string,
    message: string
  ) { super(message); this.name = 'NormalisationError'; }
}
```

Thrown by both adapters when a required field is absent or of the wrong type.

---

## 12. Dependency Graph



```
src/core/types.ts
    ↑
src/core/normalise.ts    src/core/severity.ts
    ↑                           ↑
src/core/match-cpsc.ts    src/core/match-nhtsa.ts
    ↑                           ↑
src/core/summary.ts

src/data/errors.ts
    ↑
src/data/normalise-cpsc.ts  ←  src/core/severity.ts
src/data/normalise-nhtsa.ts  ←  src/core/severity.ts
src/data/parse-csv.ts        ←  src/core/types.ts
```

No cycles. `src/core` modules never import from `src/data`.

---

## 13. Test Layout

```
tests/
├── core/
│   ├── normalise.test.ts         # Unit + fast-check property tests
│   ├── severity.test.ts          # Unit + fast-check property tests
│   ├── match-cpsc.test.ts        # Unit + fast-check property tests
│   ├── match-nhtsa.test.ts       # Unit tests
│   └── summary.test.ts           # Unit + fast-check property tests
└── data/
    ├── normalise-cpsc.test.ts    # Contract tests against fixture
    ├── normalise-nhtsa.test.ts   # Contract tests against fixture
    └── parse-csv.test.ts         # Unit tests
```

Fixtures used by contract tests are the committed real-API responses:
- `tests/fixtures/cpsc_recall_productname_crib.json`
- `tests/fixtures/nhtsa_recallsByVehicle_sample.json`

---

## Property test findings

No counterexamples were found by any of the fast-check property tests. All properties passed 100–200 runs without issue. Specific notes:

- **Idempotency (normalise):** Confirmed stable across all string shapes including Unicode, empty strings, and strings consisting entirely of stop words or punctuation.
- **Model-number match monotonicity:** The property only fires when a base match is `confirmed`. All generated model numbers (lowercase alphanumeric, 3–10 chars) produced consistent behaviour: appending arbitrary extra tokens to the item name never caused a confirmed match to disappear. This holds because `normalise` deduplicates and the model token stays in the item's token set regardless of additions.
- **Determinism (matchCpsc, matchNhtsa):** No ordering or randomness in either implementation, so this was always satisfied.
- **Severity totality:** `classifySeverity` returns `'other'` as the default branch, so no input can produce `undefined` or throw.
- **Summary sorted permutation:** The spread-then-sort approach (`[...matches].sort(...)`) preserves all input references and produces a non-increasing severity sequence. No ties were mishandled.
- **Empty-input safety:** All entry points short-circuit or return `[]` for empty arrays and empty strings without branching errors.
