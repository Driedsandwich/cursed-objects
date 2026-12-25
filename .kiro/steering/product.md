---
inclusion: always
---

# Product: Cursed Objects

## Purpose

Recalled products linger in homes because recall notices rarely reach the original owner. Cursed Objects lets US households check their belongings against US government recall data (a saved copy, plus a live lookup on request) and see which items are "haunted" by an open recall.

## Target Users

US households with small children or elderly parents — people most at risk from recalled products who have the least time to track official notices.

## What It Does

Users register their belongings in any of three ways:

- **Typed item names** — free-text entry of a product description.
- **Order-history CSV** — upload an exported purchase history; the app parses product names from it.
- **Vehicles** — year, make, and model lookup.
- **Child car seats** — dedicated entry for seat model and manufacture date.

The app matches each item against two US public recall data sources:

- **CPSC** — Consumer Product Safety Commission, via the SaferProducts.gov Recall REST API.
- **NHTSA** — National Highway Traffic Safety Administration, via `api.nhtsa.gov/recalls`.

## Recall Matching and Confidence

Matches are **candidates**, not confirmations. Every match carries one of three confidence tiers:

| Tier | Meaning |
|---|---|
| `confirmed` | Strong identifier match (model number, VIN prefix, or exact product title). |
| `likely` | Good description match; user should verify. |
| `check` | Weak signal; worth a look but low confidence. |

Every match links directly to the official recall page. The app never overstates certainty and is **not a substitute for official recall notices**.

## Haunted House UI

Matches appear as **ghosts** on a haunted house floor plan. Ghost strength reflects hazard severity:

1. **Death** — most intense manifestation.
2. **Fire / burn** — strong.
3. **Injury** — moderate.
4. **Other** — faint.

Completing the official remedy steps (refund, repair, or replacement) **exorcises the ghost** of that notice. Other notices for the same item stay open.

## Principles

- **No login.** All user data lives in `localStorage`. The live lookup downloads the whole CPSC list, so product names are not sent; a vehicle's make, model and year go to NHTSA.
- **Official links always present.** Every recall match shows a direct link to the government recall page.
- **Never overstate certainty.** Confidence tiers are displayed clearly; copy never implies a confirmed danger that isn't confirmed.
- **Not a legal notice.** Prominent disclaimer that the app is a convenience tool, not a substitute for official CPSC or NHTSA recall notices.
- **No openFDA data.** OpenFDA terms prohibit use for public recall alerts or recall lifecycle tracking; do not integrate it.
- **Generic demo data only.** Demo and seed data use generic item descriptions (e.g., "portable space heater", "rear-facing infant seat"). Never use real brand names, logos, or trademarked product names in demo content.

## Out of Scope

- User accounts, authentication, or server-side storage.
- Push notifications or email alerts.
- Non-US recall databases.
- OpenFDA / FDA drug or food recall data.
