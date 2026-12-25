import type { RecallRecord } from '../../../src/core/types';

interface SnapshotEnvelope {
  fetchedAt: string;
  records: RecallRecord[];
}

export interface LoadedSnapshot {
  cpsc: RecallRecord[];
  nhtsa: RecallRecord[];
  fetchedAt?: string;
}

async function fetchSnapshot(url: string): Promise<Partial<SnapshotEnvelope>> {
  try {
    const res = await fetch(url);
    if (!res.ok) {
      console.warn(`Snapshot load failed: ${url} → ${res.status}`);
      return {};
    }
    return (await res.json()) as SnapshotEnvelope;
  } catch (err) {
    console.warn(`Snapshot fetch error (${url}):`, err);
    return {};
  }
}

/** An empty list means that source did not load. */
export async function loadSnapshot(): Promise<LoadedSnapshot> {
  const [cpsc, nhtsa] = await Promise.all([
    fetchSnapshot('./data/cpsc.json'),
    fetchSnapshot('./data/nhtsa.json'),
  ]);
  // The older of the two dates, so the page never claims to be fresher than it is.
  const dates = [cpsc.fetchedAt, nhtsa.fetchedAt].filter((d): d is string => typeof d === 'string').sort();
  return {
    cpsc: Array.isArray(cpsc.records) ? cpsc.records : [],
    nhtsa: Array.isArray(nhtsa.records) ? nhtsa.records : [],
    fetchedAt: dates[0],
  };
}
