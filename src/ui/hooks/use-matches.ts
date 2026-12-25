import { useMemo } from 'react';
import type { UserItem, RecallRecord, RecallMatch } from '../../../src/core/types';
import { matchCpsc } from '../../../src/core/match-cpsc';
import { matchNhtsa } from '../../../src/core/match-nhtsa';

export function matchAll(items: UserItem[], records: RecallRecord[]): RecallMatch[] {
  return [...matchCpsc(items, records), ...items.flatMap(item => matchNhtsa(item, records))];
}

/**
 * Names the notice as the user saw it: CPSC extends a notice under the same number, and one that
 * now says something else has not been handled.
 */
export const matchKey = (m: RecallMatch): string =>
  `${m.item.id}:${m.recall.id}:${m.recall.severity}:${m.recall.title}`;

/** All matches, and the ones the user has not handled yet. Handling one notice never hides another. */
export function useMatches(
  items: UserItem[],
  records: RecallRecord[],
  exorcised: string[],
): { all: RecallMatch[]; open: RecallMatch[] } {
  const all = useMemo(() => matchAll(items, records), [items, records]);
  const open = useMemo(() => all.filter(m => !exorcised.includes(matchKey(m))), [all, exorcised]);
  return { all, open };
}
