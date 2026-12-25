import React from 'react';
import type { LoadedSnapshot } from '../lib/snapshot-loader';

function vehicleNames(saved: LoadedSnapshot): string[] {
  return [...new Set(saved.nhtsa.map(r => `${r.modelYear} ${r.make} ${r.vehicleModel}`))];
}

function savedOn(iso: string | undefined): string {
  const date = new Date(iso ?? '');
  if (Number.isNaN(date.getTime())) return 'an unknown date';
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

/** What the saved data covers. null while it is still loading. */
export function ScopeNote({ saved }: { saved: LoadedSnapshot | null }) {
  return (
    <div className="scope-note" role="note" aria-label="What this page can check">
      <strong>Nothing found does not mean safe.</strong>{' '}
      {saved === null ? 'Loading recall data…' : (
        <>
          {saved.cpsc.length === 0 || saved.nhtsa.length === 0
            ? <>Some recall data did not load ({[saved.cpsc.length === 0 && 'CPSC', saved.nhtsa.length === 0 && 'NHTSA'].filter(Boolean).join(' and ')}). Reload the page before relying on it. </>
            : <>This page compares your items with a copy saved on {savedOn(saved.fetchedAt)}, not with today’s notices. </>}
          {saved.cpsc.length > 0 && (
            <>It holds {saved.cpsc.length.toLocaleString('en-US')} CPSC notices: baby and toddler products, dressers, bunk beds, space heaters, pressure cookers, power banks and hair dryers. </>
          )}
          {saved.nhtsa.length > 0 && <>It holds NHTSA recalls for these vehicles only: {vehicleNames(saved).join(', ')}. </>}
          It cannot check child car seats.
        </>
      )}
    </div>
  );
}
