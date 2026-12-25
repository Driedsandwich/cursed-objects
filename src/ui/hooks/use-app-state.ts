import { useState, useEffect, useCallback } from 'react';
import type { UserItem, RecallRecord } from '../../../src/core/types';
import {
  type AppState,
  type RoomAssignment,
  type Room,
  emptyState,
  loadState,
  saveState,
  clearState,
} from '../lib/storage';
import { loadSnapshot, type LoadedSnapshot } from '../lib/snapshot-loader';
import { mergeRecordLists } from '../../../src/core/coverage';

interface UseAppState {
  state: AppState;
  /** The committed copy as loaded on this visit; null while loading. */
  saved: LoadedSnapshot | null;
  addItem: (item: UserItem, room: Room) => void;
  addItems: (items: UserItem[], rooms: RoomAssignment[]) => void;
  exorcise: (itemId: string) => void;
  tickStep: (matchKey: string, stepId: string) => void;
  untickStep: (matchKey: string, stepId: string) => void;
  resetState: () => void;
  mergeRecords: (source: 'cpsc' | 'nhtsa', records: RecallRecord[]) => void;
}

const NO_RECORDS = { cpsc: [], nhtsa: [] };

export function useAppState(): UseAppState {
  const [state, setState] = useState<AppState>(() => ({
    ...(loadState() ?? emptyState()),
    // Recall data is never taken from an earlier visit: it may be old, partial or empty.
    snapshot: NO_RECORDS,
  }));
  const [saved, setSaved] = useState<LoadedSnapshot | null>(null);

  useEffect(() => {
    loadSnapshot().then(snapshot => {
      setSaved(snapshot);
      setState(prev => ({
        ...prev,
        snapshot: {
          // Live records may already have arrived; they are newer.
          cpsc: mergeRecordLists(snapshot.cpsc, prev.snapshot.cpsc),
          nhtsa: mergeRecordLists(snapshot.nhtsa, prev.snapshot.nhtsa),
          fetchedAt: snapshot.fetchedAt,
        },
      }));
    });
  }, []);

  // Persist on every state change
  useEffect(() => {
    saveState({ ...state, snapshot: NO_RECORDS });
  }, [state]);

  const addItem = useCallback((item: UserItem, room: Room) => {
    setState(prev => ({
      ...prev,
      items: [...prev.items, item],
      rooms: [...prev.rooms, { itemId: item.id, room }],
    }));
  }, []);

  const addItems = useCallback((items: UserItem[], rooms: RoomAssignment[]) => {
    setState(prev => ({
      ...prev,
      items: [...prev.items, ...items],
      rooms: [...prev.rooms, ...rooms],
    }));
  }, []);

  const exorcise = useCallback((itemId: string) => {
    setState(prev => ({
      ...prev,
      exorcised: prev.exorcised.includes(itemId)
        ? prev.exorcised
        : [...prev.exorcised, itemId],
    }));
  }, []);

  const tickStep = useCallback((matchKey: string, stepId: string) => {
    setState(prev => {
      const current = prev.tickedSteps[matchKey] ?? [];
      if (current.includes(stepId)) return prev;
      return {
        ...prev,
        tickedSteps: { ...prev.tickedSteps, [matchKey]: [...current, stepId] },
      };
    });
  }, []);

  const untickStep = useCallback((matchKey: string, stepId: string) => {
    setState(prev => {
      const current = prev.tickedSteps[matchKey] ?? [];
      return {
        ...prev,
        tickedSteps: {
          ...prev.tickedSteps,
          [matchKey]: current.filter(id => id !== stepId),
        },
      };
    });
  }, []);

  const resetState = useCallback(() => {
    clearState();
    // Keep the recall data; only the household is cleared.
    setState(prev => ({ ...emptyState(), snapshot: prev.snapshot }));
  }, []);

  const mergeRecords = useCallback((source: 'cpsc' | 'nhtsa', records: RecallRecord[]) => {
    setState(prev => ({
      ...prev,
      snapshot: {
        ...prev.snapshot,
        // Add to the saved notices, never replace them: a lookup covers only the current items.
        [source]: mergeRecordLists(prev.snapshot[source], records),
      },
    }));
  }, []);

  return { state, saved, addItem, addItems, exorcise, tickStep, untickStep, resetState, mergeRecords };
}
