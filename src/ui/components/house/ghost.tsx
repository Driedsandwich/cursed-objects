import React, { type KeyboardEvent } from 'react';
import type { RecallMatch, Severity } from '../../../../src/core/types';

interface GhostProps {
  match: RecallMatch;
  x: number;
  y: number;
  onSelect: () => void;
}

const SEVERITY_PROPS: Record<Severity, {
  opacity: number;
  scale: number;
  blur: number;
  label: string;
  color: string;
}> = {
  death:     { opacity: 1.0,  scale: 1.15, blur: 16, label: '☠ Death',     color: '#c0392b' },
  'fire-burn': { opacity: 0.88, scale: 1.05, blur: 10, label: '🔥 Fire/Burn', color: '#e67e22' },
  injury:    { opacity: 0.72, scale: 1.0,  blur: 6,  label: '⚠ Injury',    color: '#f1c40f' },
  other:     { opacity: 0.50, scale: 0.95, blur: 2,  label: '• Other',     color: '#7ec8d4' },
};

export function Ghost({ match, x, y, onSelect }: GhostProps) {
  const { opacity, scale, blur, label, color } = SEVERITY_PROPS[match.severity];
  const size = 40 * scale;
  const filterId = `ghost-glow-${match.recall.id.replace(/[^a-z0-9]/gi, '-')}`;

  function handleKeyDown(e: KeyboardEvent<SVGGElement>) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect();
    }
  }

  // Teardrop ghost shape: rounded top, wavy bottom
  const hw = size / 2;
  const ghostPath = `
    M ${x},${y - size * 0.6}
    a ${hw},${hw * 1.2} 0 0,1 ${size},0
    l 0,${size}
    q ${-size * 0.15},${size * 0.15} ${-size * 0.3},0
    q ${-size * 0.15},${-size * 0.15} ${-size * 0.3},0
    q ${-size * 0.15},${size * 0.15} ${-size * 0.3},0
    q ${-size * 0.1},${-size * 0.1} ${-size * 0.1},0
    Z
  `;

  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`${match.item.name}, ${match.severity} severity recall`}
      onClick={onSelect}
      onKeyDown={handleKeyDown}
      className="ghost"
      data-severity={match.severity}
      style={{ cursor: 'pointer' }}
    >
      <defs>
        <filter id={filterId} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation={blur / 4} result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      <path
        d={ghostPath}
        fill={color}
        opacity={opacity}
        filter={`url(#${filterId})`}
        stroke="rgba(255,255,255,0.2)"
        strokeWidth={1}
      />

      {/* Eyes */}
      <circle cx={x + size * 0.3} cy={y - size * 0.1} r={size * 0.08} fill="rgba(0,0,0,0.6)" />
      <circle cx={x + size * 0.7} cy={y - size * 0.1} r={size * 0.08} fill="rgba(0,0,0,0.6)" />

      {/* Severity label — always visible */}
      <text
        x={x + size / 2}
        y={y + size * 0.7}
        textAnchor="middle"
        fontSize={9}
        fill="white"
        fontWeight="bold"
        style={{ pointerEvents: 'none' }}
      >
        {label}
      </text>
    </g>
  );
}
