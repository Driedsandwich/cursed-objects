import React from 'react';
import type { UserItem } from '../../../src/core/types';
import type { Coverage } from '../../../src/core/coverage';
import { CPSC_RECALLS_URL, NHTSA_RECALLS_URL } from '../lib/official-pages';

export interface UncoveredItem {
  item: UserItem;
  coverage: Coverage;
}

/** Said for every typed name: the page cannot tell which of them are cars, car seats, food or medicine. */
const NOT_A_PRODUCT_CHECK = {
  text: 'Food, medicine and cosmetics are not in this data. A car, a car part or a child car seat was not checked:',
  href: NHTSA_RECALLS_URL, link: 'Check at NHTSA',
};

interface Note { label: string; text: string; href: string; link: string; also?: { text: string; href: string; link: string } }

const TEXT: Record<Coverage, Note> = {
  'car-seat': {
    label: 'Not checked',
    text: 'This page cannot check child car seats. On the official NHTSA page, choose “Car Seat” and search by brand or model.',
    href: NHTSA_RECALLS_URL, link: 'Check at NHTSA',
  },
  'not-loaded': {
    label: 'Not checked',
    text: 'The recall data did not load, so this was not compared with anything. Reload the page, or use the official pages.',
    href: CPSC_RECALLS_URL, link: 'Check at CPSC',
  },
  'vehicle-outside': {
    label: 'Not checked',
    text: 'This vehicle is not in the saved copy. Press “Check live data”, or search by VIN on the official NHTSA page.',
    href: NHTSA_RECALLS_URL, link: 'Check at NHTSA',
  },
  'vehicle-empty-answer': {
    label: 'Not confirmed',
    text: 'No NHTSA notice came back under exactly this make, model and year. That also happens when NHTSA writes the model another way (F-150 for F150), so search by VIN on the official page.',
    href: NHTSA_RECALLS_URL, link: 'Check at NHTSA',
  },
  'maybe-vehicle': {
    label: 'Not checked as a vehicle',
    text: 'If this is a car or truck, it was not compared with any vehicle recall. Add it with the vehicle form, or search by VIN on the official NHTSA page.',
    href: NHTSA_RECALLS_URL, link: 'Check at NHTSA',
    also: { text: 'If it is something else, search the official CPSC page.', href: CPSC_RECALLS_URL, link: 'Check at CPSC' },
  },
  'item-partly': {
    label: 'Only partly checked',
    text: 'The saved copy may not cover this kind of product. The notice shown may be about something else, and others may be missing. Press “Check live data”, or search the official CPSC page.',
    href: CPSC_RECALLS_URL, link: 'Check at CPSC', also: NOT_A_PRODUCT_CHECK,
  },
  'item-outside': {
    label: 'Not checked',
    text: 'The saved copy does not cover this kind of product. Press “Check live data”, or search the official CPSC page.',
    href: CPSC_RECALLS_URL, link: 'Check at CPSC', also: NOT_A_PRODUCT_CHECK,
  },
  'product-only': {
    label: 'Checked as a product only',
    text: 'Compared by name with the CPSC product notices this page holds. The notice shown may be about something else, and others may be missing.',
    href: CPSC_RECALLS_URL, link: 'Check at CPSC', also: NOT_A_PRODUCT_CHECK,
  },
  'no-match': {
    label: 'No product notice matched',
    text: 'No notice this page holds matched this name. That does not mean the product is safe. Try the plain product name (“crib”), or search the official CPSC page by brand and model.',
    href: CPSC_RECALLS_URL, link: 'Check at CPSC', also: NOT_A_PRODUCT_CHECK,
  },
};

export function CoverageList({ items }: { items: UncoveredItem[] }) {
  if (items.length === 0) return null;
  // Items that get the same note share one entry, so the list stays short enough to read.
  const groups = new Map<string, { note: Note; items: UserItem[] }>();
  for (const { item, coverage } of items) {
    const forNhtsa = coverage === 'not-loaded' && item.category === 'vehicle';
    const note = forNhtsa ? { ...TEXT[coverage], href: NHTSA_RECALLS_URL, link: 'Check at NHTSA' } : TEXT[coverage];
    const key = `${coverage}|${note.href}`;
    groups.set(key, { note, items: [...(groups.get(key)?.items ?? []), item] });
  }
  return (
    <section className="coverage" aria-label="What this page did not check">
      <h2 className="coverage__heading">What this page did not check</h2>
      <ul className="coverage__items">
        {[...groups].map(([key, { note: { label, text, href, link, also }, items: named }]) => (
          <li key={key} className="coverage__item">
            <span className="badge badge--coverage">{label}</span>{' '}
            {named.map((item, i) => (
              <React.Fragment key={item.id}>
                {i > 0 && ', '}
                <span className="coverage__name">{item.name}</span>
                {item.category === 'car-seat' && (
                  <> (<span>Manufacture date: {item.manufactureDate
                    ? <time dateTime={item.manufactureDate}>{item.manufactureDate}</time>
                    : 'Not recorded'}</span>)</>
                )}
              </React.Fragment>
            ))}
            <p className="coverage__text">
              {text}{' '}
              <a href={href} target="_blank" rel="noopener noreferrer">{link} ↗</a>
              {also !== undefined && (
                <>{' '}{also.text}{' '}<a href={also.href} target="_blank" rel="noopener noreferrer">{also.link} ↗</a></>
              )}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
