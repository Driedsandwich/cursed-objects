import React from 'react';
import type { UserItem } from '../../../src/core/types';
import type { Coverage } from '../../../src/core/coverage';
import { CPSC_RECALLS_URL, NHTSA_RECALLS_URL } from '../lib/official-pages';

export interface UncoveredItem {
  item: UserItem;
  coverage: Coverage;
}

const TEXT: Record<Coverage, { label: string; text: string; href: string; link: string }> = {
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
    text: 'NHTSA returned no recall under exactly this make, model and year. That also happens when the spelling differs (F150 for F-150), so search by VIN on the official page.',
    href: NHTSA_RECALLS_URL, link: 'Check at NHTSA',
  },
  'maybe-vehicle': {
    label: 'Not checked as a vehicle',
    text: 'If this is a car or truck, it was not compared with any vehicle recall. Add it with the vehicle form, or search by VIN on the official NHTSA page.',
    href: NHTSA_RECALLS_URL, link: 'Check at NHTSA',
  },
  'item-partly': {
    label: 'Only partly checked',
    text: 'The saved copy does not cover this kind of product. The notice shown may be about something else, and others may be missing. Press “Check live data”, or search the official CPSC page.',
    href: CPSC_RECALLS_URL, link: 'Check at CPSC',
  },
  'item-outside': {
    label: 'Not checked',
    text: 'The saved copy does not cover this kind of product. Press “Check live data”, or search the official CPSC page.',
    href: CPSC_RECALLS_URL, link: 'Check at CPSC',
  },
  'no-match': {
    label: 'Nothing found',
    text: 'No notice this page holds matched this name. That does not mean the product is safe. Try the plain product name (“crib”), or search the official CPSC page by brand and model.',
    href: CPSC_RECALLS_URL, link: 'Check at CPSC',
  },
};

export function CoverageList({ items }: { items: UncoveredItem[] }) {
  if (items.length === 0) return null;
  return (
    <section className="coverage" aria-label="Not checked or nothing found">
      <h2 className="coverage__heading">Not checked, or nothing found</h2>
      <ul className="coverage__items">
        {items.map(({ item, coverage }) => {
          const { label, text, href, link } = coverage === 'not-loaded' && item.category === 'vehicle'
            ? { ...TEXT['not-loaded'], href: NHTSA_RECALLS_URL, link: 'Check at NHTSA' }
            : TEXT[coverage];
          return (
            <li key={item.id} className="coverage__item">
              <span className="coverage__name">{item.name}</span>
              <span className="badge badge--coverage">{label}</span>
              <p className="coverage__text">
                {text}{' '}
                <a href={href} target="_blank" rel="noopener noreferrer">{link} ↗</a>
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
