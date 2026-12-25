import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import App from '../../src/ui/app';
import cpsc from '../../public/data/cpsc.json';
import nhtsa from '../../public/data/nhtsa.json';

type Handler = (url: string) => { status: number; body: unknown } | 'network-error';
let live: Handler;
let snapshotOk: boolean;

beforeEach(() => {
  localStorage.clear();
  live = () => 'network-error';
  snapshotOk = true;
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    const url = String(input);
    if (url.startsWith('./data/')) {
      return new Response(snapshotOk ? JSON.stringify(url.includes('cpsc') ? cpsc : nhtsa) : '', { status: snapshotOk ? 200 : 503 });
    }
    const r = live(url);
    if (r === 'network-error') throw new TypeError('Failed to fetch');
    return new Response(JSON.stringify(r.body), { status: r.status });
  }));
});
afterEach(() => { vi.unstubAllGlobals(); });

async function open() {
  render(<App />);
  await waitFor(() => expect(screen.queryByText(/loading recall data/i)).toBeNull());
}
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
function addItem(name: string) { type('Item name', name); press('Add item'); }
function addVehicle(year: string, make: string, model: string) {
  type('Year', year); type('Make', make); type('Model', model); press('Add vehicle');
}
function addSeat() { type('Seat model', 'Example'); type('Manufacture date', '2024-05-01'); press('Add car seat'); }
const row = (name: string) => {
  const list = screen.getByRole('region', { name: 'Not checked or nothing found' });
  return within(within(list).getByText(name).closest('li')!);
};
const activeRecalls = () => screen.getByRole('region', { name: 'Active recalls' });

describe('what the page says when it has no notice to show', () => {
  it('car seat: not checked, with the official page', async () => {
    await open(); addSeat();
    expect(row('Example car seat').getByText('Not checked')).toBeInTheDocument();
    expect(row('Example car seat').getByRole('link')).toHaveAttribute('href', 'https://www.nhtsa.gov/recalls');
  });

  it('demo home: the car seat does not disappear silently', async () => {
    await open(); press('Load demo home');
    expect(row('rear-facing infant car seat').getByText('Not checked')).toBeInTheDocument();
  });

  it('vehicle and product outside the saved copy: not checked', async () => {
    await open(); addVehicle('2021', 'Toyota', 'Corolla'); addItem('electric toaster');
    expect(row('2021 Toyota Corolla').getByText('Not checked')).toBeInTheDocument();
    expect(row('electric toaster').getByText('Not checked')).toBeInTheDocument();
    expect(activeRecalls()).toHaveTextContent(/does not mean/i);
  });

  it('a covered product still shows its notices and no "not checked" row', async () => {
    await open(); addItem('infant crib');
    expect(within(activeRecalls()).getByText('infant crib')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Not checked or nothing found' })).toBeNull();
  });

  it('states the date and the range of the saved copy', async () => {
    await open();
    const note = screen.getByRole('note', { name: 'What this page can check' });
    expect(note).toHaveTextContent('December 3, 2026');
    expect(note).toHaveTextContent('1,534');
    expect(note).toHaveTextContent('2018 FORD F-150');
    expect(note).toHaveTextContent(/car seats/i);
  });

  it('Reset keeps the recall data, so the next item is still compared', async () => {
    await open(); press('Reset'); addItem('infant crib');
    expect(within(activeRecalls()).getByText('infant crib')).toBeInTheDocument();
  });

  it('data that did not load is reported, not shown as a clean result', async () => {
    snapshotOk = false;
    await open(); addItem('infant crib');
    expect(row('infant crib').getByText('Not checked')).toBeInTheDocument();
    expect(screen.getByRole('note', { name: 'What this page can check' })).toHaveTextContent(/did not load/i);
  });

  it('data left empty by an earlier visit is loaded again', async () => {
    localStorage.setItem('cursed-objects-v1', JSON.stringify({
      items: [{ id: 'a', name: 'infant crib', category: 'general' }], rooms: [{ itemId: 'a', room: 'Nursery' }],
      exorcised: [], tickedSteps: {}, snapshot: { cpsc: [], nhtsa: [nhtsa.records[0]] }, liveStatus: 'idle',
    }));
    await open();
    expect(within(activeRecalls()).getByText('infant crib')).toBeInTheDocument();
  });
});

describe('Check live data', () => {
  it('when every lookup fails it says so and keeps the saved notices', async () => {
    await open(); addItem('infant crib'); press('Check live data');
    expect(await screen.findByText(/live update unavailable/i)).toBeInTheDocument();
    expect(screen.queryByText('Live data loaded.')).toBeNull();
    expect(within(activeRecalls()).getByText('infant crib')).toBeInTheDocument();
  });

  it('when some lookups fail it does not claim success', async () => {
    live = url => url.includes('infant') ? { status: 200, body: [] } : 'network-error';
    await open(); addItem('infant crib'); addItem('electric toaster'); press('Check live data');
    expect(await screen.findByText(/some live lookups failed/i)).toBeInTheDocument();
    expect(row('electric toaster').getByText('Not checked')).toBeInTheDocument();
    expect(within(activeRecalls()).getByText('infant crib')).toBeInTheDocument();
  });

  it('an empty NHTSA answer (HTTP 400, Count 0) is not a clean result', async () => {
    live = () => ({ status: 400, body: { Count: 0, Message: 'Results returned successfully', results: [] } });
    await open(); addVehicle('2018', 'Ford', 'F150'); press('Check live data');
    await screen.findByText('Live data loaded.');
    expect(row('2018 Ford F150').getByText('Not confirmed')).toBeInTheDocument();
  });

  it('one campaign that covers two of the vehicles is shown for both', async () => {
    live = url => {
      const year = /modelYear=(\d+)/.exec(url)![1];
      return { status: 200, body: { results: [{ NHTSACampaignNumber: '99V001000', Make: 'ACME', Model: 'ROVER', ModelYear: year, Component: 'BRAKES', ReportReceivedDate: '01/02/2020' }] } };
    };
    await open(); addVehicle('2019', 'Acme', 'Rover'); addVehicle('2020', 'Acme', 'Rover'); press('Check live data');
    await screen.findByText('Live data loaded.');
    expect(within(activeRecalls()).getByText('2019 Acme Rover')).toBeInTheDocument();
    expect(within(activeRecalls()).getByText('2020 Acme Rover')).toBeInTheDocument();
  });

  it('with only a car seat it does not claim that live data was loaded', async () => {
    await open(); addSeat(); press('Check live data');
    expect(await screen.findByText(/nothing here can be looked up/i)).toBeInTheDocument();
  });
});
