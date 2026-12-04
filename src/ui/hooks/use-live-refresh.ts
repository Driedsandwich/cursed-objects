import { useCallback } from 'react';
import type { UserItem, RecallRecord } from '../../../src/core/types';
import { normaliseCpsc } from '../../../src/data/normalise-cpsc';
import { normaliseNhtsaEnvelope } from '../../../src/data/normalise-nhtsa';
import type { LiveStatus } from '../lib/storage';

interface UseLiveRefreshResult {
  checkLive: (
    items: UserItem[],
    onMerge: (source: 'cpsc' | 'nhtsa', records: RecallRecord[]) => void,
    onStatusChange: (status: LiveStatus) => void,
  ) => Promise<void>;
}

async function fetchCpscForItems(items: UserItem[]): Promise<RecallRecord[]> {
  const terms = [...new Set(
    items
      .filter(i => i.category === 'general' || i.category === 'car-seat')
      .map(i => i.name.split(' ').slice(0, 2).join(' '))
  )];

  const recordMap = new Map<string, RecallRecord>();

  for (const term of terms) {
    const url = `https://www.saferproducts.gov/RestWebServices/Recall?format=json&ProductSearch=${encodeURIComponent(term)}`;
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const raw: unknown = await res.json();
      if (!Array.isArray(raw)) continue;
      for (const item of raw) {
        try {
          const record = normaliseCpsc(item);
          if (!recordMap.has(record.id)) recordMap.set(record.id, record);
        } catch { /* skip */ }
      }
    } catch { /* skip */ }
  }

  return [...recordMap.values()];
}

async function fetchNhtsaForItems(items: UserItem[]): Promise<RecallRecord[]> {
  const vehicles = items.filter(i =>
    (i.category === 'vehicle' || i.category === 'car-seat') && i.make && i.model,
  );
  const records: RecallRecord[] = [];

  for (const v of vehicles) {
    const url = `https://api.nhtsa.gov/recalls/recallsByVehicle?make=${encodeURIComponent(v.make ?? '')}&model=${encodeURIComponent(v.model ?? '')}&modelYear=${v.year ?? ''}`;
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const envelope: unknown = await res.json();
      records.push(...normaliseNhtsaEnvelope(envelope));
    } catch { /* skip */ }
  }

  const seen = new Set<string>();
  return records.filter(r => {
    if (seen.has(r.id)) return false;
    seen.add(r.id);
    return true;
  });
}

export function useLiveRefresh(): UseLiveRefreshResult {
  const checkLive = useCallback(async (
    items: UserItem[],
    onMerge: (source: 'cpsc' | 'nhtsa', records: RecallRecord[]) => void,
    onStatusChange: (status: LiveStatus) => void,
  ) => {
    onStatusChange('loading');

    let cpscOk = false;
    let nhtsaOk = false;

    const [cpscResult, nhtsaResult] = await Promise.allSettled([
      fetchCpscForItems(items),
      fetchNhtsaForItems(items),
    ]);

    if (cpscResult.status === 'fulfilled') {
      onMerge('cpsc', cpscResult.value);
      cpscOk = true;
    }
    if (nhtsaResult.status === 'fulfilled') {
      onMerge('nhtsa', nhtsaResult.value);
      nhtsaOk = true;
    }

    if (cpscOk && nhtsaOk) {
      onStatusChange('ok');
    } else if (!cpscOk && !nhtsaOk) {
      onStatusChange('error');
    } else {
      onStatusChange('partial');
    }
  }, []);

  return { checkLive };
}
