import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { deriveRemedySteps } from '../../src/ui/lib/remedy-steps';
import type { RemedyOption } from '../../src/core/types';

const ALL_OPTIONS: RemedyOption[] = ['Refund', 'Repair', 'Replace', 'Dispose', 'New Instructions'];

describe('deriveRemedySteps — unit tests', () => {
  it('empty options returns fallback with "Stop using it" first', () => {
    const steps = deriveRemedySteps([]);
    expect(steps.length).toBeGreaterThanOrEqual(1);
    expect(steps[0]!.text).toBe('Stop using it');
  });

  it('all options → starts with "Stop using it", no duplicates', () => {
    const steps = deriveRemedySteps(ALL_OPTIONS);
    expect(steps[0]!.text).toBe('Stop using it');
    const texts = steps.map(s => s.text);
    expect(new Set(texts).size).toBe(texts.length);
  });
});

describe('deriveRemedySteps — property tests', () => {
  const optionArb = fc.constantFrom<RemedyOption>(...ALL_OPTIONS);
  const nonEmptySubsetArb = fc.array(optionArb, { minLength: 1, maxLength: 4 }).map(arr =>
    [...new Set(arr)] as RemedyOption[],
  );

  it('any non-empty subset → result is non-empty', () => {
    fc.assert(
      fc.property(nonEmptySubsetArb, (options) => {
        const steps = deriveRemedySteps(options);
        expect(steps.length).toBeGreaterThan(0);
      }),
      { numRuns: 200 },
    );
  });

  it('first step text is always "Stop using it"', () => {
    fc.assert(
      fc.property(nonEmptySubsetArb, (options) => {
        const steps = deriveRemedySteps(options);
        expect(steps[0]!.text).toBe('Stop using it');
      }),
      { numRuns: 200 },
    );
  });

  it('no duplicate step text within one result', () => {
    fc.assert(
      fc.property(nonEmptySubsetArb, (options) => {
        const steps = deriveRemedySteps(options);
        const texts = steps.map(s => s.text);
        expect(new Set(texts).size).toBe(texts.length);
      }),
      { numRuns: 200 },
    );
  });

  it('no duplicate step ids within one result', () => {
    fc.assert(
      fc.property(nonEmptySubsetArb, (options) => {
        const steps = deriveRemedySteps(options);
        const ids = steps.map(s => s.id);
        expect(new Set(ids).size).toBe(ids.length);
      }),
      { numRuns: 200 },
    );
  });
});
