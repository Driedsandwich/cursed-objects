import React from 'react';
import type { RecallMatch } from '../../../src/core/types';
import { deriveRemedySteps } from '../lib/remedy-steps';

interface SummaryBarProps {
  matches: RecallMatch[];
  tickedSteps: Record<string, string[]>;
  /** Items the page could not compare with any notice. */
  uncheckedCount?: number;
}

export function SummaryBar({ matches, tickedSteps, uncheckedCount = 0 }: SummaryBarProps) {
  if (matches.length === 0 && uncheckedCount === 0) return null;

  let totalUnchecked = 0;
  for (const match of matches) {
    const matchKey = `${match.item.id}:${match.recall.id}`;
    const steps = deriveRemedySteps(match.recall.remedyOptions);
    const ticked = tickedSteps[matchKey] ?? [];
    totalUnchecked += steps.filter(s => !ticked.includes(s.id)).length;
  }

  const distinctRecallIds = new Set(matches.map(m => m.recall.id));
  const recallCount = distinctRecallIds.size;

  return (
    <div className="summary-bar" role="status" aria-live="polite">
      {matches.length > 0 && (
        <>
          <strong>{totalUnchecked}</strong> remedy {totalUnchecked === 1 ? 'step' : 'steps'} left
          {' '}across{' '}
          <strong>{recallCount}</strong> active {recallCount === 1 ? 'recall' : 'recalls'}
        </>
      )}
      {matches.length > 0 && uncheckedCount > 0 && ' · '}
      {uncheckedCount > 0 && (
        <><strong>{uncheckedCount}</strong> {uncheckedCount === 1 ? 'item' : 'items'} not checked</>
      )}
    </div>
  );
}
