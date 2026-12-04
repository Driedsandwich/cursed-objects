import type { RecallMatch, Confidence } from '../../../src/core/types';
import { SEVERITY_RANK } from '../../../src/core/summary';

const CONFIDENCE_RANK: Record<Confidence, number> = {
  confirmed: 2,
  likely:    1,
  check:     0,
};

export function sortMatches(matches: RecallMatch[]): RecallMatch[] {
  return [...matches].sort((a, b) => {
    const sevDiff = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
    if (sevDiff !== 0) return sevDiff;
    return CONFIDENCE_RANK[b.confidence] - CONFIDENCE_RANK[a.confidence];
  });
}
