import React from 'react';
import type { RoomPosition } from '../../lib/room-positions';

interface RoomProps {
  name: string;
  position: RoomPosition;
  children?: React.ReactNode;
}

export function Room({ name, position, children }: RoomProps) {
  const { x, y, width, height } = position;
  return (
    <g className="room">
      <title>{name} room</title>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        className="room-rect"
        rx={4}
      />
      <text
        x={x + width / 2}
        y={y + 24}
        textAnchor="middle"
        className="room-label"
        dominantBaseline="middle"
      >
        {name}
      </text>
      {children}
    </g>
  );
}
