/**
 * T11 — Consolidated cross-cutting fast-check property tests (R9).
 */
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { normalise } from '../../src/core/normalise.js';
import { classifySeverity } from '../../src/core/severity.js';
import { matchCpsc } from '../../src/core/match-cpsc.js';
import { matchNhtsa } from '../../src/core/match-nhtsa.js';
import { buildSummary, SEVERITY_RANK } from '../../src/core/summary.js';
import { parseCsv } from '../../src/data/parse-csv.js';
import type { UserItem, RecallRecord, RecallMatch, Severity } from '../../src/core/types.js';

const VALID_SEVERITIES: Severity[] = ['death', 'fire-burn', 'injury', 'other'];

// ─── Shared arbitraries ───────────────────────────────────────────────────────

const severityArb = fc.constantFrom<Severity>('death', 'fire-burn', 'injury', 'other');

const userItemArb = fc.record({
  id: fc.string(),
  name: fc.string(),
  category: fc.constantFrom<'general' | 'vehicle' | 'car-seat'>('general', 'vehicle', 'car-seat'),
  make: fc.option(fc.string(), { nil: undefined }),
  model: fc.option(fc.string(), { nil: undefined }),
  year: fc.option(fc.integer({ min: 1990, max: 2030 }), { nil: undefined }),
}) as fc.Arbitrary<UserItem>;

const recallRecordArb = fc.record({
  id: fc.string(),
  source: fc.constantFrom<'cpsc' | 'nhtsa'>('cpsc', 'nhtsa'),
  title: fc.string(),
  description: fc.string(),
  severity: severityArb,
  remedyInstructions: fc.string(),
  remedyOptions: fc.constant([]),
  url: fc.string(),
  recallDate: fc.string(),
  productNames: fc.option(fc.array(fc.string()), { nil: undefined }),
  modelNumbers: fc.option(fc.array(fc.string()), { nil: undefined }),
  make: fc.option(fc.string(), { nil: undefined }),
  vehicleModel: fc.option(fc.string(), { nil: undefined }),
  modelYear: fc.option(fc.string(), { nil: undefined }),
}) as fc.Arbitrary<RecallRecord>;

const matchArb: fc.Arbitrary<RecallMatch> = fc.record({
  item: userItemArb,
  recall: recallRecordArb,
  confidence: fc.constantFrom<'confirmed' | 'likely' | 'check'>('confirmed', 'likely', 'check'),
  severity: severityArb,
});

// ─── Properties ───────────────────────────────────────────────────────────────

describe('R9 properties', () => {
  it('idempotency of normalisation', () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        const once = normalise(s);
        const twice = normalise(once.join(' '));
        expect(twice).toEqual(once);
      }),
      { numRuns: 200 },
    );
  });

  it('model-number match monotonicity', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 3, maxLength: 10 }).filter(s => /^[a-z0-9]+$/.test(s)),
        fc.string({ minLength: 1, maxLength: 20 }),
        (modelNum, extra) => {
          const item: UserItem = { id: '1', name: modelNum, category: 'general' };
          const recall: RecallRecord = {
            id: 'r1',
            source: 'cpsc',
            title: 'Test',
            description: '',
            severity: 'other',
            remedyInstructions: '',
            remedyOptions: [],
            url: 'https://example.com',
            recallDate: '2024-01-01',
            modelNumbers: [modelNum],
          };
          const baseMatches = matchCpsc([item], [recall]);
          if (baseMatches.some(m => m.confidence === 'confirmed')) {
            const extItem: UserItem = { ...item, name: `${modelNum} ${extra}` };
            const extMatches = matchCpsc([extItem], [recall]);
            expect(extMatches.some(m => m.confidence === 'confirmed')).toBe(true);
          }
        },
      ),
      { numRuns: 200 },
    );
  });

  it('determinism of matchCpsc', () => {
    fc.assert(
      fc.property(fc.array(userItemArb), fc.array(recallRecordArb), (items, recalls) => {
        const r1 = matchCpsc(items, recalls);
        const r2 = matchCpsc(items, recalls);
        expect(r1).toEqual(r2);
      }),
      { numRuns: 100 },
    );
  });

  it('determinism of matchNhtsa', () => {
    fc.assert(
      fc.property(userItemArb, fc.array(recallRecordArb), (item, recalls) => {
        const r1 = matchNhtsa(item, recalls);
        const r2 = matchNhtsa(item, recalls);
        expect(r1).toEqual(r2);
      }),
      { numRuns: 100 },
    );
  });

  it('severity totality: classifySeverity returns a valid Severity for all strings', () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        const result = classifySeverity(s);
        expect(VALID_SEVERITIES).toContain(result);
      }),
      { numRuns: 200 },
    );
  });

  it('summary is a sorted permutation', () => {
    fc.assert(
      fc.property(fc.array(matchArb), (matches) => {
        const result = buildSummary(matches);
        expect(result).toHaveLength(matches.length);
        for (const m of matches) {
          expect(result).toContain(m);
        }
        for (let i = 1; i < result.length; i++) {
          expect(SEVERITY_RANK[result[i]!.severity]).toBeLessThanOrEqual(
            SEVERITY_RANK[result[i - 1]!.severity],
          );
        }
      }),
      { numRuns: 200 },
    );
  });

  it('empty-input safety: matchCpsc([], recalls)', () => {
    fc.assert(
      fc.property(fc.array(recallRecordArb), (recalls) => {
        expect(matchCpsc([], recalls)).toEqual([]);
      }),
      { numRuns: 100 },
    );
  });

  it('empty-input safety: matchCpsc(items, [])', () => {
    fc.assert(
      fc.property(fc.array(userItemArb), (items) => {
        expect(matchCpsc(items, [])).toEqual([]);
      }),
      { numRuns: 100 },
    );
  });

  it('empty-input safety: matchNhtsa(item, [])', () => {
    fc.assert(
      fc.property(userItemArb, (item) => {
        expect(matchNhtsa(item, [])).toEqual([]);
      }),
      { numRuns: 100 },
    );
  });

  it('empty-input safety: buildSummary([])', () => {
    expect(buildSummary([])).toEqual([]);
  });

  it('empty-input safety: parseCsv("")', () => {
    expect(parseCsv('')).toEqual([]);
  });
});
