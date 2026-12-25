import type { UserItem, RecallRecord } from '../../../src/core/types';

export type Room = 'Nursery' | 'Bedroom' | 'Living Room' | 'Kitchen' | 'Garage';

export interface RoomAssignment {
  itemId: string;
  room: Room;
}

export type LiveStatus = 'idle' | 'loading' | 'ok' | 'partial' | 'error' | 'none';

export interface AppState {
  items: UserItem[];
  rooms: RoomAssignment[];
  exorcised: string[];
  tickedSteps: Record<string, string[]>;
  snapshot: {
    cpsc: RecallRecord[];
    nhtsa: RecallRecord[];
    fetchedAt?: string;
  };
  liveStatus: LiveStatus;
}

const STORAGE_KEY = 'cursed-objects-v1';

export function emptyState(): AppState {
  return {
    items: [],
    rooms: [],
    exorcised: [],
    tickedSteps: {},
    snapshot: { cpsc: [], nhtsa: [] },
    liveStatus: 'idle',
  };
}

export function loadState(): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AppState;
  } catch {
    return null;
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // quota exceeded or private browsing — silently ignore
  }
}

export function clearState(): void {
  localStorage.removeItem(STORAGE_KEY);
}
