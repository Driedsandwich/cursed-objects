import { describe, it, expect } from 'vitest';
import { matchNhtsa } from '../../src/core/match-nhtsa.js';
import type { UserItem, RecallRecord } from '../../src/core/types.js';

function makeVehicleItem(overrides: Partial<UserItem> = {}): UserItem {
  return {
    id: '1',
    name: '2012 Honda Accord',
    category: 'vehicle',
    make: 'Honda',
    model: 'Accord',
    year: 2012,
    ...overrides,
  };
}

function makeNhtsaRecall(overrides: Partial<RecallRecord> = {}): RecallRecord {
  return {
    id: 'r1',
    source: 'nhtsa',
    title: 'Air bags',
    description: '',
    severity: 'death',
    remedyInstructions: 'Replace inflator',
    remedyOptions: [],
    url: 'https://www.nhtsa.gov/vehicle/HONDA/ACCORD/2012/recalls',
    recallDate: '2018-09-27',
    make: 'HONDA',
    vehicleModel: 'ACCORD',
    modelYear: '2012',
    ...overrides,
  };
}

describe('matchNhtsa — unit tests', () => {
  it('full make/model/year match → confirmed', () => {
    const matches = matchNhtsa(makeVehicleItem(), [makeNhtsaRecall()]);
    expect(matches).toHaveLength(1);
    expect(matches[0]!.confidence).toBe('confirmed');
  });

  it('case-insensitive comparison works', () => {
    const item = makeVehicleItem({ make: 'honda', model: 'accord' });
    const matches = matchNhtsa(item, [makeNhtsaRecall()]);
    expect(matches[0]!.confidence).toBe('confirmed');
  });

  it('general item → []', () => {
    const item: UserItem = { id: '1', name: 'car seat', category: 'general' };
    const matches = matchNhtsa(item, [makeNhtsaRecall()]);
    expect(matches).toEqual([]);
  });

  it('non-matching make → no match', () => {
    const item = makeVehicleItem({ make: 'Toyota' });
    const matches = matchNhtsa(item, [makeNhtsaRecall()]);
    expect(matches).toHaveLength(0);
  });

  it('non-matching model → no match', () => {
    const item = makeVehicleItem({ model: 'Civic' });
    const matches = matchNhtsa(item, [makeNhtsaRecall()]);
    expect(matches).toHaveLength(0);
  });

  it('non-matching year → no match', () => {
    const item = makeVehicleItem({ year: 2015 });
    const matches = matchNhtsa(item, [makeNhtsaRecall()]);
    expect(matches).toHaveLength(0);
  });

  it('car-seat item → confirmed on full match', () => {
    const item = makeVehicleItem({ category: 'car-seat' });
    const matches = matchNhtsa(item, [makeNhtsaRecall()]);
    expect(matches[0]!.confidence).toBe('confirmed');
  });

  it('make+model match but modelYear absent on recall → likely', () => {
    const recall = makeNhtsaRecall({ modelYear: '' });
    const matches = matchNhtsa(makeVehicleItem(), [recall]);
    expect(matches[0]!.confidence).toBe('likely');
  });

  it('cpsc recall → skipped', () => {
    const recall = makeNhtsaRecall({ source: 'cpsc' });
    const matches = matchNhtsa(makeVehicleItem(), [recall]);
    expect(matches).toHaveLength(0);
  });
});
