import React from 'react';
import type { RemedyOption } from '../../../../src/core/types';
import { deriveRemedySteps } from '../../lib/remedy-steps';

interface RemedyChecklistProps {
  remedyOptions: RemedyOption[];
  tickedSteps: string[];
  exorcised: boolean;
  onTickStep: (stepId: string) => void;
  onUntickStep: (stepId: string) => void;
  onExorcise: () => void;
  matchKey: string;
}

export function RemedyChecklist({
  remedyOptions,
  tickedSteps,
  exorcised,
  onTickStep,
  onUntickStep,
  onExorcise,
  matchKey: _matchKey,
}: RemedyChecklistProps) {
  const steps = deriveRemedySteps(remedyOptions);
  const allTicked = steps.every(s => tickedSteps.includes(s.id));

  if (exorcised) {
    return <p className="exorcised-note">✓ This notice has been exorcised.</p>;
  }

  return (
    <div className="remedy-checklist">
      <h3 className="remedy-checklist__heading">Remedy steps</h3>
      <ul className="remedy-checklist__list">
        {steps.map(step => {
          const checked = tickedSteps.includes(step.id);
          return (
            <li key={step.id} className="remedy-checklist__item">
              <label className="remedy-checklist__label">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={e => {
                    if (e.target.checked) {
                      onTickStep(step.id);
                    } else {
                      onUntickStep(step.id);
                    }
                  }}
                />
                <span>{step.text}</span>
              </label>
            </li>
          );
        })}
      </ul>

      <div className="remedy-checklist__action">
        <button
          className="btn btn-exorcise"
          disabled={!allTicked}
          onClick={onExorcise}
          aria-disabled={!allTicked}
        >
          Exorcise
        </button>
        {!allTicked && (
          <p className="remedy-checklist__hint" role="status">
            Complete all steps to exorcise
          </p>
        )}
      </div>
    </div>
  );
}
