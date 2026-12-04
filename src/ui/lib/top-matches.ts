import type { RecallMatch } from '../../../src/core/types';
import { sortMatches } from './sort-matches';

export interface TopMatches {
  /** One match per item: the most severe, then the most confident notice. */
  top: RecallMatch[];
  /** How many notices matched each item id in total. */
  counts: Record<string, number>;
}

export function topMatchPerItem(matches: RecallMatch[]): TopMatches {
  const counts: Record<string, number> = {};
  const top: RecallMatch[] = [];
  const seen = new Set<string>();
  for (const m of sortMatches(matches)) {
    counts[m.item.id] = (counts[m.item.id] ?? 0) + 1;
    if (!seen.has(m.item.id)) {
      seen.add(m.item.id);
      top.push(m);
    }
  }
  return { top, counts };
}
