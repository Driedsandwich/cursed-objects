import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { normaliseNhtsa, normaliseNhtsaEnvelope } from '../../src/data/normalise-nhtsa.js';
import { NormalisationError } from '../../src/data/errors.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const VALID_SEVERITIES = ['death', 'fire-burn', 'injury', 'other'];

function loadFixture(name: string): unknown {
  const p = join(__dirname, '..', 'fixtures', name);
  return JSON.parse(readFileSync(p, 'utf-8'));
}

describe('normaliseNhtsaEnvelope — contract tests (fixture)', () => {
  it('returns 8 records for nhtsa_recallsByVehicle_sample.json', () => {
    const envelope = loadFixture('nhtsa_recallsByVehicle_sample.json');
    const records = normaliseNhtsaEnvelope(envelope);
    expect(records).toHaveLength(8);
  });

  it('all required fields are non-undefined on every record', () => {
    const envelope = loadFixture('nhtsa_recallsByVehicle_sample.json');
    const records = normaliseNhtsaEnvelope(envelope);

    for (const r of records) {
      expect(typeof r.id).toBe('string');
      expect(r.id).not.toBe('');
      expect(r.source).toBe('nhtsa');
      expect(typeof r.title).toBe('string');
      expect(r.title).not.toBe('');
      expect(typeof r.description).toBe('string');
      expect(typeof r.url).toBe('string');
      expect(r.url).not.toBe('');
    }
  });

  it('all severity values are valid', () => {
    const envelope = loadFixture('nhtsa_recallsByVehicle_sample.json');
    const records = normaliseNhtsaEnvelope(envelope);
    for (const r of records) {
      expect(VALID_SEVERITIES).toContain(r.severity);
    }
  });

  it('all recallDate values match YYYY-MM-DD', () => {
    const envelope = loadFixture('nhtsa_recallsByVehicle_sample.json');
    const records = normaliseNhtsaEnvelope(envelope);
    for (const r of records) {
      expect(r.recallDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});

describe('normaliseNhtsa — unit tests', () => {
  const baseRecord = {
    NHTSACampaignNumber: '18V661000',
    NHTSAActionNumber: 'EA15001',
    ReportReceivedDate: '27/09/2018',
    Component: 'AIR BAGS:FRONTAL:PASSENGER SIDE',
    Summary: 'Recall summary text',
    Consequence: 'Sharp metal fragments resulting in serious injury or death.',
    Remedy: 'Dealers will replace the inflator.',
    Notes: 'Contact NHTSA hotline',
    Make: 'HONDA',
    Model: 'ACCORD',
    ModelYear: '2012',
    parkIt: false,
    parkOutSide: false,
    overTheAirUpdate: false,
    Manufacturer: 'Honda (American Honda Motor Co.)',
  };

  it('converts DD/MM/YYYY date to YYYY-MM-DD', () => {
    const r = normaliseNhtsa(baseRecord);
    expect(r.recallDate).toBe('2018-09-27');
  });

  it('NHTSAActionNumber absent → normalisation succeeds', () => {
    const { NHTSAActionNumber: _, ...raw } = baseRecord;
    expect(() => normaliseNhtsa(raw)).not.toThrow();
  });

  it('missing NHTSACampaignNumber → throws NormalisationError', () => {
    const { NHTSACampaignNumber: _, ...raw } = baseRecord;
    expect(() => normaliseNhtsa(raw)).toThrow(NormalisationError);
  });

  it('missing Make → throws NormalisationError', () => {
    const raw = { ...baseRecord, Make: '' };
    expect(() => normaliseNhtsa(raw)).toThrow(NormalisationError);
  });

  it('missing Model → throws NormalisationError', () => {
    const raw = { ...baseRecord, Model: '' };
    expect(() => normaliseNhtsa(raw)).toThrow(NormalisationError);
  });

  it('missing ModelYear → throws NormalisationError', () => {
    const raw = { ...baseRecord, ModelYear: '' };
    expect(() => normaliseNhtsa(raw)).toThrow(NormalisationError);
  });

  it('missing Component → throws NormalisationError', () => {
    const raw = { ...baseRecord, Component: '' };
    expect(() => normaliseNhtsa(raw)).toThrow(NormalisationError);
  });

  it('URL constructed correctly with encodeURIComponent', () => {
    const r = normaliseNhtsa(baseRecord);
    expect(r.url).toBe(
      `https://www.nhtsa.gov/vehicle/${encodeURIComponent('HONDA')}/${encodeURIComponent('ACCORD')}/${encodeURIComponent('2012')}/recalls`,
    );
  });

  it('source is nhtsa', () => {
    const r = normaliseNhtsa(baseRecord);
    expect(r.source).toBe('nhtsa');
  });

  it('remedyOptions is always []', () => {
    const r = normaliseNhtsa(baseRecord);
    expect(r.remedyOptions).toEqual([]);
  });
});

describe('normaliseNhtsaEnvelope — edge cases', () => {
  it('empty results array → returns []', () => {
    const result = normaliseNhtsaEnvelope({ Count: 0, Message: 'No results', results: [] });
    expect(result).toEqual([]);
  });
});
