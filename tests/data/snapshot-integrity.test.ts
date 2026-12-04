// Runs every record of the committed snapshots through the same code paths the UI uses.
// Added after the demo home crashed on a real CPSC remedy option ("New Instructions")
// that the unit tests, which only used hand-written fixtures, never exercised.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RecallRecord } from '../../src/core/types';
import { REMEDY_OPTIONS } from '../../src/core/types';
import { matchCpsc } from '../../src/core/match-cpsc';
import { matchNhtsa } from '../../src/core/match-nhtsa';
import { deriveRemedySteps } from '../../src/ui/lib/remedy-steps';
import { DEMO_ITEMS } from '../../src/ui/lib/demo-data';
import { topMatchPerItem } from '../../src/ui/lib/top-matches';

function load(name: string): RecallRecord[] {
  const raw = JSON.parse(readFileSync(join(process.cwd(), 'public', 'data', name), 'utf8'));
  return raw.records as RecallRecord[];
}

const cpsc = load('cpsc.json');
const nhtsa = load('nhtsa.json');
const all = [...cpsc, ...nhtsa];

describe('committed snapshots', () => {
  it('are not empty', () => {
    expect(cpsc.length).toBeGreaterThan(0);
    expect(nhtsa.length).toBeGreaterThan(0);
  });

  it('only contain known remedy options and array fields that are arrays', () => {
    for (const r of all) {
      expect(Array.isArray(r.remedyOptions)).toBe(true);
      for (const o of r.remedyOptions) expect(REMEDY_OPTIONS).toContain(o);
      if (r.productNames !== undefined) expect(Array.isArray(r.productNames)).toBe(true);
      if (r.modelNumbers !== undefined) expect(Array.isArray(r.modelNumbers)).toBe(true);
    }
  });

  it('derive at least one remedy step for every record without throwing', () => {
    for (const r of all) {
      const steps = deriveRemedySteps(r.remedyOptions);
      expect(steps.length).toBeGreaterThan(0);
    }
  });

  it('give the demo home at least 3 matches across at least 2 severities', () => {
    const matches = [
      ...matchCpsc(DEMO_ITEMS, all),
      ...DEMO_ITEMS.flatMap(item => matchNhtsa(item, all)),
    ];
    expect(matches.length).toBeGreaterThanOrEqual(3);
    expect(new Set(matches.map(m => m.recall.severity)).size).toBeGreaterThanOrEqual(2);
    // The house draws one ghost per item, never one per notice.
    const { top, counts } = topMatchPerItem(matches);
    expect(top.length).toBeLessThanOrEqual(DEMO_ITEMS.length);
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(matches.length);
  });
});
