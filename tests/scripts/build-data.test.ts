import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fullCpscList } from '../fixtures/cpsc-list';

const tsx = pathToFileURL(createRequire(import.meta.url).resolve('tsx')).href;
const script = fileURLToPath(new URL('../../scripts/build-data.ts', import.meta.url));
const filenames = ['cpsc.json', 'nhtsa.json'];
const previous = filenames.map(name => Buffer.from(`{"previous":"${name}"}\r\n`));
const crib = { RecallID: 101, RecallNumber: '101', Title: 'Crib recall' };
const cpsc = fullCpscList(crib);
const vehicles = [
  { Make: 'FORD', Model: 'F-150', ModelYear: '2018' },
  { Make: 'TOYOTA', Model: 'CAMRY', ModelYear: '2019' },
  { Make: 'HONDA', Model: 'CIVIC', ModelYear: '2020' },
];

type Reply = { status: number; body: unknown } | 'network-error';
type WriteFailure = 'error' | 'interrupt';

// The preload replaces fetch before the CLI runs and serves only the supplied replies.
const preload = `data:text/javascript,${encodeURIComponent(`
  import fs from 'node:fs';
  import { syncBuiltinESMExports } from 'node:module';
  import { basename } from 'node:path';
  const { cpscReply, vehicleReplies, writeFailure } = JSON.parse(fs.readFileSync(0, 'utf8'));
  globalThis.fetch = async input => {
    const url = new URL(input);
    const vehicle = ['make', 'model', 'modelYear'].map(key => url.searchParams.get(key)).join(' ');
    const reply = url.hostname === 'www.saferproducts.gov' ? cpscReply
      : url.hostname === 'api.nhtsa.gov' ? vehicleReplies[vehicle] : undefined;
    if (!reply) throw new Error('Unexpected request: ' + url);
    if (reply === 'network-error') throw new TypeError('Simulated network failure');
    return new Response(JSON.stringify(reply.body), { status: reply.status });
  };
  if (writeFailure) {
    const writeFileSync = fs.writeFileSync;
    fs.writeFileSync = (path, data, options) => {
      if (basename(path) !== 'nhtsa.json') return writeFileSync(path, data, options);
      writeFileSync(path, data.slice(0, 20), options);
      if (writeFailure === 'interrupt') process.kill(process.pid, 'SIGKILL');
      throw new Error('Simulated disk write failure');
    };
    syncBuiltinESMExports();
  }
`)}`;

describe('snapshot build CLI', () => {
  let cwd: string;
  let dataDir: string;

  beforeEach(() => {
    cwd = mkdtempSync(join(tmpdir(), 'recall-build-test-'));
    dataDir = join(cwd, 'public', 'data');
    mkdirSync(dataDir, { recursive: true });
    filenames.forEach((name, index) => writeFileSync(join(dataDir, name), previous[index]));
  });

  afterEach(() => rmSync(cwd, { recursive: true, force: true }));

  function run({ cpscReply = { status: 200, body: cpsc }, camryReply, writeFailure }: {
    cpscReply?: Reply;
    camryReply?: Reply;
    writeFailure?: WriteFailure;
  } = {}) {
    const vehicleReplies = Object.fromEntries(vehicles.map((vehicle, index) => {
      const body = { Count: 1, results: [{
        ...vehicle, NHTSACampaignNumber: `test-${index}`, Component: 'BRAKES', ReportReceivedDate: '01/02/2020',
      }] };
      const reply = vehicle.Model === 'CAMRY' && camryReply ? camryReply : { status: 200, body };
      return [`${vehicle.Make} ${vehicle.Model} ${vehicle.ModelYear}`, reply];
    }));
    const result = spawnSync(process.execPath, ['--import', tsx, '--import', preload, script], {
      cwd,
      input: JSON.stringify({ cpscReply, vehicleReplies, writeFailure }),
      encoding: 'utf8',
      timeout: 8_000,
    });
    if (result.error) throw result.error;
    return result;
  }

  function expectPreviousFiles() {
    filenames.forEach((name, index) => {
      const actual = readFileSync(join(dataDir, name));
      expect.soft(actual.equals(previous[index]), `${name} should keep its previous bytes`).toBe(true);
    });
  }

  const nhtsaFailures: [string, Reply, RegExp][] = [
    ['HTTP 500', { status: 500, body: {} }, /HTTP 500/],
    ['a network error', 'network-error', /Simulated network failure/],
    ['HTTP 400 with empty results', { status: 400, body: { results: [] } }, /HTTP 400/],
    ['a malformed envelope', { status: 200, body: { results: {} } }, /results/i],
    ['fewer results than its Count', { status: 200, body: { Count: 20, results: [{ ...vehicles[1], NHTSACampaignNumber: 'x', Component: 'BRAKES', ReportReceivedDate: '01/02/2020' }] } }, /Count says 20/],
    ['HTTP 200 with empty results', { status: 200, body: { results: [] } }, /results/i],
  ];
  it.each(nhtsaFailures)('keeps both snapshots when one NHTSA vehicle returns %s', (_label, camryReply, reason) => {
    const { status, stderr } = run({ camryReply });
    expectPreviousFiles();
    expect.soft(status).toBe(1);
    expect.soft(stderr).toMatch(/NHTSA.*TOYOTA CAMRY 2019/);
    expect.soft(stderr).toMatch(reason);
  });

  const cpscFailures: [string, Reply, RegExp][] = [
    ['HTTP 500', { status: 500, body: {} }, /HTTP 500/],
    ['a non-array body', { status: 200, body: { message: 'maintenance' } }, /not an array/],
    ['an empty list', { status: 200, body: [] }, /\b0\b/],
    ['a truncated list', { status: 200, body: [crib] }, /\b1\b/],
    ['a list cut at 10,000', { status: 200, body: cpsc.slice(0, 10_000) }, /\b10000\b/],
    ['one unreadable notice', { status: 200, body: fullCpscList(crib, { RecallID: 102 }) }, /Title/],
  ];
  it.each(cpscFailures)('keeps both snapshots when CPSC returns %s', (_label, cpscReply, reason) => {
    const { status, stderr } = run({ cpscReply });
    expectPreviousFiles();
    expect.soft(status).toBe(1);
    expect.soft(stderr).toMatch(/CPSC/);
    expect.soft(stderr).toMatch(reason);
  });

  it('replaces both snapshots when every source is complete', () => {
    const { status, stderr } = run();
    expect(status, stderr).toBe(0);
    const [products, recalls] = filenames.map(name => JSON.parse(readFileSync(join(dataDir, name), 'utf8')));
    expect(products.records).toMatchObject([{ id: '101' }]);
    expect(recalls.records).toMatchObject([{ vehicleModel: 'F-150' }, { vehicleModel: 'CAMRY' }, { vehicleModel: 'CIVIC' }]);
    expect(products.fetchedAt).toEqual(recalls.fetchedAt);
  });

  it('keeps both snapshots when the second write fails partway', () => {
    const { status, stderr } = run({ writeFailure: 'error' });
    expect(status).toBe(1);
    expect(stderr).toContain('Simulated disk write failure');
    expectPreviousFiles();
  });

  it('keeps both snapshots when interrupted partway through the second write', () => {
    const { signal } = run({ writeFailure: 'interrupt' });
    expect(signal).toBe('SIGKILL');
    expectPreviousFiles();
  });
});
