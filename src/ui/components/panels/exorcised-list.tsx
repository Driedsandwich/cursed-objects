import React from 'react';
import type { UserItem } from '../../../../src/core/types';

interface ExorcisedListProps {
  /** Handled notices, as made by matchKey: "<item id>:…". */
  exorcised: string[];
  items: UserItem[];
  /** Notices still open, per item id. */
  openCounts?: Record<string, number>;
}

const notices = (n: number) => `${n} ${n === 1 ? 'notice' : 'notices'}`;

export function ExorcisedList({ exorcised, items, openCounts = {} }: ExorcisedListProps) {
  const rows = items
    .map(item => ({ item, handled: exorcised.filter(key => key.startsWith(`${item.id}:`)).length, open: openCounts[item.id] ?? 0 }))
    .filter(row => row.handled > 0);
  if (rows.length === 0) return null;

  return (
    <section className="exorcised-list" aria-label="Exorcised notices">
      <h2 className="exorcised-list__heading">Exorcised</h2>
      <ul className="exorcised-list__items">
        {rows.map(({ item, handled, open }) => (
          <li key={item.id} className="exorcised-list__item">
            <span className="exorcised-list__checkmark" aria-hidden="true">✓</span>
            <span>{item.name}: {notices(handled)} handled{open > 0 && <strong>, {open} still open</strong>}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
