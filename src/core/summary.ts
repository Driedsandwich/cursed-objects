import type { RecallMatch, Severity } from './types.js';

export const SEVERITY_RANK: Record<Severity, number> = {
  'death':    3,
  'fire-burn': 2,
  'injury':   1,
  'other':    0,
};

export function buildSummary(matches: RecallMatch[]): RecallMatch[] {
  return [...matches].sort(
    (a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity],
  );
}
