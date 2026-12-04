import { describe, it, expect, beforeEach, afterEach } from 'vitest';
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
      exorcised: ['1'],
      tickedSteps: { '1:r1': ['step-0', 'step-1'] },
      snapshot: { cpsc: [], nhtsa: [], fetchedAt: '2025-01-01T00:00:00Z' },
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

  it('loadState returns null after corrupt JSON', () => {
    localStorage.setItem('cursed-objects-v1', 'not valid json{{{');
    expect(loadState()).toBeNull();
  });
});
