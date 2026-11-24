import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { classifySeverity } from '../../src/core/severity.js';
import { SEVERITY_RANK } from '../../src/core/summary.js';
import type { Severity } from '../../src/core/types.js';

const VALID_SEVERITIES: Severity[] = ['death', 'fire-burn', 'injury', 'other'];

describe('classifySeverity — unit tests', () => {
  it('returns death for "death"', () => {
    expect(classifySeverity('risk of death')).toBe('death');
  });

  it('returns death for "fatal"', () => {
    expect(classifySeverity('Fatal injuries occurred')).toBe('death');
  });

  it('returns death for "fatality"', () => {
    expect(classifySeverity('resulted in a fatality')).toBe('death');
  });

  it('returns death for "killed"', () => {
    expect(classifySeverity('children were killed')).toBe('death');
  });

  it('returns fire-burn for "fire"', () => {
    expect(classifySeverity('poses a fire hazard')).toBe('fire-burn');
  });

  it('returns fire-burn for "burn"', () => {
    expect(classifySeverity('can cause burns')).toBe('fire-burn');
  });

  it('returns fire-burn for "ignit"', () => {
    expect(classifySeverity('may ignite unexpectedly')).toBe('fire-burn');
  });

  it('returns fire-burn for "smoke"', () => {
    expect(classifySeverity('produces excessive smoke')).toBe('fire-burn');
  });

  it('returns fire-burn for "overheat"', () => {
    expect(classifySeverity('battery may overheat')).toBe('fire-burn');
  });

  it('returns injury for "injur"', () => {
    expect(classifySeverity('risk of injury')).toBe('injury');
  });

  it('returns injury for "lacerat"', () => {
    expect(classifySeverity('sharp edges can lacerate skin')).toBe('injury');
  });

  it('returns injury for "fracture"', () => {
    expect(classifySeverity('can cause bone fracture')).toBe('injury');
  });

  it('returns injury for "fall"', () => {
    expect(classifySeverity('children may fall')).toBe('injury');
  });

  it('returns injury for "chok"', () => {
    expect(classifySeverity('choking hazard')).toBe('injury');
  });

  it('returns injury for "strangulat"', () => {
    expect(classifySeverity('strangulation risk')).toBe('injury');
  });

  it('returns other for unrelated text', () => {
    expect(classifySeverity('does not meet label standards')).toBe('other');
  });

  it('returns other for empty string', () => {
    expect(classifySeverity('')).toBe('other');
  });

  it('death beats fire-burn (priority ordering)', () => {
    expect(classifySeverity('fire hazard resulting in death')).toBe('death');
  });

  it('death beats injury (priority ordering)', () => {
    expect(classifySeverity('fall causing fatal injury')).toBe('death');
  });

  it('fire-burn beats injury (priority ordering)', () => {
    expect(classifySeverity('burn causing injury')).toBe('fire-burn');
  });
});

describe('classifySeverity — property tests', () => {
  it('always returns a valid Severity for any string', () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        const result = classifySeverity(s);
        expect(VALID_SEVERITIES).toContain(result);
      }),
      { numRuns: 200 },
    );
  });

  it('result is always a valid member of SEVERITY_RANK', () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        const result = classifySeverity(s);
        const rank = SEVERITY_RANK[result];
        expect([0, 1, 2, 3]).toContain(rank);
      }),
      { numRuns: 200 },
    );
  });
});
