import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { loadState, saveState, emptyState } from '../../src/ui/lib/storage';
import type { AppState } from '../../src/ui/lib/storage';

// jsdom provides localStorage

describe('storage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('loadState returns null when localStorage is empty', () => {
    expect(loadState()).toBeNull();
  });

  it('round-trips AppState through save/load', () => {
    const state: AppState = {
      items: [{ id: '1', name: 'test lamp', category: 'general' }],
      rooms: [{ itemId: '1', room: 'Bedroom' }],
      exorcised: ['1:r1'],
      tickedSteps: { '1:r1': ['step-0', 'step-1'] },
      live: [],
      liveAt: '2026-12-25T00:00:00.000Z',
      liveStatus: 'ok',
    };
    saveState(state);
    const loaded = loadState();
    expect(loaded).toEqual(state);
  });

  it('round-trips empty state', () => {
    const state = emptyState();
    saveState(state);
    const loaded = loadState();
    expect(loaded).toEqual(state);
  });

  it('keeps the household when the live notices do not fit', () => {
    const real = Storage.prototype.setItem;
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k, v) {
      if (v.includes('TOO BIG')) throw new DOMException('full', 'QuotaExceededError');
      real.call(this, k, v);
    });
    const items = [{ id: '1', name: 'crib', category: 'general' as const }];
    expect(saveState({ ...emptyState(), items, live: [{ id: 'x', source: 'cpsc', title: 'TOO BIG' } as never] })).toBe('household');
    full.mockRestore();
    expect(loadState()).toMatchObject({ items, live: [] });
  });

  it('loadState returns null after corrupt JSON', () => {
    localStorage.setItem('cursed-objects-v1', 'not valid json{{{');
    expect(loadState()).toBeNull();
  });
});
