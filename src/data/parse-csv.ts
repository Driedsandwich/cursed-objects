import type { UserItem } from '../core/types.js';

/** Split CSV text into rows. A quoted field may hold commas, line breaks and doubled quotes. */
function readRows(text: string): string[][] {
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
      else quoted = false;
    } else if (c === '"' && field.trim() === '') { quoted = true; field = ''; }
    else if (c === ',') endField();
    else if (c === '\n') endRow();
    else field += c;
  }
  if (field !== '' || row.length > 0) endRow();
  return rows;
}

/** The items in the file, and how many rows had no name and were left out. */
export function readCsv(csvText: string): { items: UserItem[]; skipped: number } {
  const [header = [], ...rows] = readRows(csvText.replace(/\r\n?/g, '\n'));
  const itemNameIdx = header.indexOf('item_name');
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
