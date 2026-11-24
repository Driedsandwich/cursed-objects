# Tasks — Recall Matching Core

Requirements references: R1–R9 from `requirements.md`.  
All files follow naming conventions in `structure.md` (kebab-case files, PascalCase types, camelCase functions).  
TypeScript strict mode is enforced throughout.

---

## T1 — Shared Types

**Requirement:** R1  
**File:** `src/core/types.ts`

- [x] Define and export `Confidence`, `Severity`, `RemedyOption` union types.
- [x] Define and export `UserItem`, `RecallRecord`, `RecallMatch` interfaces as specified in design §2.
- [x] Verify the file has zero imports from outside `src/core`.

---

## T2 — Name Normalisation

**Requirement:** R2  
**Files:** `src/core/normalise.ts`, `tests/core/normalise.test.ts`

- [x] Implement `normalise(text: string): string[]` per design §3.
- [x] Export the stop-word set as a named constant for use in matcher significant-token checks.
- [x] Write unit tests covering: mixed case, punctuation, stop-word removal, empty string, all-stop-words input, duplicate tokens.
- [x] Write fast-check property test: idempotency (`normalise(normalise(s).join(' '))` deep-equals `normalise(s)` for all strings).

---

## T3 — Severity Classifier

**Requirement:** R3  
**Files:** `src/core/severity.ts`, `tests/core/severity.test.ts`

- [x] Implement `classifySeverity(text: string): Severity` per design §4.
- [x] Handle the CPSC case where input is a full narrative paragraph (no truncation).
- [x] Write unit tests for each tier, priority ordering (death beats fire-burn), and empty string.
- [x] Write fast-check property test: result is always one of the four `Severity` values.
- [x] Write fast-check property test: total ordering (severity rank of result is a valid member of `{0,1,2,3}`).

---

## T4 — `NormalisationError`

**Requirement:** R4, R5  
**File:** `src/data/errors.ts`

- [x] Implement `NormalisationError` class as specified in design §11, with `source` and `field` properties.

---

## T5 — CPSC Adapter

**Requirement:** R4  
**Files:** `src/data/normalise-cpsc.ts`, `tests/data/normalise-cpsc.test.ts`

- [x] Implement `normaliseCpsc(raw: unknown): RecallRecord` per design §5 and R4 acceptance criteria.
- [x] HTML-stripping: use `/<[^>]*>/g` regex; no DOM dependency.
- [x] `remedyOptions`: map `RemedyOptions[].Option`; default to `[]` when field is absent.
- [x] `remedyInstructions`: join `Remedies[].Name` with `\n`; this is free-text instructions, not a type label.
- [x] `modelNumbers`: filter out empty-string `Products[].Model` values.
- [x] Throw `NormalisationError` for missing required fields (`RecallID`, `Title`, `URL`, `RecallNumber`).
- [x] Write contract test: load `tests/fixtures/cpsc_recall_productname_crib.json`, call `normaliseCpsc` on every record, assert all `RecallRecord` required fields are non-undefined and `severity` is a valid `Severity` value.
- [x] Write unit test: `Hazards` empty → falls back to `Injuries[].Name` for severity.
- [x] Write unit test: `URL` absent → fallback URL is constructed from `RecallNumber`.
- [x] Write unit test: `RemedyOptions` absent → `remedyOptions` is `[]`.
- [x] Write unit test: `Products[].Model` empty string → excluded from `modelNumbers`.

---

## T6 — NHTSA Adapter

**Requirement:** R5  
**Files:** `src/data/normalise-nhtsa.ts`, `tests/data/normalise-nhtsa.test.ts`

- [x] Implement `normaliseNhtsa(raw: unknown): RecallRecord` for single-result objects per design §6 and R5 acceptance criteria.
- [x] Implement `normaliseNhtsaEnvelope(envelope: unknown): RecallRecord[]` that accepts `{Count, Message, results}`, iterates `results`, and returns a `RecallRecord[]`; returns `[]` for empty `results`.
- [x] `ReportReceivedDate` parsing: convert `DD/MM/YYYY` → `YYYY-MM-DD`; throw `NormalisationError` if the format is unrecognised.
- [x] URL construction: `https://www.nhtsa.gov/vehicle/${encodeURIComponent(Make)}/${encodeURIComponent(Model)}/${encodeURIComponent(ModelYear)}/recalls`.
- [x] `NHTSAActionNumber` absent: not an error; not mapped.
- [x] `parkIt`, `parkOutSide`, `overTheAirUpdate`, `Notes`, `Manufacturer`: present in raw data but not mapped to `RecallRecord`.
- [x] Throw `NormalisationError` for missing required fields (`NHTSACampaignNumber`, `Make`, `Model`, `ModelYear`, `Component`).
- [x] Write contract test: load `tests/fixtures/nhtsa_recallsByVehicle_sample.json`, call `normaliseNhtsaEnvelope` on the whole fixture, assert 8 records returned, all required fields non-undefined, all `severity` values valid, all `recallDate` values match `/^\d{4}-\d{2}-\d{2}$/`.
- [x] Write unit test: `ReportReceivedDate: "27/09/2018"` → `recallDate: "2018-09-27"`.
- [x] Write unit test: `NHTSAActionNumber` absent → normalisation succeeds.
- [x] Write unit test: missing `NHTSACampaignNumber` → throws `NormalisationError`.

---

## T7 — CSV Parser

**Requirement:** R6.2  
**Files:** `src/data/parse-csv.ts`, `tests/data/parse-csv.test.ts`

- [x] Implement `parseCsv(csvText: string): UserItem[]` per design §7 and R6.2 acceptance criteria.
- [x] Normalise `\r\n` to `\n` before parsing.
- [x] Assign generated IDs (e.g. incrementing index cast to string).
- [x] Strip surrounding double-quotes from field values if present.
- [x] Write unit tests: standard input, extra columns, empty `item_name` rows skipped, header-only CSV, Windows line endings.

---

## T8 — CPSC Matcher

**Requirement:** R6.1  
**Files:** `src/core/match-cpsc.ts`, `tests/core/match-cpsc.test.ts`

- [x] Implement `matchCpsc(items: UserItem[], recalls: RecallRecord[]): RecallMatch[]` per design §8 and R6.1 acceptance criteria.
- [x] Skip items where `category` is `'vehicle'` or `'car-seat'`.
- [x] Skip recalls where `source` is not `'cpsc'`.
- [x] Implement IoU (intersection over union) on normalised token sets.
- [x] Assign `severity` on each `RecallMatch` from `recall.severity`.
- [x] Write unit tests: exact model match → `confirmed`; high IoU → `likely`; single shared token → `check`; no overlap → no match; vehicle item → skipped.
- [x] Write fast-check property test: model-number match monotonicity (see R9).
- [x] Write fast-check property test: determinism (same inputs → same output).
- [x] Write fast-check property test: empty-input safety.

---

## T9 — NHTSA Matcher

**Requirement:** R7  
**Files:** `src/core/match-nhtsa.ts`, `tests/core/match-nhtsa.test.ts`

- [x] Implement `matchNhtsa(item: UserItem, recalls: RecallRecord[]): RecallMatch[]` per design §9 and R7 acceptance criteria.
- [x] Return `[]` for `category: 'general'`.
- [x] Case-insensitive trimmed comparison for make, model, year.
- [x] `'confirmed'` for full three-way match; `'likely'` for make+model with absent `modelYear`.
- [x] Write unit tests: full match → `confirmed`; general item → `[]`; non-matching vehicle → `[]`; car-seat item → `confirmed` on full match.

---

## T10 — Summary Builder

**Requirement:** R8  
**Files:** `src/core/summary.ts`, `tests/core/summary.test.ts`

- [x] Implement `buildSummary(matches: RecallMatch[]): RecallMatch[]` using a stable sort by descending severity rank per design §10.
- [x] Export `SEVERITY_RANK: Record<Severity, number>` for use in tests and the NHTSA matcher.
- [x] Write unit tests: mixed severity → death first; ties preserve input order; empty input → `[]`; all-same severity → original order preserved.
- [x] Write fast-check property test: output is a permutation of input.
- [x] Write fast-check property test: output is non-increasing in severity rank.

---

## T11 — Property Tests (R9 consolidation)

**Requirement:** R9  
**File:** `tests/core/properties.test.ts`

Consolidate the cross-cutting fast-check properties from R9 into one file so they are easy to run together:

- [x] Idempotency of normalisation (re-tests T2).
- [x] Model-number match monotonicity (re-tests T8).
- [x] Determinism of `matchCpsc` and `matchNhtsa`.
- [x] Severity totality: `classifySeverity` returns a valid `Severity` for all string inputs (re-tests T3).
- [x] Summary is a sorted permutation (re-tests T10).
- [x] Empty-input safety for all entry points.

Each property should use `fc.assert(fc.property(...))` with at least 100 runs (Vitest + fast-check default).

---

## T12 — Barrel Exports

**Files:** `src/core/index.ts`, `src/data/index.ts`

- [x] `src/core/index.ts`: re-export everything from `types.ts`, `normalise.ts`, `severity.ts`, `match-cpsc.ts`, `match-nhtsa.ts`, `summary.ts`.
- [x] `src/data/index.ts`: re-export everything from `normalise-cpsc.ts`, `normalise-nhtsa.ts`, `parse-csv.ts`, `errors.ts`.
- [x] Confirm no circular imports by running `tsc --noEmit` after all tasks complete.
