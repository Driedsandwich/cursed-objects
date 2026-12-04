import type { UserItem } from '../../../src/core/types';
import type { Room, RoomAssignment } from './storage';

export type DemoItem = UserItem & { room: Room };

export const DEMO_ITEMS: DemoItem[] = [
  {
    id: 'demo-1',
    name: 'infant crib',
    category: 'general',
    room: 'Nursery',
  },
  {
    id: 'demo-2',
    name: 'baby bassinet sleeper',
    category: 'general',
    room: 'Nursery',
  },
  {
    id: 'demo-3',
    name: 'portable space heater',
    category: 'general',
    room: 'Bedroom',
  },
  {
    id: 'demo-4',
    name: 'chest dresser',
    category: 'general',
    room: 'Bedroom',
  },
  {
    id: 'demo-5',
    name: 'baby high chair',
    category: 'general',
    room: 'Kitchen',
  },
  {
    id: 'demo-6',
    name: 'baby stroller',
    category: 'general',
    room: 'Living Room',
  },
  {
    id: 'demo-7',
    name: 'rear-facing infant car seat',
    category: 'car-seat',
    room: 'Garage',
  },
  {
    id: 'demo-8',
    name: 'pickup truck',
    category: 'vehicle',
    make: 'FORD',
    model: 'F-150',
    year: 2018,
    room: 'Garage',
  },
];

export function getDemoRoomAssignments(): RoomAssignment[] {
  return DEMO_ITEMS.map(item => ({ itemId: item.id, room: item.room }));
}
