import React, { useState } from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DetailPanel } from '../../src/ui/components/panels/detail-panel';
import { ExorcisedList } from '../../src/ui/components/panels/exorcised-list';
import { RemedyChecklist } from '../../src/ui/components/panels/remedy-checklist';
import type { RecallMatch, UserItem } from '../../src/core/types';

const testMatch: RecallMatch = {
  item: { id: 'item-1', name: 'portable space heater', category: 'general' },
  recall: {
    id: 'r-1',
    source: 'cpsc',
    title: 'Space Heater Fire Hazard Recall',
    description: 'Risk of fire due to overheating',
    severity: 'fire-burn',
    remedyInstructions: 'Return for refund',
    remedyOptions: ['Refund'],
    url: 'https://www.cpsc.gov/Recalls/test-recall',
    recallDate: '2024-01-01',
    productNames: ['portable space heater'],
  },
  confidence: 'likely',
  severity: 'fire-burn',
};

function TestWrapper() {
  const [ticked, setTicked] = useState<string[]>([]);
  const [exorcised, setExorcised] = useState(false);
  const [closed, setClosed] = useState(false);

  if (closed) {
    return (
      <ExorcisedList
        exorcised={exorcised ? [`${testMatch.item.id}:${testMatch.recall.id}`] : []}
        items={[testMatch.item as UserItem]}
      />
    );
  }

  return (
    <div>
      <DetailPanel
        match={testMatch}
        tickedSteps={ticked}
        exorcised={exorcised}
        onTickStep={(stepId) => setTicked(prev => [...prev, stepId])}
        onUntickStep={(stepId) => setTicked(prev => prev.filter(id => id !== stepId))}
        onExorcise={() => { setExorcised(true); setClosed(true); }}
        onClose={() => setClosed(true)}
      />
    </div>
  );
}

/**
 * Minimal wrapper for testing RemedyChecklist independently,
 * avoiding the complexity of DetailPanel (overlay, keyboard handlers, etc.)
 */
function RemedyWrapper() {
  const [ticked, setTicked] = useState<string[]>([]);
  const [exorcised, setExorcised] = useState(false);

  return (
    <div>
      <p data-testid="exorcised-status">{exorcised ? 'exorcised' : 'active'}</p>
      <RemedyChecklist
        remedyOptions={testMatch.recall.remedyOptions}
        tickedSteps={ticked}
        exorcised={exorcised}
        onTickStep={(stepId) => setTicked(prev => [...prev, stepId])}
        onUntickStep={(stepId) => setTicked(prev => prev.filter(id => id !== stepId))}
        onExorcise={() => setExorcised(true)}
        matchKey="item-1:r-1"
      />
    </div>
  );
}

describe('exorcise flow', () => {
  it('panel heading (h2) is the item name, not the recall title', () => {
    render(<TestWrapper />);
    const heading = screen.getByRole('heading', { level: 2 });
    expect(heading).toHaveTextContent('portable space heater');
    expect(heading).not.toHaveTextContent('Space Heater Fire Hazard Recall');
  });

  it('Exorcise button is disabled when steps are incomplete', () => {
    render(<RemedyWrapper />);
    const btn = screen.getByRole('button', { name: 'Exorcise' });
    expect(btn).toBeDisabled();
  });

  it('disabled message is visible when steps are incomplete', () => {
    render(<RemedyWrapper />);
    expect(screen.getByText('Complete all steps to exorcise')).toBeInTheDocument();
  });

  it('Exorcise button becomes enabled after all steps are ticked', () => {
    render(<RemedyWrapper />);

    const checkboxes = screen.getAllByRole('checkbox');
    checkboxes.forEach(cb => fireEvent.click(cb));

    const btn = screen.getByRole('button', { name: 'Exorcise' });
    expect(btn).not.toBeDisabled();
  });

  it('clicking Exorcise triggers exorcise callback', () => {
    render(<RemedyWrapper />);

    // Tick all steps
    const checkboxes = screen.getAllByRole('checkbox');
    checkboxes.forEach(cb => fireEvent.click(cb));

    const btn = screen.getByRole('button', { name: 'Exorcise' });
    fireEvent.click(btn);

    // After exorcise, the exorcised-status should show 'exorcised'
    expect(screen.getByTestId('exorcised-status')).toHaveTextContent('exorcised');
  });
});
