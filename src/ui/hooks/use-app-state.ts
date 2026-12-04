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
import { loadSnapshot } from '../lib/snapshot-loader';

interface UseAppState {
  state: AppState;
  addItem: (item: UserItem, room: Room) => void;
  addItems: (items: UserItem[], rooms: RoomAssignment[]) => void;
  exorcise: (itemId: string) => void;
  tickStep: (matchKey: string, stepId: string) => void;
  untickStep: (matchKey: string, stepId: string) => void;
  resetState: () => void;
  mergeRecords: (source: 'cpsc' | 'nhtsa', records: RecallRecord[]) => void;
}

export function useAppState(): UseAppState {
  const [state, setState] = useState<AppState>(() => loadState() ?? emptyState());

  // Load snapshot on first mount if snapshot is empty
  useEffect(() => {
    if (state.snapshot.cpsc.length === 0 && state.snapshot.nhtsa.length === 0) {
      loadSnapshot().then(snapshot => {
        setState(prev => {
          const next: AppState = {
            ...prev,
            snapshot: {
              cpsc: snapshot.cpsc,
              nhtsa: snapshot.nhtsa,
              fetchedAt: snapshot.fetchedAt,
            },
          };
          saveState(next);
          return next;
        });
      });
    }
  }, []);

  // Persist on every state change
  useEffect(() => {
    saveState(state);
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
    setState(emptyState());
  }, []);

  const mergeRecords = useCallback((source: 'cpsc' | 'nhtsa', records: RecallRecord[]) => {
    setState(prev => ({
      ...prev,
      snapshot: {
        ...prev.snapshot,
        [source]: records,
      },
    }));
  }, []);

  return { state, addItem, addItems, exorcise, tickStep, untickStep, resetState, mergeRecords };
}
