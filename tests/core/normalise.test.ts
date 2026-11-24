import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { normalise } from '../../src/core/normalise.js';

describe('normalise — unit tests', () => {
  it('lowercases input', () => {
    expect(normalise('CRIB Mattress')).toEqual(['crib', 'mattress']);
  });

  it('strips punctuation', () => {
    expect(normalise('crib-mattress!')).toEqual(['crib', 'mattress']);
  });

  it('removes stop words', () => {
    expect(normalise('a crib and the mattress')).toEqual(['crib', 'mattress']);
  });

  it('returns empty array for empty string', () => {
    expect(normalise('')).toEqual([]);
  });

  it('returns empty array for all-stop-word input', () => {
    expect(normalise('a an the and or of for with by')).toEqual([]);
  });

  it('returns empty array for punctuation-only input', () => {
    expect(normalise('!!!---...')).toEqual([]);
  });

  it('deduplicates tokens', () => {
    expect(normalise('crib crib mattress')).toEqual(['crib', 'mattress']);
  });

  it('sorts tokens lexicographically', () => {
    const result = normalise('mattress crib bumper');
    expect(result).toEqual([...result].sort());
  });

  it('two strings differing only in case/punctuation produce identical output', () => {
    expect(normalise('Crib Mattress')).toEqual(normalise('crib mattress!'));
  });
});

describe('normalise — property tests', () => {
  it('idempotency: normalise(normalise(s).join(" ")) deep-equals normalise(s)', () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        const once = normalise(s);
        const twice = normalise(once.join(' '));
        expect(twice).toEqual(once);
      }),
      { numRuns: 200 },
    );
  });
});
