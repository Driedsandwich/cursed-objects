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
  | 'item-outside'         // product type not in the saved copy, not looked up live
  | 'no-match';            // compared with the notices; none matched

export interface CoverageContext {
  /** A notice matched this item. */
  matched: boolean;
  cpscLoaded: boolean;
  nhtsaLoaded: boolean;
  /** A live lookup for this item was answered. */
  answeredLive: boolean;
}

export function isCarSeat(item: UserItem): boolean {
  return item.category === 'car-seat' || /\bcar[\s-]?seats?\b/i.test(item.name);
}

function isInSnapshotScope(name: string): boolean {
  return SNAPSHOT_TERMS.some(term => new RegExp(`\\b${term}s?\\b`, 'i').test(name));
}

/** What the page must say about an item besides its matches. null: a notice matched, nothing to add. */
export function assessCoverage(item: UserItem, ctx: CoverageContext): Coverage | null {
  if (isCarSeat(item)) return 'car-seat';
  if (ctx.matched) return null;
  if (item.category === 'vehicle') {
    if (ctx.answeredLive) return 'vehicle-empty-answer';
    return ctx.nhtsaLoaded ? 'vehicle-outside' : 'not-loaded';
  }
  if (ctx.answeredLive) return 'no-match';
  if (!ctx.cpscLoaded) return 'not-loaded';
  return isInSnapshotScope(item.name) ? 'no-match' : 'item-outside';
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
