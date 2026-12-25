import { describe, it, expect } from 'vitest';
import { parseCsv, readCsv } from '../../src/data/parse-csv.js';

describe('parseCsv — unit tests', () => {
  it('parses standard CSV correctly', () => {
    const csv = 'order_date,item_name,quantity\n2024-01-01,portable space heater,1\n2024-01-02,rear-facing infant seat,2';
    const items = parseCsv(csv);
    expect(items).toHaveLength(2);
    expect(items[0]!.name).toBe('portable space heater');
    expect(items[1]!.name).toBe('rear-facing infant seat');
    expect(items[0]!.category).toBe('general');
  });

  it('ignores extra columns', () => {
    const csv = 'order_date,item_name,quantity,price,notes\n2024-01-01,portable heater,1,29.99,gift';
    const items = parseCsv(csv);
    expect(items).toHaveLength(1);
    expect(items[0]!.name).toBe('portable heater');
  });

  it('skips rows with empty item_name', () => {
    const csv = 'order_date,item_name,quantity\n2024-01-01,,1\n2024-01-02,space heater,1';
    const items = parseCsv(csv);
    expect(items).toHaveLength(1);
    expect(items[0]!.name).toBe('space heater');
  });

  it('returns [] for header-only CSV', () => {
    const csv = 'order_date,item_name,quantity';
    const items = parseCsv(csv);
    expect(items).toEqual([]);
  });

  it('returns [] for empty string', () => {
    const items = parseCsv('');
    expect(items).toEqual([]);
  });

  it('handles Windows line endings (CRLF)', () => {
    const csv = 'order_date,item_name,quantity\r\n2024-01-01,portable heater,1\r\n2024-01-02,baby monitor,2';
    const items = parseCsv(csv);
    expect(items).toHaveLength(2);
    expect(items[0]!.name).toBe('portable heater');
    expect(items[1]!.name).toBe('baby monitor');
  });

  it('strips surrounding double-quotes from field values', () => {
    const csv = 'order_date,item_name,quantity\n"2024-01-01","portable space heater","1"';
    const items = parseCsv(csv);
    expect(items[0]!.name).toBe('portable space heater');
  });

  it('keeps commas, doubled quotes and line breaks inside a quoted field', () => {
    const csv = 'id,item_name\n"1,2","Crib, white"\n3,"5"" shelf"\n4,"two\nlines"\n5,5" pipe';
    expect(parseCsv(csv).map(i => i.name)).toEqual(['Crib, white', '5" shelf', 'two\nlines', '5" pipe']);
  });

  it('counts the rows it leaves out', () => {
    expect(readCsv('id,item_name\n1,\n2,crib\n\n').skipped).toBe(1);
  });

  it('assigns unique generated IDs', () => {
    const csv = 'order_date,item_name,quantity\n2024-01-01,heater,1\n2024-01-02,lamp,1';
    const items = parseCsv(csv);
    expect(items[0]!.id).not.toBe(items[1]!.id);
  });
});
