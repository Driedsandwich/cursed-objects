import React, { useState } from 'react';
import type { UserItem, RecallRecord } from '../../../src/core/types';
import type { LiveStatus, RoomAssignment } from '../lib/storage';
import { useLiveRefresh } from '../hooks/use-live-refresh';

interface LiveRefreshButtonProps {
  items: UserItem[];
  onMerge: (items: UserItem[], rooms: RoomAssignment[]) => void;
  liveStatus: LiveStatus;
}

const STATUS_MESSAGE: Partial<Record<LiveStatus, { text: string; cls: string }>> = {
  ok:      { text: 'Live data loaded.', cls: '' },
  partial: { text: 'Live update unavailable for one source — showing saved data.', cls: 'live-refresh__status--partial' },
  error:   { text: 'Live update unavailable — showing saved data.', cls: 'live-refresh__status--error' },
};

export function LiveRefreshButton({ items, liveStatus }: LiveRefreshButtonProps) {
  const { checkLive } = useLiveRefresh();
  const [internalStatus, setInternalStatus] = useState<LiveStatus>(liveStatus);
  const [mergedRecords, setMergedRecords] = useState<{ source: 'cpsc' | 'nhtsa'; records: RecallRecord[] }[]>([]);

  const isLoading = internalStatus === 'loading';

  function handleMerge(source: 'cpsc' | 'nhtsa', records: RecallRecord[]) {
    setMergedRecords(prev => [...prev.filter(r => r.source !== source), { source, records }]);
    // We dispatch a custom event so the app can pick up the merged records
    window.dispatchEvent(new CustomEvent('live-records-merged', { detail: { source, records } }));
  }

  async function handleClick() {
    await checkLive(items, handleMerge, setInternalStatus);
  }

  const statusInfo = STATUS_MESSAGE[internalStatus];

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
        </p>
      )}
    </div>
  );
}
