import React from 'react';
import type { UserItem } from '../../../../src/core/types';

interface ExorcisedListProps {
  exorcised: string[];
  items: UserItem[];
}

export function ExorcisedList({ exorcised, items }: ExorcisedListProps) {
  if (exorcised.length === 0) return null;

  const exorcisedItems = items.filter(item => exorcised.includes(item.id));

  return (
    <section className="exorcised-list" aria-label="Exorcised items">
      <h2 className="exorcised-list__heading">Exorcised</h2>
      <ul className="exorcised-list__items">
        {exorcisedItems.map(item => (
          <li key={item.id} className="exorcised-list__item">
            <span className="exorcised-list__checkmark" aria-hidden="true">✓</span>
            {item.name}
          </li>
        ))}
      </ul>
    </section>
  );
}
