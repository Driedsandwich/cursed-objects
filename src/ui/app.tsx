import React, { useRef, useState } from 'react';
import { assessCoverage } from '../../src/core/coverage';
import { useAppState } from './hooks/use-app-state';
import { useMatches, matchKey } from './hooks/use-matches';
import type { LiveResult } from './hooks/use-live-refresh';
import { HauntedHouse } from './components/house/haunted-house';
import { DetailPanel } from './components/panels/detail-panel';
import { ExorcisedList } from './components/panels/exorcised-list';
import { MatchList } from './components/match-list';
import { SummaryBar } from './components/summary-bar';
import { Disclaimer } from './components/disclaimer';
import { ScopeNote } from './components/scope-note';
import { CoverageList, type UncoveredItem } from './components/coverage-list';
import { LiveRefreshButton } from './components/live-refresh-button';
import { AddItemForm } from './components/forms/add-item-form';
import { CsvUpload } from './components/forms/csv-upload';
import { VehicleForm } from './components/forms/vehicle-form';
import { CarSeatForm } from './components/forms/car-seat-form';
import { DEMO_ITEMS, getDemoRoomAssignments } from './lib/demo-data';
import { topMatchPerItem } from './lib/top-matches';
import type { RecallMatch } from '../../src/core/types';
import type { Room, RoomAssignment } from './lib/storage';

export default function App() {
  const { state, saved, records, kept, addItem, addItems, exorcise, tickStep, untickStep, resetState, mergeRecords } = useAppState();
  const [selectedMatch, setSelectedMatch] = useState<RecallMatch | null>(null);
  const [answeredLive, setAnsweredLive] = useState<ReadonlySet<string>>(new Set());
  const [resetCount, setResetCount] = useState(0);
  const liveGeneration = useRef(0);

  const { all: allMatches, open: openMatches } = useMatches(state.items, records, state.exorcised);
  const matchedItemIds = new Set(allMatches.map(m => m.item.id));
  // One ghost per item: the most severe notice. The rest are counted, not drawn.
  const { top: matches, others: otherNotices, counts: noticeCounts } = topMatchPerItem(openMatches);

  // Every item is listed with what was not checked about it, so silence is never read as
  // "no recall". Handling a notice does not remove the item from this list.
  const uncovered: UncoveredItem[] = saved === null ? [] : state.items
    .flatMap(item => {
      const coverage = assessCoverage(item, {
        matched: matchedItemIds.has(item.id),
        cpscLoaded: saved.cpsc.length > 0,
        nhtsaLoaded: saved.nhtsa.length > 0,
        answeredLive: answeredLive.has(item.id),
      });
      return coverage === null ? [] : [{ item, coverage }];
    });
  const uncheckedItemIds = uncovered.filter(u => u.coverage !== 'no-match' && u.coverage !== 'product-only').map(u => u.item.id);

  function handleLiveMerge({ records: found, answeredItemIds }: LiveResult) {
    // Check the generation captured when the lookup started, even before Reset has re-rendered.
    if (resetCount !== liveGeneration.current) return;
    mergeRecords(found);
    setAnsweredLive(prev => new Set([...prev, ...answeredItemIds]));
  }

  function handleLiveIncomplete(itemIds: string[]) {
    if (resetCount !== liveGeneration.current || itemIds.length === 0) return;
    setAnsweredLive(prev => {
      const next = new Set(prev);
      itemIds.forEach(id => next.delete(id));
      return next;
    });
  }

  function handleLoadDemo() {
    const demoUserItems = DEMO_ITEMS.map(({ room: _room, ...item }) => item);
    addItems(demoUserItems, getDemoRoomAssignments());
  }

  function handleReset() {
    resetState();
    liveGeneration.current += 1;
    setAnsweredLive(new Set());
    setResetCount(liveGeneration.current);
  }

  function handleAddItem(item: Parameters<typeof addItem>[0], room: Room) {
    addItem(item, room);
  }

  function handleAddItems(items: Parameters<typeof addItems>[0], rooms: RoomAssignment[]) {
    addItems(items, rooms);
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">Cursed Objects</h1>
        <p className="app-subtitle">Check your household belongings against US recall data</p>
      </header>

      <main className="app-main" tabIndex={-1}>
      <Disclaimer />
      <ScopeNote saved={saved} />

      <div className="app-controls">
        <button className="btn btn-secondary" onClick={handleLoadDemo}>
          Load demo home
        </button>
        <button className="btn btn-danger" onClick={handleReset}>
          Reset
        </button>
        <LiveRefreshButton
          key={resetCount}
          items={state.items}
          liveStatus={state.liveStatus}
          onMerge={handleLiveMerge}
          onIncomplete={handleLiveIncomplete}
        />
      </div>

      {kept !== 'all' && (
        <p className="scope-note" role="alert">
          {kept === 'household'
            ? 'Your browser has no room for the notices found live. They will be gone when you reload this page: open the official links now, or press “Check live data” again next time.'
            : 'Your browser does not let this page save anything. Your list and the notices found live will be gone when you reload this page.'}
        </p>
      )}

      <SummaryBar matches={matches} moreCount={openMatches.length - matches.length} tickedSteps={state.tickedSteps} uncheckedCount={uncheckedItemIds.length} />

      <HauntedHouse
        matches={matches}
        rooms={state.rooms}
        uncheckedItemIds={uncheckedItemIds}
        onSelectMatch={setSelectedMatch}
      />

      <div className="app-forms">
        <AddItemForm onAdd={handleAddItem} />
        <CsvUpload resetCount={resetCount} onAdd={(items, room) => handleAddItems(items, items.map(i => ({ itemId: i.id, room })))} />
        <VehicleForm onAdd={handleAddItem} />
        <CarSeatForm onAdd={handleAddItem} />
      </div>

      <CoverageList items={uncovered} />

      <MatchList
        matches={matches}
        counts={noticeCounts}
        itemCount={state.items.length}
        handledCount={allMatches.length - openMatches.length}
        loading={saved === null}
        onSelectMatch={setSelectedMatch}
      />

      <ExorcisedList exorcised={state.exorcised} items={state.items} openCounts={noticeCounts} />

      </main>

      <footer className="app-footer">
        <a href="./third-party-licenses.txt" target="_blank" rel="noopener noreferrer">
          Third-party licenses
        </a>
        {' · '}
        <a href="./licenses/cinzel-OFL-1.1.txt" target="_blank" rel="noopener noreferrer">
          Cinzel font (SIL OFL 1.1)
        </a>
      </footer>

      {selectedMatch && (
        <DetailPanel
          match={selectedMatch}
          tickedSteps={state.tickedSteps[`${selectedMatch.item.id}:${selectedMatch.recall.id}`] ?? []}
          exorcised={state.exorcised.includes(matchKey(selectedMatch))}
          otherNotices={(otherNotices[selectedMatch.item.id] ?? []).map(m => m.recall)}
          onTickStep={(stepId) => tickStep(`${selectedMatch.item.id}:${selectedMatch.recall.id}`, stepId)}
          onUntickStep={(stepId) => untickStep(`${selectedMatch.item.id}:${selectedMatch.recall.id}`, stepId)}
          onExorcise={() => {
            exorcise(matchKey(selectedMatch));
            setSelectedMatch(null);
          }}
          onClose={() => setSelectedMatch(null)}
        />
      )}
    </div>
  );
}
