/**
 * scripts/build-data.ts
 * Fetches CPSC and NHTSA recall data and writes committed snapshots.
 * Run with: npm run build:data  (uses tsx)
 *
 * Note: The CPSC API appears to return all records regardless of ProductSearch query.
 * We fetch the full dataset once, normalise, then filter to records whose product
 * names, titles, or descriptions match our target terms. This keeps the snapshot
 * focused on household / nursery product categories.
 */

import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'fs';
import { join } from 'path';
import { MIN_CPSC_RECORDS } from '../src/data/cpsc-list.js';
import { normaliseCpsc } from '../src/data/normalise-cpsc.js';
import { normaliseNhtsaEnvelope } from '../src/data/normalise-nhtsa.js';
import type { RecallRecord } from '../src/core/types.js';
import { SNAPSHOT_TERMS, mergeRecordLists } from '../src/core/coverage.js';

const PUBLIC_DATA_DIR = join(process.cwd(), 'public', 'data');

const NHTSA_VEHICLES = [
  { make: 'FORD',   model: 'F-150',  year: 2018 },
  { make: 'TOYOTA', model: 'CAMRY',  year: 2019 },
  { make: 'HONDA',  model: 'CIVIC',  year: 2020 },
];

/** CPSC API URL — returns all records; we filter locally */
const CPSC_URL = 'https://www.saferproducts.gov/RestWebServices/Recall?format=json&ProductSearch=sleeper';

async function fetchWithRetry(url: string, retries = 1): Promise<Response> {
  try {
    const res = await fetch(url);
    return res;
  } catch (err) {
    if (retries > 0) {
      console.warn(`Retrying ${url} after error: ${err}`);
      await new Promise(r => setTimeout(r, 1500));
      return fetchWithRetry(url, retries - 1);
    }
    throw err;
  }
}

function matchesTerm(record: { title: string; description: string; productNames?: string[] }): boolean {
  const haystack = [
    record.title,
    record.description,
    ...(record.productNames ?? []),
  ].join(' ').toLowerCase();

  return SNAPSHOT_TERMS.some(term => haystack.includes(term));
}

async function buildCpsc(): Promise<RecallRecord[]> {
  console.log('CPSC: fetching full dataset (single request)...');

  let raw: unknown;
  try {
    const res = await fetchWithRetry(CPSC_URL);
    if (res.status !== 200) {
      throw new Error(`HTTP ${res.status}`);
    }
    raw = await res.json();
  } catch (err) {
    throw new Error(`CPSC fetch failed: ${err}`);
  }

  if (!Array.isArray(raw)) {
    throw new Error('CPSC response is not an array');
  }
  if (raw.length < MIN_CPSC_RECORDS) {
    throw new Error(`CPSC returned ${raw.length} records, expected at least ${MIN_CPSC_RECORDS}`);
  }

  console.log(`CPSC: received ${raw.length} raw records, normalising and filtering...`);

  const records: RecallRecord[] = [];
  for (const [index, item] of raw.entries()) {
    try {
      const record = normaliseCpsc(item);
      if (matchesTerm(record)) {
        records.push(record);
      }
    } catch (err) {
      throw new Error(`CPSC could not read record ${index + 1}: ${err}`);
    }
  }

  // Deduplicate by id
  const seen = new Set<string>();
  return records.filter(r => {
    if (seen.has(r.id)) return false;
    seen.add(r.id);
    return true;
  });
}

async function buildNhtsa(): Promise<RecallRecord[]> {
  const records: RecallRecord[] = [];

  for (const vehicle of NHTSA_VEHICLES) {
    const label = `${vehicle.make} ${vehicle.model} ${vehicle.year}`;
    const url = `https://api.nhtsa.gov/recalls/recallsByVehicle?make=${encodeURIComponent(vehicle.make)}&model=${encodeURIComponent(vehicle.model)}&modelYear=${vehicle.year}`;
    console.log(`NHTSA: fetching ${label}...`);
    try {
      const res = await fetchWithRetry(url);
      if (res.status !== 200) {
        throw new Error(`HTTP ${res.status}`);
      }
      const envelope: unknown = await res.json();
      const vehicleRecords = normaliseNhtsaEnvelope(envelope);
      // Every configured vehicle has recalls in the saved snapshot.
      if (vehicleRecords.length === 0) {
        throw new Error('Expected a non-empty results array');
      }
      const count = (envelope as { Count?: unknown }).Count;
      if (typeof count === 'number' && count !== vehicleRecords.length) {
        throw new Error(`Count says ${count}, results has ${vehicleRecords.length}`);
      }
      console.log(`  → ${vehicleRecords.length} records`);
      records.push(...vehicleRecords);
    } catch (err) {
      throw new Error(`NHTSA ${label}: ${err}`);
    }
  }

  // One campaign can cover several of the vehicles, so its number alone is not unique.
  return mergeRecordLists([], records);
}

function byteSize(str: string): number {
  return Buffer.byteLength(str, 'utf8');
}

function writeSnapshots(cpscJson: string, nhtsaJson: string): void {
  // Stage both complete files outside public/ before replacing either snapshot.
  const stagingDir = mkdtempSync(join(process.cwd(), '.recall-snapshots-'));
  const stagedCpsc = join(stagingDir, 'cpsc.json');
  const stagedNhtsa = join(stagingDir, 'nhtsa.json');
  try {
    writeFileSync(stagedCpsc, cpscJson, { encoding: 'utf8', flush: true });
    writeFileSync(stagedNhtsa, nhtsaJson, { encoding: 'utf8', flush: true });
    mkdirSync(PUBLIC_DATA_DIR, { recursive: true });
    renameSync(stagedCpsc, join(PUBLIC_DATA_DIR, 'cpsc.json'));
    renameSync(stagedNhtsa, join(PUBLIC_DATA_DIR, 'nhtsa.json'));
  } finally {
    rmSync(stagingDir, { recursive: true, force: true });
  }
}

async function main() {
  const fetchedAt = new Date().toISOString();

  console.log('\n=== Building CPSC snapshot ===');
  const cpscRecords = await buildCpsc();
  console.log(`CPSC total: ${cpscRecords.length} filtered records`);

  console.log('\n=== Building NHTSA snapshot ===');
  const nhtsaRecords = await buildNhtsa();
  console.log(`NHTSA total: ${nhtsaRecords.length} unique records`);

  const cpscJson = JSON.stringify({ fetchedAt, records: cpscRecords }, null, 2);
  const nhtsaJson = JSON.stringify({ fetchedAt, records: nhtsaRecords }, null, 2);

  const cpscBytes = byteSize(cpscJson);
  const nhtsaBytes = byteSize(nhtsaJson);
  const combinedMB = (cpscBytes + nhtsaBytes) / 1024 / 1024;

  console.log(`\n=== Size check ===`);
  console.log(`cpsc.json:  ${(cpscBytes / 1024).toFixed(1)} KB (${cpscRecords.length} records)`);
  console.log(`nhtsa.json: ${(nhtsaBytes / 1024).toFixed(1)} KB (${nhtsaRecords.length} records)`);
  console.log(`Combined:   ${combinedMB.toFixed(2)} MB`);

  if (combinedMB > 3) {
    throw new Error(`Combined size ${combinedMB.toFixed(2)} MB exceeds 3 MB limit`);
  }

  writeSnapshots(cpscJson, nhtsaJson);

  console.log('\n✅ Snapshots updated successfully');
}

main().catch(err => {
  console.error('Snapshot build failed:', err);
  process.exitCode = 1;
});
