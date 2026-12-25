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
  | 'maybe-vehicle'        // typed as a product, but the name looks like a car
  | 'item-outside'         // product type not in the saved copy, not looked up live
  | 'item-partly'          // same, but a notice in the saved copy happened to match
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
  /\b(acura|audi|bmw|buick|cadillac|chevrolet|chevy|chrysler|dodge|fiat|ford|gmc|honda|hyundai|infiniti|jeep|kia|land rover|lexus|mazda|mercedes|mitsubishi|nissan|pontiac|porsche|rivian|subaru|tesla|toyota|volkswagen|vw|volvo)\b/i;
/** Makes that are also ordinary words: only a vehicle when a model year is there too. */
const AMBIGUOUS_MAKE = /\b(genesis|jaguar|lincoln|mercury|mini|ram|saturn|smart)\b/i;
const MODEL_YEAR = /\b(19[5-9]|20[0-4])\d\b/;

export function isCarSeat(item: UserItem): boolean {
  return item.category === 'car-seat' || CAR_SEAT_NAME.test(item.name);
}

function looksLikeVehicle(name: string): boolean {
  return CAR_MAKE.test(name) || (MODEL_YEAR.test(name) && AMBIGUOUS_MAKE.test(name));
}

function isInSnapshotScope(name: string): boolean {
  return SNAPSHOT_TERMS.some(term => new RegExp(`\\b${term}s?\\b`, 'i').test(name));
}

/**
 * What the page must say about an item besides its matches. null: a notice matched, nothing to add.
 * Car seats, cars typed as products, and products outside the saved copy get a note even when
 * a notice matched, because that notice is not a check of the thing itself.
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
    if (!ctx.cpscLoaded) return 'not-loaded';
    if (!isInSnapshotScope(item.name)) return ctx.matched ? 'item-partly' : 'item-outside';
  }
  return ctx.matched ? null : 'no-match';
}

/** One NHTSA campaign can cover several vehicles, so its number alone does not identify a record. */
export function recordKey(r: RecallRecord): string {
  return [r.source, r.id, r.make ?? '', r.vehicleModel ?? '', r.modelYear ?? ''].join('|').toUpperCase();
}

/** Union of both lists; for the same record the newer one wins. */
export function mergeRecordLists(older: RecallRecord[], newer: RecallRecord[]): RecallRecord[] {
  const byKey = new Map<string, RecallRecord>();
  for (const r of [...older, ...newer]) byKey.set(recordKey(r), r);
  return [...byKey.values()];
}
