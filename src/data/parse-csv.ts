import type { UserItem } from '../core/types.js';

function unquote(value: string): string {
  const trimmed = value.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

export function parseCsv(csvText: string): UserItem[] {
  const normalised = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalised.split('\n');

  if (lines.length === 0) return [];

  const header = lines[0];
  const cols = header.split(',').map(c => unquote(c));
  const itemNameIdx = cols.indexOf('item_name');

  if (itemNameIdx === -1) return [];

  const items: UserItem[] = [];
  let counter = 0;

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() === '') continue;

    const fields = line.split(',');
    const rawName = fields[itemNameIdx] !== undefined ? unquote(fields[itemNameIdx]) : '';
    if (rawName === '') continue;

    items.push({
      id: String(counter++),
      name: rawName,
      category: 'general',
    });
  }

  return items;
}
