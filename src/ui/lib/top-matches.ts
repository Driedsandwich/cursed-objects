import type { RecallMatch } from '../../../src/core/types';
import { sharedWords } from '../../../src/core/match-cpsc';
import { sortMatches } from './sort-matches';

export interface TopMatches {
  /** One match per item: the most severe, then the most confident notice. */
  top: RecallMatch[];
  /** The other notices of each item id; those with most of the item's words come first. */
  others: Record<string, RecallMatch[]>;
  /** How many notices matched each item id in total. */
  counts: Record<string, number>;
}

export function topMatchPerItem(matches: RecallMatch[]): TopMatches {
  const top: RecallMatch[] = [];
  const others: Record<string, RecallMatch[]> = {};
  const counts: Record<string, number> = {};
  for (const m of sortMatches(matches)) {
    counts[m.item.id] = (counts[m.item.id] ?? 0) + 1;
    if (counts[m.item.id] === 1) {
      top.push(m);
      others[m.item.id] = [];
    } else {
      others[m.item.id].push(m);
    }
  }
  for (const id of Object.keys(others)) {
    others[id] = others[id]
      .map(m => ({ m, shared: sharedWords(m.item.name, m.recall) }))
      .sort((a, b) => b.shared - a.shared)
      .map(e => e.m);
  }
  return { top, others, counts };
}
