import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { buildSummary, SEVERITY_RANK } from '../../src/core/summary.js';
import type { RecallMatch, Severity, RecallRecord, UserItem } from '../../src/core/types.js';

function makeItem(id: string): UserItem {
  return { id, name: 'test item', category: 'general' };
}

function makeRecall(id: string): RecallRecord {
  return {
    id,
    source: 'cpsc',
    title: 'Test Recall',
    description: '',
    severity: 'other',
    remedyInstructions: '',
    remedyOptions: [],
    url: 'https://example.com',
    recallDate: '2024-01-01',
  };
}

function makeMatch(id: string, severity: Severity, idx: number): RecallMatch {
  const item = makeItem(`item-${idx}`);
  const recall = { ...makeRecall(id), severity };
  return { item, recall, confidence: 'check', severity };
}

describe('buildSummary — unit tests', () => {
  it('returns empty array for empty input', () => {
    expect(buildSummary([])).toEqual([]);
  });

  it('sorts death before fire-burn before injury before other', () => {
    const matches = [
      makeMatch('a', 'other', 0),
      makeMatch('b', 'injury', 1),
      makeMatch('c', 'fire-burn', 2),
      makeMatch('d', 'death', 3),
    ];
    const result = buildSummary(matches);
    expect(result.map(m => m.severity)).toEqual(['death', 'fire-burn', 'injury', 'other']);
  });

  it('preserves original order for ties (stable sort)', () => {
    const a = makeMatch('a', 'injury', 0);
    const b = makeMatch('b', 'injury', 1);
    const c = makeMatch('c', 'injury', 2);
    const result = buildSummary([a, b, c]);
    expect(result[0].recall.id).toBe('a');
    expect(result[1].recall.id).toBe('b');
    expect(result[2].recall.id).toBe('c');
  });

  it('preserves order when all have same severity', () => {
    const matches = [
      makeMatch('x', 'other', 0),
      makeMatch('y', 'other', 1),
      makeMatch('z', 'other', 2),
    ];
    const result = buildSummary(matches);
    expect(result.map(m => m.recall.id)).toEqual(['x', 'y', 'z']);
  });
});

// fast-check arbitraries
const severityArb = fc.constantFrom<Severity>('death', 'fire-burn', 'injury', 'other');

const matchArb: fc.Arbitrary<RecallMatch> = fc.record({
  item: fc.record({
    id: fc.string(),
    name: fc.string(),
    category: fc.constantFrom<'general' | 'vehicle' | 'car-seat'>('general', 'vehicle', 'car-seat'),
  }),
  recall: fc.record({
    id: fc.string(),
    source: fc.constantFrom<'cpsc' | 'nhtsa'>('cpsc', 'nhtsa'),
    title: fc.string(),
    description: fc.string(),
    severity: severityArb,
    remedyInstructions: fc.string(),
    remedyOptions: fc.constant([]),
    url: fc.string(),
    recallDate: fc.string(),
  }),
  confidence: fc.constantFrom<'confirmed' | 'likely' | 'check'>('confirmed', 'likely', 'check'),
  severity: severityArb,
});

describe('buildSummary — property tests', () => {
  it('output is a permutation of input', () => {
    fc.assert(
      fc.property(fc.array(matchArb), (matches) => {
        const result = buildSummary(matches);
        expect(result).toHaveLength(matches.length);
        // Every input element appears in the output
        for (const m of matches) {
          expect(result).toContain(m);
        }
      }),
      { numRuns: 200 },
    );
  });

  it('output is non-increasing in severity rank', () => {
    fc.assert(
      fc.property(fc.array(matchArb), (matches) => {
        const result = buildSummary(matches);
        for (let i = 1; i < result.length; i++) {
          expect(SEVERITY_RANK[result[i]!.severity]).toBeLessThanOrEqual(
            SEVERITY_RANK[result[i - 1]!.severity],
          );
        }
      }),
      { numRuns: 200 },
    );
  });
});
