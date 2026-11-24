import type { Severity } from './types.js';

const DEATH_PATTERNS    = ['death', 'fatal', 'fatality', 'killed'];
const FIRE_PATTERNS     = ['fire', 'burn', 'ignit', 'smoke', 'overheat'];
const INJURY_PATTERNS   = ['injur', 'lacerat', 'fracture', 'fall', 'chok', 'strangulat'];

function matchesAny(lower: string, patterns: string[]): boolean {
  return patterns.some(p => lower.includes(p));
}

export function classifySeverity(text: string): Severity {
  const lower = text.toLowerCase();
  if (matchesAny(lower, DEATH_PATTERNS))  return 'death';
  if (matchesAny(lower, FIRE_PATTERNS))   return 'fire-burn';
  if (matchesAny(lower, INJURY_PATTERNS)) return 'injury';
  return 'other';
}
