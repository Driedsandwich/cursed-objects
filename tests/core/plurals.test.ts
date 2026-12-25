import { describe, it, expect } from 'vitest';
import type { RecallRecord } from '../../src/core/types';
import { matchCpsc } from '../../src/core/match-cpsc';

describe('singular and plural', () => {
  it.each([['hoodie', 'Hoodies'], ['kitchen knife', 'Knives'], ['bookshelf', 'Bookshelves'], ['battery', 'Batteries'], ['oven glove', 'Gloves'], ['stove', 'Stoves'], ['toothbrush', 'Toothbrushes']])('%s matches %s', (typed, noticed) => {
    const recall = { id: 'r', source: 'cpsc', title: `Acme Recalls ${noticed}`, url: 'https://www.cpsc.gov/', severity: 'other', productNames: [] } as unknown as RecallRecord;
    const names = (n: string) => matchCpsc([{ id: 'i', name: n, category: 'general' }], [recall]).length;
    expect([names(typed), names('lamp')]).toEqual([1, 0]);
  });
});
