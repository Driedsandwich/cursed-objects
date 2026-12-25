---
inclusion: fileMatch
fileMatch: "src/data/**"
---

# Data Sources

This file governs all code under `src/data/` and the snapshot scripts in `scripts/`.

## CPSC — SaferProducts.gov Recall REST API

Base URL: `https://www.saferproducts.gov/RestWebServices/Recall`

### Fields we rely on

| Field | Type | Notes |
|---|---|---|
| `RecallID` | string | Stable unique identifier; use as the canonical recall key. |
| `RecallNumber` | string | Human-readable recall number (e.g. `"23-123"`); display to users and use in the official recall URL. |
| `Title` | string | Short recall title; primary text for fuzzy matching against user item names. |
| `Description` | string | Longer product description; secondary matching input. |
| `Hazards[].Name` | string | Full narrative hazard description paragraph; map to `Severity` via the severity classifier in `src/core`. Also has `HazardType` and `HazardTypeID` sibling fields that are typically empty strings. |
| `Injuries[].Name` | string | Injury description; feeds severity classification when `Hazards` is empty. |
| `Products[].Name` | string | Product name; use alongside `Title` for matching. |
| `Products[].Model` | string | Model number; often an empty string in practice — filter out empty values before using. |
| `Remedies[].Name` | string | Full remedy **instructions** paragraph (e.g. "Consumers should stop using the product and contact X for a refund…"); **not** a short type label. Surface the instructions text in the exorcism flow. |
| `RemedyOptions` | `{Option: string}[]` | Structured remedy type options. `Option` values observed: `Refund`, `Repair`, `Replace`, `Dispose`. This is an array of objects, not a string. Use these values to drive the exorcism flow type selector. |
| `URL` | string | Official CPSC recall page URL; **always** shown on every match card. |
| `RecallDate` | string (ISO datetime) | Date of recall as an ISO datetime string, e.g. `"2026-08-06T00:00:00"`. Display for recency context; do not assume a plain date. |

### Normalisation rules

- Map to the shared `RecallRecord` type in `src/core`.
- Set `source: 'cpsc'` on every record.
- Derive `severity` by passing the full `Hazards[].Name` text joined (then `Injuries[].Name` joined as fallback when `Hazards` is empty) through the core severity classifier. The classifier must accept full narrative paragraphs.
- Strip HTML from `Description` before storing (regex `/<[^>]*>/g`; no DOM dependency).
- If `URL` is absent, construct it as `https://www.cpsc.gov/Recalls/${RecallNumber}`.
- Map `RemedyOptions[].Option` to the `remedyOptions` array; default to `[]` if the field is absent or empty. This field drives the remedy type selector in the UI.
- Map `Remedies[].Name` joined with a newline to `remedyInstructions`; this is free-text, not a type label.
- Filter `Products[].Model` to non-empty strings only when populating `modelNumbers`; do not assume model numbers are populated.

---

## NHTSA — api.nhtsa.gov Recalls

Base URL: `https://api.nhtsa.gov/recalls/recallsByVehicle`

Query params: `make`, `model`, `modelYear`

### Fields we rely on

| Field | Type | Notes |
|---|---|---|
| `NHTSACampaignNumber` | string | Stable recall identifier; use as canonical key. |
| `NHTSAActionNumber` | string? | Optional; absent from some records. Do not treat its absence as an error; not mapped to `RecallRecord`. |
| `Component` | string | Affected vehicle component (e.g. `"AIR BAGS:FRONTAL:PASSENGER SIDE:INFLATOR MODULE"`); becomes the `title` field on `RecallRecord`. |
| `Summary` | string | Recall summary; primary matching text; becomes `description`. |
| `Consequence` | string | Consequence of defect; feeds severity classification. |
| `Remedy` | string | Remedy instructions; surface in the exorcism flow. |
| `ReportReceivedDate` | string | Format is **`DD/MM/YYYY`** (e.g. `"27/09/2018"`); convert to `YYYY-MM-DD` during normalisation. |
| `Make` | string | Vehicle make (uppercase, e.g. `"HONDA"`); used to scope vehicle-category matches. |
| `Model` | string | Vehicle model (uppercase, e.g. `"ACCORD"`). |
| `ModelYear` | string | Four-digit model year string, e.g. `"2012"`. |

### Normalisation rules

- Map to the shared `RecallRecord` type in `src/core`.
- Set `source: 'nhtsa'` on every record.
- Derive `severity` by passing `Consequence` through the core severity classifier.
- Construct the official URL as `https://www.nhtsa.gov/vehicle/${encodeURIComponent(Make)}/${encodeURIComponent(Model)}/${encodeURIComponent(ModelYear)}/recalls`.
- Convert `ReportReceivedDate` from `DD/MM/YYYY` to `YYYY-MM-DD`; throw a `NormalisationError` if the format is unrecognised.
- `NHTSAActionNumber` is optional; its absence is not an error and it is not mapped to `RecallRecord`.
- `parkIt`, `parkOutSide`, `overTheAirUpdate`, `Notes`, and `Manufacturer` are present in real API responses but are **not** mapped to `RecallRecord`.
- Child car seats: this endpoint looks up vehicles only and cannot answer for a seat. Report every seat as not checked and link to https://www.nhtsa.gov/recalls (corrected 2026-12-25).

---

## Severity Classification

The core classifier in `src/core` maps free-text hazard/consequence strings to `Severity`:

| Keywords (case-insensitive) | Severity |
|---|---|
| `death`, `fatal`, `fatality`, `killed` | `'death'` |
| `fire`, `burn`, `ignit`, `smoke`, `overheat` | `'fire-burn'` |
| `injur`, `lacerat`, `fracture`, `fall`, `chok`, `strangulat` | `'injury'` |
| _(anything else)_ | `'other'` |

Apply keywords in the order listed; use the first match.

---

## Fixture and Contract Testing

**Rule: every API shape change must be caught before it reaches users.**

- For each data source, record a raw API response fixture in `tests/fixtures/` as a `.json` file (one per endpoint shape, not per recall).
- Fixtures must be real responses captured from the live API, committed to the repo. Do not hand-write fake responses.
- Contract tests in `tests/data/` import these fixtures and assert:
  1. All fields listed above are present (or gracefully absent with a defined fallback).
  2. The normaliser produces a valid `RecallRecord` with no `undefined` on required fields.
  3. The derived `severity` is one of the four valid enum values.
- When the live API returns a shape that breaks a contract test, update the fixture and the normaliser together in the same commit — never update one without the other.
- Snapshot files in `public/data/*.json` are built from the same normalisers; if a contract test fails, `npm run build:data` must also fail.
