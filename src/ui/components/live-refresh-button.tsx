import React, { useState } from 'react';
import type { UserItem } from '../../../src/core/types';
import type { LiveStatus } from '../lib/storage';
import { useLiveRefresh, type LiveResult } from '../hooks/use-live-refresh';

interface LiveRefreshButtonProps {
  items: UserItem[];
  liveStatus: LiveStatus;
  onMerge: (result: LiveResult) => void;
  onIncomplete: (itemIds: string[]) => void;
}

const STATUS_MESSAGE: Partial<Record<LiveStatus, { text: string; cls: string }>> = {
  ok:      { text: 'Live data loaded.', cls: '' },
  partial: { text: 'Some live lookups failed. Notices already shown are kept.', cls: 'live-refresh__status--partial' },
  none:    { text: 'Nothing here can be looked up live.', cls: '' },
  error:   { text: 'Live update failed. Notices already shown are kept.', cls: 'live-refresh__status--error' },
};

export function LiveRefreshButton({ items, liveStatus, onMerge, onIncomplete }: LiveRefreshButtonProps) {
  const { checkLive } = useLiveRefresh();
  const [status, setStatus] = useState<{ value: LiveStatus; notLookedUp: string[] }>({ value: liveStatus, notLookedUp: [] });

  const isLoading = status.value === 'loading';

  async function handleClick() {
    await checkLive(items, onMerge, (value, missed) => {
      onIncomplete(missed.map(item => item.id));
      setStatus({ value, notLookedUp: missed.map(item => item.name) });
    });
  }

  const statusInfo = STATUS_MESSAGE[status.value];

  return (
    <div className="live-refresh">
      <button
        className="btn btn-secondary"
        onClick={handleClick}
        disabled={isLoading}
        aria-busy={isLoading}
      >
        {isLoading ? 'Checking…' : 'Check live data'}
      </button>
      {statusInfo && (
        <p className={`live-refresh__status ${statusInfo.cls}`} role="status">
          {statusInfo.text}
          {status.notLookedUp.length > 0 && ` Not looked up: ${status.notLookedUp.join(', ')}.`}
        </p>
      )}
    </div>
  );
}
