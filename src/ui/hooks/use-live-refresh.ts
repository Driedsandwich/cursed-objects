import { useCallback } from 'react';
import type { UserItem, RecallRecord } from '../../../src/core/types';
import { MIN_CPSC_RECORDS } from '../../../src/data/cpsc-list';
import { normaliseCpsc } from '../../../src/data/normalise-cpsc';
import { normaliseNhtsa } from '../../../src/data/normalise-nhtsa';
import type { LiveStatus } from '../lib/storage';

/**
 * CPSC ignores ProductSearch and answers every query with its whole list.
 * Fetch it once without sending any item name and compare on this page.
 */
const CPSC_ALL_URL = 'https://www.saferproducts.gov/RestWebServices/Recall?format=json';

export interface LiveResult {
  records: RecallRecord[];
  /** Items whose lookup was answered in full. */
  answeredItemIds: string[];
}

interface UseLiveRefreshResult {
  checkLive: (
    items: UserItem[],
    onMerge: (result: LiveResult) => void,
    /** notLookedUp: names of the items whose lookup failed or could not be read in full. */
    onStatusChange: (status: LiveStatus, notLookedUp: string[]) => void,
  ) => Promise<void>;
}

interface Lookup {
  url: string;
  items: UserItem[];
  /** The notices in the response. Throws when the response is not a usable answer. */
  entries: (status: number, body: unknown) => { list: unknown[]; complete: boolean };
  normalise: (entry: unknown) => RecallRecord;
}

function cpscLookup(items: UserItem[]): Lookup[] {
  const products = items.filter(i => i.category === 'general');
  return products.length === 0 ? [] : [{
    url: CPSC_ALL_URL,
    items: products,
    entries: (status, body) => {
      if (status !== 200 || !Array.isArray(body) || body.length === 0) throw new Error(`CPSC: HTTP ${status}`);
      return { list: body, complete: body.length >= MIN_CPSC_RECORDS };
    },
    normalise: normaliseCpsc,
  }];
}

function nhtsaLookups(items: UserItem[]): Lookup[] {
  const byUrl = new Map<string, UserItem[]>();
  for (const v of items.filter(i => i.category === 'vehicle' && i.make && i.model)) {
    const url = `https://api.nhtsa.gov/recalls/recallsByVehicle?make=${encodeURIComponent(v.make ?? '')}&model=${encodeURIComponent(v.model ?? '')}&modelYear=${v.year ?? ''}`;
    byUrl.set(url, [...(byUrl.get(url) ?? []), v]);
  }
  return [...byUrl].map(([url, vehicles]) => ({
    url,
    items: vehicles,
    entries: (status, body) => {
      const envelope = body as { results?: unknown; Count?: unknown } | null;
      const results = envelope?.results;
      // NHTSA answers "no results" with HTTP 400 and an empty results list.
      if (!Array.isArray(results) || (status !== 200 && !(status === 400 && results.length === 0))) throw new Error(`NHTSA: HTTP ${status}`);
      const count = envelope?.Count;
      return { list: results, complete: count === undefined || count === results.length };
    },
    normalise: normaliseNhtsa,
  }));
}

async function run({ url, items, entries, normalise }: Lookup): Promise<LiveResult> {
  const res = await fetch(url, { signal: AbortSignal.timeout(90_000) });
  const { list, complete } = entries(res.status, await res.json());
  const records: RecallRecord[] = [];
  let unreadable = 0;
  for (const entry of list) {
    try { records.push(normalise(entry)); } catch { unreadable++; }
  }
  // Keep what could be read, but do not call the lookup answered.
  return { records, answeredItemIds: complete && unreadable === 0 ? items.map(i => i.id) : [] };
}

export function useLiveRefresh(): UseLiveRefreshResult {
  const checkLive = useCallback<UseLiveRefreshResult['checkLive']>(async (items, onMerge, onStatusChange) => {
    const lookups = [...cpscLookup(items), ...nhtsaLookups(items)];
    if (lookups.length === 0) {
      onStatusChange('none', []);
      return;
    }
    onStatusChange('loading', []);

    const answered = new Set<string>();
    let received = false;
    await Promise.all(lookups.map(async lookup => {
      try {
        const result = await run(lookup);
        received = true;
        result.answeredItemIds.forEach(id => answered.add(id));
        onMerge(result);
      } catch {
        // Reported below by name; nothing already shown is touched.
      }
    }));

    const missed = lookups.flatMap(l => l.items).filter(i => !answered.has(i.id));
    const status = missed.length === 0 ? 'ok' : received ? 'partial' : 'error';
    onStatusChange(status, missed.map(i => i.name));
  }, []);

  return { checkLive };
}
