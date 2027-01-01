import { useState, useEffect, useCallback, useMemo } from 'react';
import type { UserItem, RecallRecord } from '../../../src/core/types';
import {
  type AppState,
  type Kept,
  type RoomAssignment,
  type Room,
  emptyState,
  loadState,
  saveState,
  clearState,
} from '../lib/storage';
import { loadSnapshot, type LoadedSnapshot } from '../lib/snapshot-loader';
import { mergeRecordLists, recordKey } from '../../../src/core/coverage';
import { matchAll } from './use-matches';

interface UseAppState {
  state: AppState;
  /** The committed copy as loaded on this visit; null while loading. */
  saved: LoadedSnapshot | null;
  /** The committed copy plus everything live lookups found. */
  records: RecallRecord[];
  /** What the browser stored at the last change. */
  kept: Kept;
  addItem: (item: UserItem, room: Room) => void;
  addItems: (items: UserItem[], rooms: RoomAssignment[]) => void;
  exorcise: (matchKey: string) => void;
  tickStep: (matchKey: string, stepId: string) => void;
  untickStep: (matchKey: string, stepId: string) => void;
  resetState: () => void;
  mergeRecords: (records: RecallRecord[]) => void;
}

export function useAppState(): UseAppState {
  const [state, setState] = useState<AppState>(() => loadState() ?? emptyState());
  const [saved, setSaved] = useState<LoadedSnapshot | null>(null);
  const [kept, setKept] = useState<Kept>('all');

  useEffect(() => {
    loadSnapshot().then(setSaved);
  }, []);

  // Live notices are added to the saved ones, never put in their place. For the same notice the
  // later text is shown: a copy saved after the lookup is newer than what the browser kept.
  const savedIsNewer = (saved?.fetchedAt ?? '') > state.liveAt;
  const records = useMemo(() => {
    const copy = [...(saved?.cpsc ?? []), ...(saved?.nhtsa ?? [])];
    return savedIsNewer ? mergeRecordLists(state.live, copy) : mergeRecordLists(copy, state.live);
  }, [saved, state.live, savedIsNewer]);

  // Of the live notices, store only those an item needs on the next visit: the ones the saved copy
  // lacks, and the ones it holds with other words (CPSC extends a notice under the same number).
  const liveToStore = useMemo(() => {
    if (saved === null) return state.live;
    const inSaved = new Map([...saved.cpsc, ...saved.nhtsa].map(r => [recordKey(r), JSON.stringify(r)]));
    const extra = state.live.filter(r => inSaved.get(recordKey(r)) !== JSON.stringify(r));
    // A newer copy supersedes the live text on this visit. Keep the live matches as a fallback
    // without turning the newer copy's titles into product names for the next visit. Product names
    // the newer copy added are kept: an item may match only those.
    if (savedIsNewer) {
      const savedNames = new Map(saved.cpsc.map(r => [recordKey(r), r.productNames ?? []]));
      const named = extra.map(r => {
        const names = [...new Set([...(r.productNames ?? []), ...(savedNames.get(recordKey(r)) ?? [])])];
        return names.length === (r.productNames ?? []).length ? r : { ...r, productNames: names };
      });
      return [...new Set(matchAll(state.items, named).map(m => m.recall))];
    }
    const extraKeys = new Set(extra.map(recordKey));
    const candidates = records.filter(r => extraKeys.has(recordKey(r)));
    const matches = new Map(matchAll(state.items, candidates).map(m => [recordKey(m.recall), m.recall]));
    return extra.flatMap(r => {
      const match = matches.get(recordKey(r));
      if (match === undefined) return [];
      // Keep the names that matched even when the saved copy is unavailable next time.
      // The live text must keep its own date and content.
      return r.source === 'cpsc' && match !== r ? mergeRecordLists([match], [r]) : [r];
    });
  }, [saved, state.live, state.items, records, savedIsNewer]);

  // Persist on every state change
  useEffect(() => {
    setKept(saveState({ ...state, live: liveToStore }));
  }, [state, liveToStore]);

  const addItem = useCallback((item: UserItem, room: Room) => {
    setState(prev => ({
      ...prev,
      items: [...prev.items, item],
      rooms: [...prev.rooms, { itemId: item.id, room }],
    }));
  }, []);

  const addItems = useCallback((items: UserItem[], rooms: RoomAssignment[]) => {
    setState(prev => {
      // Loading the demo home twice must not add the same item twice.
      const known = new Set(prev.items.map(i => i.id));
      return {
        ...prev,
        items: [...prev.items, ...items.filter(i => !known.has(i.id))],
        rooms: [...prev.rooms, ...rooms.filter(r => !known.has(r.itemId))],
      };
    });
  }, []);

  const exorcise = useCallback((matchKey: string) => {
    setState(prev => ({
      ...prev,
      exorcised: prev.exorcised.includes(matchKey)
        ? prev.exorcised
        : [...prev.exorcised, matchKey],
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
    // Only the household and its live lookups are cleared; the saved copy stays loaded.
    setState(emptyState());
  }, []);

  const mergeRecords = useCallback((found: RecallRecord[]) => {
    setState(prev => ({ ...prev, live: mergeRecordLists(prev.live, found), liveAt: new Date().toISOString() }));
  }, []);

  return { state, saved, records, kept, addItem, addItems, exorcise, tickStep, untickStep, resetState, mergeRecords };
}
