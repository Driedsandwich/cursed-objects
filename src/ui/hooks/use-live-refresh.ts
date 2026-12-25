import { useCallback } from 'react';
import type { UserItem, RecallRecord } from '../../../src/core/types';
import { isCarSeat, mergeRecordLists } from '../../../src/core/coverage';
import { normaliseCpsc } from '../../../src/data/normalise-cpsc';
import { normaliseNhtsaEnvelope } from '../../../src/data/normalise-nhtsa';
import type { LiveStatus } from '../lib/storage';

export interface LiveResult {
  records: RecallRecord[];
  /** Items whose lookup was answered. The others are still unchecked. */
  answeredItemIds: string[];
  failed: number;
}

interface UseLiveRefreshResult {
  checkLive: (
    items: UserItem[],
    onMerge: (source: 'cpsc' | 'nhtsa', result: LiveResult) => void,
    onStatusChange: (status: LiveStatus) => void,
  ) => Promise<void>;
}

async function lookUp(
  items: UserItem[],
  urlFor: (item: UserItem) => string,
  read: (res: Response) => Promise<RecallRecord[]>,
): Promise<LiveResult> {
  const byUrl = new Map<string, string[]>();
  for (const item of items) byUrl.set(urlFor(item), [...(byUrl.get(urlFor(item)) ?? []), item.id]);

  const result: LiveResult = { records: [], answeredItemIds: [], failed: 0 };
  for (const [url, itemIds] of byUrl) {
    try {
      result.records = mergeRecordLists(result.records, await read(await fetch(url)));
      result.answeredItemIds.push(...itemIds);
    } catch {
      result.failed++;
    }
  }
  return result;
}

function fetchCpscForItems(items: UserItem[]): Promise<LiveResult> {
  return lookUp(
    items.filter(i => i.category === 'general' && !isCarSeat(i)),
    i => `https://www.saferproducts.gov/RestWebServices/Recall?format=json&ProductSearch=${encodeURIComponent(i.name.split(' ').slice(0, 2).join(' '))}`,
    async res => {
      const raw: unknown = await res.json();
      if (!res.ok || !Array.isArray(raw)) throw new Error(`CPSC: HTTP ${res.status}`);
      return raw.flatMap(entry => {
        try { return [normaliseCpsc(entry)]; } catch { return []; }
      });
    },
  );
}

function fetchNhtsaForItems(items: UserItem[]): Promise<LiveResult> {
  return lookUp(
    items.filter(i => i.category === 'vehicle' && i.make && i.model),
    v => `https://api.nhtsa.gov/recalls/recallsByVehicle?make=${encodeURIComponent(v.make ?? '')}&model=${encodeURIComponent(v.model ?? '')}&modelYear=${v.year ?? ''}`,
    async res => {
      // NHTSA answers "no results" with HTTP 400 and an empty results list.
      const envelope = (await res.json()) as { results?: unknown };
      const emptyAnswer = Array.isArray(envelope.results) && envelope.results.length === 0;
      if (!Array.isArray(envelope.results) || (!res.ok && !emptyAnswer)) throw new Error(`NHTSA: HTTP ${res.status}`);
      return normaliseNhtsaEnvelope(envelope);
    },
  );
}

export function useLiveRefresh(): UseLiveRefreshResult {
  const checkLive = useCallback<UseLiveRefreshResult['checkLive']>(async (items, onMerge, onStatusChange) => {
    onStatusChange('loading');

    const [cpsc, nhtsa] = await Promise.all([fetchCpscForItems(items), fetchNhtsaForItems(items)]);
    if (cpsc.answeredItemIds.length > 0) onMerge('cpsc', cpsc);
    if (nhtsa.answeredItemIds.length > 0) onMerge('nhtsa', nhtsa);

    const answered = cpsc.answeredItemIds.length + nhtsa.answeredItemIds.length;
    const failed = cpsc.failed + nhtsa.failed;
    if (answered === 0 && failed === 0) onStatusChange('none');
    else if (failed === 0) onStatusChange('ok');
    else onStatusChange(answered === 0 ? 'error' : 'partial');
  }, []);

  return { checkLive };
}
