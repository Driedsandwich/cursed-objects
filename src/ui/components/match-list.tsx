import React from 'react';
import type { RecallMatch, Severity, Confidence } from '../../../src/core/types';
import { sortMatches } from '../lib/sort-matches';

interface MatchListProps {
  matches: RecallMatch[];
  /** Total notices per item id; the list shows only the top one. */
  counts?: Record<string, number>;
  /** How many items the user has added, matched or not. */
  itemCount?: number;
  /** Notices the user has marked as handled. */
  handledCount?: number;
  loading?: boolean;
  onSelectMatch: (match: RecallMatch) => void;
}

const SEVERITY_LABEL: Record<Severity, string> = {
  death:       '☠ Death',
  'fire-burn': '🔥 Fire/Burn',
  injury:      '⚠ Injury',
  other:       '• Other',
};

const CONFIDENCE_LABEL: Record<Confidence, string> = {
  confirmed: 'confirmed',
  likely:    'likely',
  check:     'check',
};

export function MatchList({ matches, counts = {}, itemCount = 0, handledCount = 0, loading = false, onSelectMatch }: MatchListProps) {
  if (matches.length === 0) {
    return (
      <section className="match-list match-list--empty" aria-label="Active recalls">
        <p>
          {itemCount === 0
            ? 'No items yet.'
            : loading
            ? 'Comparing your items when the recall data has loaded…'
            : handledCount > 0
            ? 'No notice is left open: you marked every one this page matched as handled. That does not mean your items are safe or free of other recalls.'
            : 'No matching notice in the data this page holds. That does not mean your items are safe or free of recalls.'}
        </p>
      </section>
    );
  }

  const sorted = sortMatches(matches);

  return (
    <section className="match-list" aria-label="Active recalls">
      <h2 className="match-list__heading">Active recalls</h2>
      <ul className="match-list__items">
        {sorted.map((match, idx) => (
          <li key={`${match.item.id}:${match.recall.id}:${idx}`} className="match-list__item">
            <button
              className="match-list__row"
              onClick={() => onSelectMatch(match)}
            >
              <span className="match-list__item-name">{match.item.name}</span>
              <span className={`badge badge--severity badge--severity-${match.severity}`}>
                {SEVERITY_LABEL[match.severity]}
              </span>
              <span className={`badge badge--confidence badge--confidence-${match.confidence}`}>
                {CONFIDENCE_LABEL[match.confidence]}
              </span>
              {(counts[match.item.id] ?? 1) > 1 && (
                <span className="match-list__more">+{(counts[match.item.id] ?? 1) - 1} more notices</span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
