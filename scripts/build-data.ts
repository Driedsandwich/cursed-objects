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

import { writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { normaliseCpsc } from '../src/data/normalise-cpsc.js';
import { normaliseNhtsaEnvelope } from '../src/data/normalise-nhtsa.js';
import type { RecallRecord } from '../src/core/types.js';

const PUBLIC_DATA_DIR = join(process.cwd(), 'public', 'data');

if (!existsSync(PUBLIC_DATA_DIR)) {
  mkdirSync(PUBLIC_DATA_DIR, { recursive: true });
}

/** Terms to match against CPSC product names and titles (case-insensitive) */
const FILTER_TERMS = [
  'sleeper', 'crib', 'bassinet', 'dresser', 'high chair',
  'stroller', 'baby walker', 'space heater', 'pressure cooker',
  'power bank', 'hair dryer', 'bunk bed', 'car seat', 'baby',
  'infant', 'toddler', 'carseat', 'portable heater',
];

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

  return FILTER_TERMS.some(term => haystack.includes(term));
}

async function buildCpsc(): Promise<RecallRecord[]> {
  console.log('CPSC: fetching full dataset (single request)...');

  let raw: unknown;
  try {
    const res = await fetchWithRetry(CPSC_URL);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    raw = await res.json();
  } catch (err) {
    throw new Error(`CPSC fetch failed: ${err}`);
  }

  if (!Array.isArray(raw)) {
    throw new Error('CPSC response is not an array');
  }

  console.log(`CPSC: received ${raw.length} raw records, normalising and filtering...`);

  const records: RecallRecord[] = [];
  for (const item of raw) {
    try {
      const record = normaliseCpsc(item);
      if (matchesTerm(record)) {
        records.push(record);
      }
    } catch {
      // skip malformed records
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
    const url = `https://api.nhtsa.gov/recalls/recallsByVehicle?make=${encodeURIComponent(vehicle.make)}&model=${encodeURIComponent(vehicle.model)}&modelYear=${vehicle.year}`;
    console.log(`NHTSA: fetching ${vehicle.make} ${vehicle.model} ${vehicle.year}...`);
    try {
      const res = await fetchWithRetry(url);
      if (!res.ok) {
        console.warn(`  NHTSA ${vehicle.make} ${vehicle.model}: HTTP ${res.status} — skipping`);
        continue;
      }
      const envelope: unknown = await res.json();
      const vehicleRecords = normaliseNhtsaEnvelope(envelope);
      console.log(`  → ${vehicleRecords.length} records`);
      records.push(...vehicleRecords);
    } catch (err) {
      console.warn(`  NHTSA ${vehicle.make} ${vehicle.model}: error — ${err}`);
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

function byteSize(str: string): number {
  return Buffer.byteLength(str, 'utf8');
}

async function main() {
  const fetchedAt = new Date().toISOString();
  let cpscRecords: RecallRecord[] | null = null;
  let nhtsaRecords: RecallRecord[] | null = null;

  console.log('\n=== Building CPSC snapshot ===');
  try {
    cpscRecords = await buildCpsc();
    console.log(`CPSC total: ${cpscRecords.length} filtered records`);
  } catch (err) {
    console.error('CPSC build failed:', err);
    process.exit(1);
  }

  console.log('\n=== Building NHTSA snapshot ===');
  try {
    nhtsaRecords = await buildNhtsa();
    console.log(`NHTSA total: ${nhtsaRecords.length} unique records`);
  } catch (err) {
    console.error('NHTSA build failed:', err);
    process.exit(1);
  }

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
    console.error(`ERROR: Combined size ${combinedMB.toFixed(2)} MB exceeds 3 MB limit — aborting`);
    process.exit(1);
  }

  const cpscPath = join(PUBLIC_DATA_DIR, 'cpsc.json');
  const nhtsaPath = join(PUBLIC_DATA_DIR, 'nhtsa.json');

  writeFileSync(cpscPath, cpscJson, 'utf8');
  console.log(`\nWritten: ${cpscPath}`);
  writeFileSync(nhtsaPath, nhtsaJson, 'utf8');
  console.log(`Written: ${nhtsaPath}`);

  console.log('\n✅ Snapshots updated successfully');
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
