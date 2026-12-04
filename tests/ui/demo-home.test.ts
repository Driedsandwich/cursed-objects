import { describe, it, expect } from 'vitest';
import { DEMO_ITEMS } from '../../src/ui/lib/demo-data';
import { matchCpsc } from '../../src/core/match-cpsc';
import { matchNhtsa } from '../../src/core/match-nhtsa';
import type { RecallRecord, Severity } from '../../src/core/types';

// Import committed snapshots directly
import cpscSnapshot from '../../public/data/cpsc.json';
import nhtsaSnapshot from '../../public/data/nhtsa.json';

const cpscRecords = (cpscSnapshot as { records: RecallRecord[] }).records;
const nhtsaRecords = (nhtsaSnapshot as { records: RecallRecord[] }).records;
const allRecords = [...cpscRecords, ...nhtsaRecords];

describe('demo home matching', () => {
  it('produces ≥ 3 active matches from committed snapshot', () => {
    const demoItems = DEMO_ITEMS.map(({ room: _room, ...item }) => item);

    const cpscMatches = matchCpsc(demoItems, allRecords);
    const nhtsaMatches = demoItems.flatMap(item => matchNhtsa(item, allRecords));
    const all = [...cpscMatches, ...nhtsaMatches];

    console.log(`Demo matches: ${all.length}`);
    all.forEach(m => console.log(`  ${m.item.name} → ${m.recall.title.slice(0, 60)} [${m.confidence}/${m.severity}]`));

    expect(all.length).toBeGreaterThanOrEqual(3);
  });

  it('matches span ≥ 2 distinct severity values', () => {
    const demoItems = DEMO_ITEMS.map(({ room: _room, ...item }) => item);

    const cpscMatches = matchCpsc(demoItems, allRecords);
    const nhtsaMatches = demoItems.flatMap(item => matchNhtsa(item, allRecords));
    const all = [...cpscMatches, ...nhtsaMatches];

    const severities = new Set<Severity>(all.map(m => m.severity));
    console.log(`Distinct severities: ${[...severities].join(', ')}`);

    expect(severities.size).toBeGreaterThanOrEqual(2);
  });
});
