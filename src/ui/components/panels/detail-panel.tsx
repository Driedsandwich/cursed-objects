import React, { useEffect, useRef, type KeyboardEvent } from 'react';
import type { RecallMatch, RecallRecord, Confidence, Severity } from '../../../../src/core/types';
import { RemedyChecklist } from './remedy-checklist';

interface DetailPanelProps {
  match: RecallMatch;
  tickedSteps: string[];
  exorcised: boolean;
  /** Other notices that also matched this item (not drawn as ghosts). */
  otherNotices?: RecallRecord[];
  onTickStep: (stepId: string) => void;
  onUntickStep: (stepId: string) => void;
  onExorcise: () => void;
  onClose: () => void;
}

const CONFIDENCE_LABEL: Record<Confidence, string> = {
  confirmed: 'confirmed',
  likely:    'likely',
  check:     'check',
};

const CONFIDENCE_MEANING: Record<Confidence, string> = {
  confirmed: 'Strong identifier match — high confidence',
  likely:    'Good description match — verify on the official page',
  check:     'Weak signal — worth a look, low confidence',
};

const SEVERITY_LABEL: Record<Severity, string> = {
  death:     '☠ Death',
  'fire-burn': '🔥 Fire/Burn',
  injury:    '⚠ Injury',
  other:     '• Other',
};

export function DetailPanel({
  match,
  tickedSteps,
  exorcised,
  otherNotices = [],
  onTickStep,
  onUntickStep,
  onExorcise,
  onClose,
}: DetailPanelProps) {
  const matchKey = `${match.item.id}:${match.recall.id}`;

  const overlayRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Move focus into the panel, keep the page behind it inert, and give focus back on close.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const behind = [...(overlayRef.current?.parentElement?.children ?? [])]
      .filter((el): el is HTMLElement => el instanceof HTMLElement && el !== overlayRef.current);
    behind.forEach(el => { el.inert = true; });
    closeRef.current?.focus();
    return () => {
      behind.forEach(el => { el.inert = false; });
      // An exorcised item's ghost is gone, so fall back to the start of the page content.
      if (opener?.isConnected && opener !== document.body) opener.focus();
      else document.querySelector<HTMLElement>('main')?.focus();
    };
  }, []);

  // Close on Escape
  useEffect(() => {
    function handleKeyDown(e: globalThis.KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  function handleOverlayClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget) onClose();
  }

  return (
    <div className="detail-panel-overlay" onClick={handleOverlayClick} ref={overlayRef} role="dialog" aria-modal="true" aria-labelledby="detail-panel-title">
      <div className="detail-panel">
        <button ref={closeRef} className="detail-panel__close" onClick={onClose} aria-label="Close panel">
          ×
        </button>

        <h2 id="detail-panel-title" className="detail-panel__heading">{match.item.name}</h2>

        <div className="detail-panel__badges">
          <span
            className={`badge badge--severity badge--severity-${match.severity}`}
            aria-label={`Severity: ${SEVERITY_LABEL[match.severity]}`}
          >
            {SEVERITY_LABEL[match.severity]}
          </span>
          <span
            className={`badge badge--confidence badge--confidence-${match.confidence}`}
            aria-label={`Confidence: ${CONFIDENCE_LABEL[match.confidence]}`}
          >
            {CONFIDENCE_LABEL[match.confidence]}
          </span>
        </div>

        <p className="detail-panel__confidence-meaning">
          {CONFIDENCE_MEANING[match.confidence]}
        </p>

        {otherNotices.length > 0 && (
          <div className="detail-panel__more-notices">
            {otherNotices.length} other recall {otherNotices.length === 1 ? 'notice also names' : 'notices also name'} this kind
            of product. Compare the brand and model in each official notice with yours; they stay open until you handle them one by one.
            <details>
              <summary>Show {otherNotices.length === 1 ? 'it' : 'them'}</summary>
              <ul>
                {otherNotices.map(r => (
                  <li key={r.id}><a href={r.url} target="_blank" rel="noopener noreferrer">{r.title} ↗</a></li>
                ))}
              </ul>
            </details>
          </div>
        )}

        {match.recall.description && (
          <p className="detail-panel__hazard">{match.recall.description}</p>
        )}

        <a
          href={match.recall.url}
          target="_blank"
          rel="noopener noreferrer"
          className="detail-panel__official-link"
        >
          View official recall notice ↗
        </a>

        <details className="detail-panel__official-title">
          <summary>Official notice title</summary>
          <p>{match.recall.title}</p>
        </details>

        <RemedyChecklist
          remedyOptions={match.recall.remedyOptions}
          tickedSteps={tickedSteps}
          exorcised={exorcised}
          onTickStep={onTickStep}
          onUntickStep={onUntickStep}
          onExorcise={onExorcise}
          matchKey={matchKey}
        />
      </div>
    </div>
  );
}
