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
    const stored = JSON.parse(raw) as Partial<AppState> & { snapshot?: { cpsc?: RecallRecord[]; nhtsa?: RecallRecord[] } };
    const { items, rooms, exorcised, tickedSteps, live, liveStatus } = { ...emptyState(), ...stored };
    // Earlier versions kept live notices inside `snapshot`. The next save drops what the saved copy has.
    const earlier = [...(stored.snapshot?.cpsc ?? []), ...(stored.snapshot?.nhtsa ?? [])];
    return { items, rooms, exorcised, tickedSteps, live: [...earlier, ...live], liveStatus };
  } catch {
    return null;
  }
}

/** What the browser kept: everything, only the household (no live notices), or nothing. */
export type Kept = 'all' | 'household' | 'nothing';

export function saveState(state: AppState): Kept {
  // If the notices do not fit, keep at least the household.
  const attempts: [Kept, AppState][] = [['all', state], ['household', { ...state, live: [] }]];
  for (const [kept, candidate] of attempts) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(candidate));
      return kept;
    } catch {
      // quota exceeded or private browsing
    }
  }
  return 'nothing';
}

export function clearState(): void {
  localStorage.removeItem(STORAGE_KEY);
}
