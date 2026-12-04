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

async function fetchSnapshot(url: string): Promise<RecallRecord[]> {
  try {
    const res = await fetch(url);
    if (!res.ok) {
      console.warn(`Snapshot load failed: ${url} → ${res.status}`);
      return [];
    }
    const envelope = (await res.json()) as SnapshotEnvelope;
    return Array.isArray(envelope.records) ? envelope.records : [];
  } catch (err) {
    console.warn(`Snapshot fetch error (${url}):`, err);
    return [];
  }
}

export async function loadSnapshot(): Promise<LoadedSnapshot> {
  const [cpsc, nhtsa] = await Promise.all([
    fetchSnapshot('./data/cpsc.json'),
    fetchSnapshot('./data/nhtsa.json'),
  ]);
  return { cpsc, nhtsa };
}
