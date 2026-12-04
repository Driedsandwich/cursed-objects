import type { Room } from './storage';

export interface RoomPosition {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const ROOM_POSITIONS: Record<Room, RoomPosition> = {
  Nursery:      { x: 0,   y: 0,   width: 200, height: 280 },
  Bedroom:      { x: 200, y: 0,   width: 250, height: 280 },
  'Living Room': { x: 0,   y: 280, width: 320, height: 320 },
  Kitchen:      { x: 320, y: 280, width: 250, height: 320 },
  Garage:       { x: 570, y: 280, width: 330, height: 320 },
};
