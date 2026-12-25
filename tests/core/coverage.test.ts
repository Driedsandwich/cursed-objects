import { describe, it, expect } from 'vitest';
import { assessCoverage, isCarSeat, recordKey, mergeRecordLists, type CoverageContext } from '../../src/core/coverage';
import type { RecallRecord, UserItem } from '../../src/core/types';

const general = (name: string): UserItem => ({ id: name, name, category: 'general' });
const corolla: UserItem = { id: 'v', name: '2021 Toyota Corolla', category: 'vehicle', make: 'TOYOTA', model: 'COROLLA', year: 2021 };
const base: CoverageContext = { matched: false, cpscLoaded: true, nhtsaLoaded: true, answeredLive: false };

const nhtsa = (year: string, title = 'LIGHTS'): RecallRecord => ({
  id: '20V097000', source: 'nhtsa', title, description: '', severity: 'other', remedyInstructions: '',
  remedyOptions: [], url: 'https://www.nhtsa.gov/recalls', recallDate: '2020-02-01',
  make: 'FORD', vehicleModel: 'F-150', modelYear: year,
});

describe('assessCoverage', () => {
  it('never reports a car seat as checked, however it was typed and even if something matched', () => {
    for (const item of [
      { ...general('Example car seat'), category: 'car-seat' as const },
      general('rear-facing infant car seat'), general('Carseat'), general('convertible car-seat'),
      general('booster seat'), general('child safety seat'), general('convertible seat'), general('Evenflo rear-facing'), general('Graco SnugRide 35 infant seat'),
    ]) {
      expect(assessCoverage(item, base)).toBe('car-seat');
      expect(assessCoverage(item, { ...base, matched: true, answeredLive: true })).toBe('car-seat');
    }
  });

  it('does not mistake other seats for car seats', () => {
    for (const name of ['toilet seat', 'infant bath seat', 'car', 'scar seating']) expect(isCarSeat(general(name))).toBe(false);
  });

  it('says a vehicle outside the saved copy was not checked', () => {
    expect(assessCoverage(corolla, base)).toBe('vehicle-outside');
  });

  it('does not turn an empty NHTSA answer into a clean result', () => {
    expect(assessCoverage(corolla, { ...base, answeredLive: true })).toBe('vehicle-empty-answer');
  });

  it('says a product outside the saved copy was not checked', () => {
    expect(assessCoverage(general('electric toaster'), base)).toBe('item-outside');
    expect(assessCoverage(general('scribe pen'), base)).toBe('item-outside'); // contains "crib"
  });

  it('separates a covered product with no matching notice', () => {
    expect(assessCoverage(general('white Cribs'), base)).toBe('no-match');
    expect(assessCoverage(general('electric toaster'), { ...base, answeredLive: true })).toBe('no-match');
  });

  it('says nothing was checked when the data did not load', () => {
    expect(assessCoverage(general('infant crib'), { ...base, cpscLoaded: false })).toBe('not-loaded');
    expect(assessCoverage(corolla, { ...base, nhtsaLoaded: false })).toBe('not-loaded');
  });

  it('recognises a car typed as a product, but not everyday words', () => {
    for (const name of ['2018 Ford F-150', 'Honda Civic 2020', '2015 Ram 1500']) {
      expect(assessCoverage(general(name), { ...base, matched: true, answeredLive: true })).toBe('maybe-vehicle');
    }
    for (const name of ['mini crib', 'smart crib', 'affordable crib']) expect(assessCoverage(general(name), base)).toBe('no-match');
  });

  it('a car maker name on a product does not hide that the product was not checked', () => {
    for (const name of ['Honda generator', 'Honda lawn mower', 'Toyota Corolla']) expect(assessCoverage(general(name), base)).toBe('item-outside');
    expect(assessCoverage(general('Jeep stroller'), { ...base, matched: true })).toBe('product-only');
  });

  it('a word for whom it is made does not make a product covered', () => {
    for (const name of ['toddler helmet', 'baby powder', 'infant formula', 'baby monitor']) {
      expect(assessCoverage(general(name), base)).toBe('item-outside');
      expect(assessCoverage(general(name), { ...base, matched: true })).toBe('item-partly');
    }
  });

  it('a notice that matched a product outside the saved copy is not a full check', () => {
    expect(assessCoverage(general('laptop battery'), { ...base, matched: true })).toBe('item-partly');
    expect(assessCoverage(general('laptop battery'), { ...base, matched: true, answeredLive: true })).toBe('product-only');
  });

  it('keeps the warning, before and after a live check, on names it cannot tell from a car or a car seat', () => {
    for (const name of ['car booster', 'pickup truck', 'Silverado 1500', 'Graco SnugRide infant carrier']) {
      expect(assessCoverage(general(name), { ...base, matched: true })).toBe('item-partly');
      expect(assessCoverage(general(name), { ...base, matched: true, answeredLive: true })).toBe('product-only');
    }
    expect(assessCoverage(general('Graco SnugRide 35'), { ...base, answeredLive: true })).toBe('no-match');
    for (const name of ['F-150 2018', '2018 Silverado']) expect(assessCoverage(general(name), { ...base, answeredLive: true })).toBe('maybe-vehicle');
    expect(assessCoverage(general('2019 Graco crib'), { ...base, answeredLive: true })).toBe('no-match');
    expect(assessCoverage(general('air fryer'), { ...base, cpscLoaded: false, matched: true })).toBe('item-partly');
  });

  it('does not take the notices of a dresser for a check of a dresser lamp', () => {
    for (const name of ['dresser lamp', 'stroller fan']) expect(assessCoverage(general(name), { ...base, matched: true })).toBe('item-partly');
  });

  it('a covered product with a notice was checked as a product; only a matched vehicle needs no note', () => {
    for (const name of ['infant crib', 'Graco crib 3250', 'Dressers']) {
      expect(assessCoverage(general(name), { ...base, matched: true })).toBe('product-only');
      expect(assessCoverage(general(name), { ...base, matched: true, answeredLive: true })).toBe('product-only');
    }
    expect(assessCoverage(corolla, { ...base, matched: true })).toBeNull();
  });
});

describe('mergeRecordLists', () => {
  it('keeps one campaign once per vehicle, not once overall', () => {
    expect(recordKey(nhtsa('2018'))).not.toBe(recordKey(nhtsa('2019')));
    expect(mergeRecordLists([nhtsa('2018')], [nhtsa('2019')])).toHaveLength(2);
  });

  it('lets the newer list win for the same record and never drops the rest', () => {
    const merged = mergeRecordLists([nhtsa('2018', 'old'), nhtsa('2020')], [nhtsa('2018', 'new')]);
    expect(merged.map(r => r.title).sort()).toEqual(['LIGHTS', 'new']);
  });

  it('a reworded notice keeps the names it was known by, so it still matches', () => {
    const before = { ...nhtsa('2018', 'Infant Cribs Recalled'), source: 'cpsc' as const, productNames: ['Drop-side bed'] };
    const [merged] = mergeRecordLists([before], [{ ...before, title: 'Acme Recall Expanded', productNames: [] }]);
    expect(merged!.title).toBe('Acme Recall Expanded');
    expect(merged!.productNames).toEqual(['Drop-side bed', 'Infant Cribs Recalled']);
  });
});
