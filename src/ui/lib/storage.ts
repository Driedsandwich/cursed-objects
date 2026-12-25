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
  /** Handled notices, as "<item id>:<recall id>". */
  exorcised: string[];
  tickedSteps: Record<string, string[]>;
  /** Notices found by live lookups. The committed copy is loaded on every visit and never stored here. */
  live: RecallRecord[];
  liveStatus: LiveStatus;
}

const STORAGE_KEY = 'cursed-objects-v1';

export function emptyState(): AppState {
  return {
    items: [],
    rooms: [],
    exorcised: [],
    tickedSteps: {},
    live: [],
    liveStatus: 'idle',
  };
}

export function loadState(): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const { items, rooms, exorcised, tickedSteps, live, liveStatus } = { ...emptyState(), ...(JSON.parse(raw) as Partial<AppState>) };
    return { items, rooms, exorcised, tickedSteps, live, liveStatus };
  } catch {
    return null;
  }
}

export function saveState(state: AppState): void {
  // If the notices do not fit, keep at least the household.
  for (const candidate of [state, { ...state, live: [] }]) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(candidate));
      return;
    } catch {
      // quota exceeded or private browsing
    }
  }
}

export function clearState(): void {
  localStorage.removeItem(STORAGE_KEY);
}
