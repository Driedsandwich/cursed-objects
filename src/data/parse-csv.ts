import type { UserItem } from '../core/types.js';

/**
 * Split CSV text into rows. A quoted field may hold commas, line breaks and doubled quotes.
 * null when a quote never closes, or closes in the middle of a field.
 */
function readRows(text: string, quotes: boolean): string[][] | null {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  function endField() { row.push(field.trim()); field = ''; }
  function endRow() { endField(); rows.push(row); row = []; }

  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') { field += '"'; i++; }
      else if (/^[^\S\n]*(,|\n|$)/.test(text.slice(i + 1, i + 50))) quoted = false;
      else return null;
    } else if (quotes && c === '"' && field.trim() === '') { quoted = true; field = ''; }
    else if (c === ',') endField();
    else if (c === '\n') endRow();
    else field += c;
  }
  if (quoted) return null;
  if (field !== '' || row.length > 0) endRow();
  return rows;
}

/** A stray quote would swallow the rows after it, so such a file is read line by line instead. */
const readPlain = (text: string): string[][] =>
  (readRows(text, false) ?? []).map(row => row.map(field => field.replace(/^"|"$/g, '')));

/** The items in the file, and how many rows had no name and were left out. */
export function readCsv(csvText: string): { items: UserItem[]; skipped: number } {
  const text = csvText.replace(/\r\n?/g, '\n');
  const nameColumn = (all: string[][]) => (all[0] ?? []).indexOf('item_name');
  const quotedRows = readRows(text, true);
  // A name that holds both a line break and a comma is not a name but the rows a stray quote swallowed.
  const broken = quotedRows === null || quotedRows.some(row => /\n.*,|,.*\n/s.test(row[nameColumn(quotedRows)] ?? ''));
  const all = broken ? readPlain(text) : quotedRows;
  const itemNameIdx = nameColumn(all);
  const rows = all.slice(1);
  if (itemNameIdx === -1) return { items: [], skipped: 0 };

  const filled = rows.filter(row => row.some(field => field !== ''));
  const names = filled.map(row => row[itemNameIdx] ?? '').filter(name => name !== '');
  return {
    items: names.map((name, i) => ({ id: String(i), name, category: 'general' })),
    skipped: filled.length - names.length,
  };
}

export function parseCsv(csvText: string): UserItem[] {
  return readCsv(csvText).items;
}
