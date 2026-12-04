import { useMemo } from 'react';
import type { UserItem, RecallRecord, RecallMatch } from '../../../src/core/types';
import { matchCpsc } from '../../../src/core/match-cpsc';
import { matchNhtsa } from '../../../src/core/match-nhtsa';

export function useMatches(
  items: UserItem[],
  records: RecallRecord[],
  exorcised: string[],
): RecallMatch[] {
  return useMemo(() => {
    const cpscMatches = matchCpsc(items, records);
    const nhtsaMatches = items.flatMap(item => matchNhtsa(item, records));
    const all = [...cpscMatches, ...nhtsaMatches];
    return all.filter(m => !exorcised.includes(m.item.id));
  }, [items, records, exorcised]);
}
