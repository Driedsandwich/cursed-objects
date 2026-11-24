import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { normaliseCpsc } from '../../src/data/normalise-cpsc.js';
import { NormalisationError } from '../../src/data/errors.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const VALID_SEVERITIES = ['death', 'fire-burn', 'injury', 'other'];

function loadFixture(name: string): unknown {
  const p = join(__dirname, '..', 'fixtures', name);
  return JSON.parse(readFileSync(p, 'utf-8'));
}

describe('normaliseCpsc — contract tests (fixture)', () => {
  it('processes every record in cpsc_recall_productname_crib.json', () => {
    const records = loadFixture('cpsc_recall_productname_crib.json') as unknown[];
    expect(records.length).toBeGreaterThan(0);

    for (const raw of records) {
      const result = normaliseCpsc(raw);
      expect(typeof result.id).toBe('string');
      expect(result.id).not.toBe('');
      expect(typeof result.title).toBe('string');
      expect(result.title).not.toBe('');
      expect(typeof result.url).toBe('string');
      expect(result.url).not.toBe('');
      expect(typeof result.recallDate).toBe('string');
      expect(VALID_SEVERITIES).toContain(result.severity);
    }
  });
});

describe('normaliseCpsc — unit tests', () => {
  const baseRecord = {
    RecallID: 12345,
    RecallNumber: '24001',
    Title: 'Test Heater Recall',
    Description: '<p>Portable <b>space heater</b> recall</p>',
    URL: 'https://www.cpsc.gov/Recalls/2024/test',
    RecallDate: '2024-01-15T00:00:00',
    Hazards: [{ Name: 'Fire hazard', HazardType: '', HazardTypeID: '' }],
    Injuries: [],
    Products: [{ Name: 'Portable Space Heater', Model: '', Type: '', CategoryID: '', NumberOfUnits: '1000' }],
    Remedies: [{ Name: 'Stop using and return for a full refund.' }],
    RemedyOptions: [{ Option: 'Refund' }],
  };

  it('strips HTML from description', () => {
    const result = normaliseCpsc(baseRecord);
    expect(result.description).not.toContain('<p>');
    expect(result.description).not.toContain('<b>');
    expect(result.description).toContain('space heater');
  });

  it('Hazards empty → falls back to Injuries for severity', () => {
    const raw = {
      ...baseRecord,
      Hazards: [],
      Injuries: [{ Name: 'burn injuries reported' }],
    };
    const result = normaliseCpsc(raw);
    expect(result.severity).toBe('fire-burn');
  });

  it('URL absent → fallback URL from RecallNumber', () => {
    const raw = { ...baseRecord, URL: '' };
    const result = normaliseCpsc(raw);
    expect(result.url).toBe('https://www.cpsc.gov/Recalls/24001');
  });

  it('RemedyOptions absent → remedyOptions is []', () => {
    const { RemedyOptions: _, ...raw } = baseRecord;
    const result = normaliseCpsc(raw);
    expect(result.remedyOptions).toEqual([]);
  });

  it('Products[].Model empty string → excluded from modelNumbers', () => {
    const result = normaliseCpsc(baseRecord);
    expect(result.modelNumbers).toEqual([]);
  });

  it('Products[].Model non-empty → included in modelNumbers', () => {
    const raw = {
      ...baseRecord,
      Products: [{ Name: 'Heater', Model: 'XYZ-100', Type: '', CategoryID: '', NumberOfUnits: '1' }],
    };
    const result = normaliseCpsc(raw);
    expect(result.modelNumbers).toContain('XYZ-100');
  });

  it('missing RecallID → throws NormalisationError', () => {
    const { RecallID: _, ...raw } = baseRecord;
    expect(() => normaliseCpsc(raw)).toThrow(NormalisationError);
  });

  it('missing Title → throws NormalisationError', () => {
    const raw = { ...baseRecord, Title: '' };
    expect(() => normaliseCpsc(raw)).toThrow(NormalisationError);
  });

  it('missing RecallNumber → throws NormalisationError', () => {
    const { RecallNumber: _, ...raw } = baseRecord;
    expect(() => normaliseCpsc(raw)).toThrow(NormalisationError);
  });

  it('source is always cpsc', () => {
    const result = normaliseCpsc(baseRecord);
    expect(result.source).toBe('cpsc');
  });
});
