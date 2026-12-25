import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { matchCpsc } from '../../src/core/match-cpsc.js';
import type { UserItem, RecallRecord } from '../../src/core/types.js';

function makeItem(overrides: Partial<UserItem> & Pick<UserItem, 'name'>): UserItem {
  return { id: '1', category: 'general', ...overrides };
}

function makeRecall(overrides: Partial<RecallRecord>): RecallRecord {
  return {
    id: 'r1',
    source: 'cpsc',
    title: 'Test recall',
    description: '',
    severity: 'other',
    remedyInstructions: '',
    remedyOptions: [],
    url: 'https://example.com',
    recallDate: '2024-01-01',
    productNames: [],
    modelNumbers: [],
    ...overrides,
  };
}

describe('matchCpsc — unit tests', () => {
  it('exact model match → confirmed', () => {
    const item = makeItem({ name: 'XYZ123 heater' });
    const recall = makeRecall({
      modelNumbers: ['xyz123'],
      productNames: ['portable space heater'],
    });
    const matches = matchCpsc([item], [recall]);
    expect(matches).toHaveLength(1);
    expect(matches[0]!.confidence).toBe('confirmed');
  });

  it('high IoU with product name → likely', () => {
    const item = makeItem({ name: 'portable space heater' });
    const recall = makeRecall({ productNames: ['portable space heater model x'] });
    const matches = matchCpsc([item], [recall]);
    expect(matches).toHaveLength(1);
    expect(matches[0]!.confidence).toBe('likely');
  });

  it('single shared significant token → check', () => {
    const item = makeItem({ name: 'crib' });
    const recall = makeRecall({
      title: 'crib bumpers recalled',
      productNames: ['braided crib bumper'],
    });
    const matches = matchCpsc([item], [recall]);
    expect(matches).toHaveLength(1);
    expect(matches[0]!.confidence).toBe('check');
  });

  it('shared adjective only (not the head noun) → no match', () => {
    const item = makeItem({ name: 'infant crib' });
    const recall = makeRecall({
      title: 'infant bouncers recalled due to risk of collapse',
      productNames: ['infant bouncer'],
    });
    expect(matchCpsc([item], [recall])).toHaveLength(0);
  });

  it('head noun shared with the title → check', () => {
    const item = makeItem({ name: 'portable space heater' });
    const recall = makeRecall({ title: 'electric heater recalled due to fire hazard', productNames: [] });
    const matches = matchCpsc([item], [recall]);
    expect(matches).toHaveLength(1);
    expect(matches[0]!.confidence).toBe('check');
  });

  it('singular and plural are the same product', () => {
    for (const [typed, notice] of [['dresser', 'Dressers'], ['Batteries', 'battery'], ['bunk bed', 'Metal Bunk Beds'], ['toy box', 'Toy Boxes']]) {
      expect(matchCpsc([makeItem({ name: typed! })], [makeRecall({ title: `Acme Recalls ${notice}` })])).toHaveLength(1);
    }
    expect(matchCpsc([makeItem({ name: 'glass' })], [makeRecall({ title: 'Gla' })])).toHaveLength(0);
  });

  it('adding a brand or model number never hides a notice', () => {
    const notices = [makeRecall({ title: 'Acme Recalls Cribs' }), makeRecall({ id: 'r2', title: 'Beta Recalls High Chairs' })];
    for (const name of ['infant crib', 'infant crib Graco 3250', 'Graco crib model 3250']) {
      expect(matchCpsc([makeItem({ name })], notices).map(m => m.recall.id)).toEqual(['r1']);
    }
    expect(matchCpsc([makeItem({ name: 'high chair Graco 12' })], notices).map(m => m.recall.id)).toEqual(['r2']);
  });

  it('no overlap → no match', () => {
    const item = makeItem({ name: 'electric kettle' });
    const recall = makeRecall({
      title: 'infant car seat recalled',
      productNames: ['rear-facing infant seat'],
    });
    const matches = matchCpsc([item], [recall]);
    expect(matches).toHaveLength(0);
  });

  it('vehicle item → skipped', () => {
    const item = makeItem({ name: 'portable heater', category: 'vehicle' });
    const recall = makeRecall({ productNames: ['portable space heater'] });
    const matches = matchCpsc([item], [recall]);
    expect(matches).toHaveLength(0);
  });

  it('car-seat item → skipped', () => {
    const item = makeItem({ name: 'portable heater', category: 'car-seat' });
    const recall = makeRecall({ productNames: ['portable space heater'] });
    const matches = matchCpsc([item], [recall]);
    expect(matches).toHaveLength(0);
  });

  it('nhtsa recall → skipped', () => {
    const item = makeItem({ name: 'portable heater' });
    const recall = makeRecall({ source: 'nhtsa', productNames: ['portable heater'] });
    const matches = matchCpsc([item], [recall]);
    expect(matches).toHaveLength(0);
  });

  it('severity on match mirrors recall severity', () => {
    const item = makeItem({ name: 'crib mattress' });
    const recall = makeRecall({
      severity: 'death',
      title: 'crib mattress recall',
      productNames: ['crib mattress'],
    });
    const matches = matchCpsc([item], [recall]);
    expect(matches[0]!.severity).toBe('death');
  });
});

describe('matchCpsc — property tests', () => {
  it('model-number match monotonicity: confirmed match persists when extra words appended', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 3, maxLength: 10 }).filter(s => /^[a-z0-9]+$/.test(s)),
        fc.string({ minLength: 1, maxLength: 20 }),
        (modelNum, extra) => {
          const item = makeItem({ name: modelNum });
          const recall = makeRecall({ modelNumbers: [modelNum] });
          const baseMatches = matchCpsc([item], [recall]);

          if (baseMatches.some(m => m.confidence === 'confirmed')) {
            const extItem = makeItem({ name: `${modelNum} ${extra}` });
            const extMatches = matchCpsc([extItem], [recall]);
            expect(extMatches.some(m => m.confidence === 'confirmed')).toBe(true);
          }
        },
      ),
      { numRuns: 200 },
    );
  });

  it('determinism: same inputs produce same output', () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({
          id: fc.string(),
          name: fc.string(),
          category: fc.constantFrom<'general' | 'vehicle' | 'car-seat'>('general', 'vehicle', 'car-seat'),
        })),
        (items) => {
          const recall = makeRecall({ productNames: ['portable space heater'] });
          const r1 = matchCpsc(items as UserItem[], [recall]);
          const r2 = matchCpsc(items as UserItem[], [recall]);
          expect(r1).toEqual(r2);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('empty-input safety: empty items returns []', () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({
          id: fc.string(),
          source: fc.constantFrom<'cpsc' | 'nhtsa'>('cpsc', 'nhtsa'),
          title: fc.string(),
          description: fc.string(),
          severity: fc.constantFrom<'death' | 'fire-burn' | 'injury' | 'other'>('death', 'fire-burn', 'injury', 'other'),
          remedyInstructions: fc.string(),
          remedyOptions: fc.constant([]),
          url: fc.string(),
          recallDate: fc.string(),
        })),
        (recalls) => {
          const result = matchCpsc([], recalls as RecallRecord[]);
          expect(result).toEqual([]);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('empty-input safety: empty recalls returns []', () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({
          id: fc.string(),
          name: fc.string(),
          category: fc.constantFrom<'general' | 'vehicle' | 'car-seat'>('general', 'vehicle', 'car-seat'),
        })),
        (items) => {
          const result = matchCpsc(items as UserItem[], []);
          expect(result).toEqual([]);
        },
      ),
      { numRuns: 100 },
    );
  });
});
