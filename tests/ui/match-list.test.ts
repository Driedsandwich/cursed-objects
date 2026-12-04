import { describe, it, expect } from 'vitest';
import { sortMatches } from '../../src/ui/lib/sort-matches';
import { Disclaimer } from '../../src/ui/components/disclaimer';
import type { RecallMatch, UserItem, RecallRecord } from '../../src/core/types';

function makeMatch(
  itemId: string,
  recallId: string,
  severity: RecallMatch['severity'],
  confidence: RecallMatch['confidence'],
): RecallMatch {
  const item: UserItem = { id: itemId, name: `item-${itemId}`, category: 'general' };
  const recall: RecallRecord = {
    id: recallId,
    source: 'cpsc',
    title: 'Test recall',
    description: '',
    severity,
    remedyInstructions: '',
    remedyOptions: [],
    url: 'https://example.com',
    recallDate: '2024-01-01',
  };
  return { item, recall, confidence, severity };
}

describe('sortMatches', () => {
  it('sorts by severity descending', () => {
    const matches = [
      makeMatch('a', 'r1', 'other', 'confirmed'),
      makeMatch('b', 'r2', 'death', 'check'),
      makeMatch('c', 'r3', 'injury', 'likely'),
    ];
    const sorted = sortMatches(matches);
    expect(sorted[0]!.severity).toBe('death');
    expect(sorted[1]!.severity).toBe('injury');
    expect(sorted[2]!.severity).toBe('other');
  });

  it('sorts by confidence descending within same severity', () => {
    const matches = [
      makeMatch('a', 'r1', 'fire-burn', 'check'),
      makeMatch('b', 'r2', 'fire-burn', 'confirmed'),
      makeMatch('c', 'r3', 'fire-burn', 'likely'),
    ];
    const sorted = sortMatches(matches);
    expect(sorted[0]!.confidence).toBe('confirmed');
    expect(sorted[1]!.confidence).toBe('likely');
    expect(sorted[2]!.confidence).toBe('check');
  });

  it('mixed severity and confidence sort correctly', () => {
    const matches = [
      makeMatch('a', 'r1', 'injury',    'confirmed'),
      makeMatch('b', 'r2', 'death',     'check'),
      makeMatch('c', 'r3', 'other',     'confirmed'),
      makeMatch('d', 'r4', 'fire-burn', 'likely'),
    ];
    const sorted = sortMatches(matches);
    expect(sorted[0]!.severity).toBe('death');
    expect(sorted[1]!.severity).toBe('fire-burn');
    expect(sorted[2]!.severity).toBe('injury');
    expect(sorted[3]!.severity).toBe('other');
  });

  it('does not mutate the original array', () => {
    const matches = [
      makeMatch('a', 'r1', 'other', 'confirmed'),
      makeMatch('b', 'r2', 'death', 'check'),
    ];
    const original = [...matches];
    sortMatches(matches);
    expect(matches[0]!.severity).toBe(original[0]!.severity);
    expect(matches[1]!.severity).toBe(original[1]!.severity);
  });
});

// Disclaimer is always present
describe('Disclaimer component', () => {
  it('is a React component (non-null)', () => {
    expect(Disclaimer).toBeDefined();
    expect(typeof Disclaimer).toBe('function');
  });
});
