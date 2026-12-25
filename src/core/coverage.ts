import type { RecallRecord, UserItem } from './types.js';

/**
 * Product terms the saved CPSC copy is built from. scripts/build-data.ts keeps only notices
 * that mention one of these, so a product outside this list has not been checked at all.
 */
export const SNAPSHOT_TERMS: readonly string[] = [
  'sleeper', 'crib', 'bassinet', 'dresser', 'high chair',
  'stroller', 'baby walker', 'space heater', 'pressure cooker',
  'power bank', 'hair dryer', 'bunk bed', 'car seat', 'baby',
  'infant', 'toddler', 'carseat', 'portable heater',
];

export type Coverage =
  | 'car-seat'             // NHTSA has no public car seat lookup this page can use
  | 'not-loaded'           // there was no recall data to compare with
  | 'vehicle-outside'      // vehicle not in the saved copy, not looked up live
  | 'vehicle-empty-answer' // NHTSA answered with nothing: no recalls, or another spelling
  | 'maybe-vehicle'        // typed as a product, but the name has a model year: maybe a car
  | 'item-outside'         // product type not in the saved copy, not looked up live
  | 'item-partly'          // same, but a notice in the saved copy happened to match
  | 'product-only'         // compared with product notices, and at least one matched
  | 'no-match';            // compared with the notices; none matched

export interface CoverageContext {
  /** A notice matched this item. */
  matched: boolean;
  cpscLoaded: boolean;
  nhtsaLoaded: boolean;
  /** A live lookup for this item was answered. */
  answeredLive: boolean;
}

const CAR_SEAT_NAME =
  /\b(car[\s-]?seat|booster seat|safety seat|convertible seat|(child|infant|baby|toddler) seat|child restraint|(rear|forward)[\s-]facing)s?\b/i;

const CAR_MAKE =
  /\b(acura|audi|bmw|buick|cadillac|chevrolet|chevy|chrysler|dodge|fiat|ford|genesis|gmc|honda|hyundai|infiniti|jaguar|jeep|kia|land rover|lexus|lincoln|mazda|mercedes|mercury|mini|mitsubishi|nissan|pontiac|porsche|ram|rivian|saturn|smart|subaru|tesla|toyota|volkswagen|vw|volvo)\b/i;
const MODEL_YEAR = /\b(19[5-9]|20[0-4])\d\b/;

export function isCarSeat(item: UserItem): boolean {
  return item.category === 'car-seat' || CAR_SEAT_NAME.test(item.name);
}

/**
 * People leave the make out ("2018 Silverado"), so a model year is enough, unless the rest names a
 * product the copy covers. A make alone is not: Honda sells generators and there are Jeep strollers.
 */
function looksLikeVehicle(name: string): boolean {
  return MODEL_YEAR.test(name) && (CAR_MAKE.test(name) || !isCoveredProduct(name));
}

/**
 * True when the item itself is a product the saved copy covers: "Graco crib 3250", but not
 * "dresser lamp", nor "toddler helmet": the copy holds only the helmets whose notice says "toddler".
 */
function isCoveredProduct(name: string): boolean {
  const withoutModelNumber = name.toLowerCase().split(/[^a-z0-9-]+/).filter(w => w !== '' && !/\d/.test(w)).join(' ');
  return SNAPSHOT_TERMS.some(term => new RegExp(`\\b${term}s?$`).test(withoutModelNumber));
}

/**
 * What the page must say about an item besides its matches. Only a vehicle that matched gets null.
 * A typed name never does: "toddler booster" and "infant travel system" are car seats too, and no
 * word list finds them all, so every typed name carries the note that car seats were not checked.
 */
export function assessCoverage(item: UserItem, ctx: CoverageContext): Coverage | null {
  if (isCarSeat(item)) return 'car-seat';
  if (item.category === 'vehicle') {
    if (ctx.matched) return null;
    if (ctx.answeredLive) return 'vehicle-empty-answer';
    return ctx.nhtsaLoaded ? 'vehicle-outside' : 'not-loaded';
  }
  if (looksLikeVehicle(item.name)) return 'maybe-vehicle';
  if (!ctx.answeredLive) {
    if (!ctx.cpscLoaded && !ctx.matched) return 'not-loaded';
    if (!isCoveredProduct(item.name)) return ctx.matched ? 'item-partly' : 'item-outside';
  }
  return ctx.matched ? 'product-only' : 'no-match';
}

/** One NHTSA campaign can cover several vehicles, so its number alone does not identify a record. */
export function recordKey(r: RecallRecord): string {
  return [r.source, r.id, r.make ?? '', r.vehicleModel ?? '', r.modelYear ?? ''].join('|').toUpperCase();
}

/**
 * Union of both lists. For the same record the newer one wins, but it keeps the older names:
 * a reworded notice must not stop matching an item it already warned about.
 */
export function mergeRecordLists(older: RecallRecord[], newer: RecallRecord[]): RecallRecord[] {
  const byKey = new Map<string, RecallRecord>();
  for (const r of older) byKey.set(recordKey(r), r);
  for (const r of newer) {
    const before = byKey.get(recordKey(r));
    const names = new Set([...(r.productNames ?? []), ...(before?.productNames ?? [])]);
    if (before !== undefined && before.title !== r.title) names.add(before.title);
    byKey.set(recordKey(r), before === undefined ? r : { ...r, productNames: [...names] });
  }
  return [...byKey.values()];
}
