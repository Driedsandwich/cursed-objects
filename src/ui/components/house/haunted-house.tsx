import React from 'react';
import type { RecallMatch } from '../../../../src/core/types';
import type { RoomAssignment, Room } from '../../lib/storage';
import { ROOM_POSITIONS } from '../../lib/room-positions';
import { Room as RoomComponent } from './room';
import { Ghost } from './ghost';

interface HauntedHouseProps {
  matches: RecallMatch[];
  rooms: RoomAssignment[];
  /** Items the page could not check; counted in their room so an empty room does not look clear. */
  uncheckedItemIds?: string[];
  onSelectMatch: (match: RecallMatch) => void;
}

const ROOMS: Room[] = ['Nursery', 'Bedroom', 'Living Room', 'Kitchen', 'Garage'];

export function HauntedHouse({ matches, rooms, uncheckedItemIds = [], onSelectMatch }: HauntedHouseProps) {
  // Build a map from itemId → room
  const itemRoomMap = new Map<string, Room>();
  for (const ra of rooms) {
    itemRoomMap.set(ra.itemId, ra.room);
  }

  // Group matches by room
  const matchesByRoom = new Map<Room, RecallMatch[]>();
  for (const match of matches) {
    const room = itemRoomMap.get(match.item.id) ?? 'Living Room';
    const existing = matchesByRoom.get(room) ?? [];
    matchesByRoom.set(room, [...existing, match]);
  }

  return (
    <div className="haunted-house-container">
      <svg
        viewBox="0 0 900 600"
        className="haunted-house"
        role="group"
        aria-label="Haunted house floor plan showing rooms with recalled items as ghosts"
        style={{ width: '100%', maxWidth: '900px' }}
      >
        {/* Roof */}
        <polygon
          points="450,10 10,200 890,200"
          fill="none"
          stroke="var(--accent-moon)"
          strokeWidth={2}
          opacity={0.4}
        />

        {/* Rooms */}
        {ROOMS.map(roomName => {
          const pos = ROOM_POSITIONS[roomName];
          const roomMatches = matchesByRoom.get(roomName) ?? [];
          const unchecked = uncheckedItemIds.filter(id => (itemRoomMap.get(id) ?? 'Living Room') === roomName).length;

          return (
            <RoomComponent key={roomName} name={roomName} position={pos}>
              {roomMatches.map((match, idx) => {
                const ghostX = pos.x + pos.width * 0.25 + (idx % 3) * (pos.width * 0.25);
                const ghostY = pos.y + pos.height * 0.5 + Math.floor(idx / 3) * 60;
                return (
                  <Ghost
                    key={`${match.item.id}:${match.recall.id}`}
                    match={match}
                    x={ghostX}
                    y={ghostY}
                    onSelect={() => onSelectMatch(match)}
                  />
                );
              })}
              {unchecked > 0 && (
                <text x={pos.x + pos.width / 2} y={pos.y + pos.height - 16} textAnchor="middle" className="room-unchecked">
                  ? {unchecked} not checked
                </text>
              )}
            </RoomComponent>
          );
        })}

        {/* Attic (decorative) */}
        <g className="room attic">
          <title>Attic</title>
          <rect x={450} y={0} width={450} height={280} className="room-rect" rx={4} />
          <text
            x={675}
            y={24}
            textAnchor="middle"
            className="room-label"
            dominantBaseline="middle"
          >
            Attic
          </text>
        </g>
      </svg>
    </div>
  );
}
