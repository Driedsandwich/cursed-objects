import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react';
import App from '../../src/ui/app';
import cpsc from '../../public/data/cpsc.json';
import nhtsa from '../../public/data/nhtsa.json';

type Handler = (url: string) => { status: number; body: unknown } | 'network-error';
let live: Handler;
let snapshotOk: (url: string) => boolean;
let nhtsaDate: string | undefined;

beforeEach(() => {
  localStorage.clear();
  live = () => 'network-error';
  snapshotOk = () => true;
  nhtsaDate = undefined;
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    const url = String(input);
    if (url.startsWith('./data/')) {
      const ok = snapshotOk(url);
      const body = url.includes('cpsc') ? cpsc : { ...nhtsa, fetchedAt: nhtsaDate ?? nhtsa.fetchedAt };
      return new Response(ok ? JSON.stringify(body) : '', { status: ok ? 200 : 503 });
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
    snapshotOk = () => false;
    await open(); addItem('infant crib');
    expect(row('infant crib').getByText('Not checked')).toBeInTheDocument();
    expect(screen.getByRole('note', { name: 'What this page can check' })).toHaveTextContent(/did not load/i);
  });

  it('data left empty by an earlier visit is loaded again', async () => {
    localStorage.setItem('cursed-objects-v1', JSON.stringify({
      items: [{ id: 'a', name: 'infant crib', category: 'general' }], rooms: [{ itemId: 'a', room: 'Nursery' }],
      exorcised: ['a'], tickedSteps: {}, snapshot: { cpsc: [], nhtsa: [nhtsa.records[0]] }, liveStatus: 'idle',
    }));
    await open();
    expect(within(activeRecalls()).getByText('infant crib')).toBeInTheDocument();
  });
});

const NEW_CPSC = (name: string, id = 99001) => ({
  RecallID: id, RecallNumber: String(id), RecallDate: '2026-12-20T00:00:00', Title: `Acme Recalls ${name} Due to Fall Hazard; Risk of Death`,
  Description: 'x', URL: 'https://www.cpsc.gov/Recalls/x', Products: [{ Name: name }], Hazards: [{ Name: 'Risk of death' }],
  Remedies: [{ Name: 'Stop using it.' }], RemedyOptions: [{ Option: 'Refund' }],
});
const NEW_NHTSA = (over: object = {}) => ({
  NHTSACampaignNumber: '99V001000', Make: 'FORD', Model: 'F-150', ModelYear: '2018',
  Component: 'BRAKES', Consequence: 'crash', ReportReceivedDate: '01/02/2020', ...over,
});
const isCpsc = (url: string) => url.includes('saferproducts.gov');
const liveStatus = () => document.querySelector('.live-refresh__status');
const more = (name: string) => Number(/\+(\d+) more/.exec(within(activeRecalls()).getByText(name).closest('button')!.textContent!)?.[1] ?? 0);
const calledUrls = () => vi.mocked(fetch).mock.calls.map(c => String(c[0])).filter(u => u.startsWith('http'));

describe('Check live data never takes a warning away', () => {
  async function openWithWarnings() {
    await open(); addItem('infant crib'); addVehicle('2018', 'Ford', 'F-150');
    return { crib: more('infant crib'), truck: more('2018 Ford F-150') };
  }
  function expectKept(before: { crib: number; truck: number }) {
    expect(more('infant crib')).toBeGreaterThanOrEqual(before.crib);
    expect(more('2018 Ford F-150')).toBeGreaterThanOrEqual(before.truck);
  }

  it('every lookup fails: error, named items', async () => {
    const before = await openWithWarnings(); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live update failed'));
    expect(liveStatus()).toHaveTextContent('Not looked up: infant crib, 2018 Ford F-150.');
    expectKept(before);
  });

  it('HTTP 500: error, not an empty answer', async () => {
    live = url => ({ status: 500, body: isCpsc(url) ? [NEW_CPSC('Infant Cribs')] : { results: [] } });
    const before = await openWithWarnings(); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live update failed'));
    expectKept(before);
  });

  it('answers of another shape: error', async () => {
    live = () => ({ status: 200, body: { message: 'maintenance' } });
    const before = await openWithWarnings(); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live update failed'));
    expectKept(before);
  });

  it('one lookup fails: partial, only that item is named', async () => {
    live = url => isCpsc(url) ? { status: 200, body: [NEW_CPSC('Toasters')] } : 'network-error';
    const before = await openWithWarnings(); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Some live lookups failed'));
    expect(liveStatus()).toHaveTextContent('Not looked up: 2018 Ford F-150.');
    expectKept(before);
  });

  it('a notice that cannot be read: the readable ones are kept, and the lookup does not count as done', async () => {
    live = () => ({ status: 200, body: [NEW_CPSC('Electric Toasters'), { RecallID: 1 }] });
    await open(); addItem('electric toaster'); addItem('garden hose'); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Some live lookups failed'));
    expect(within(activeRecalls()).getByText('electric toaster')).toBeInTheDocument();
    expect(row('garden hose').getByText('Not checked')).toBeInTheDocument();
  });

  it('no vehicle in the list: NHTSA is not asked, and its saved notices stay', async () => {
    live = () => ({ status: 200, body: [NEW_CPSC('Toasters')] });
    await open(); addItem('infant crib'); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded.'));
    expect(calledUrls().every(isCpsc)).toBe(true);
    addVehicle('2018', 'Ford', 'F-150');
    expect(within(activeRecalls()).getByText('2018 Ford F-150')).toBeInTheDocument();
  });

  it('success adds the new notice to the saved ones', async () => {
    live = url => ({ status: 200, body: isCpsc(url) ? [NEW_CPSC('Infant Cribs')] : { results: [NEW_NHTSA()] } });
    const before = await openWithWarnings(); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded.'));
    expect(more('infant crib')).toBe(before.crib + 1);
    expect(more('2018 Ford F-150')).toBe(before.truck + 1);
  });
});

describe('Check live data: what it says about each item', () => {
  it('fetches the CPSC list once and sends no item name', async () => {
    live = () => ({ status: 200, body: [NEW_CPSC('Toasters')] });
    await open(); addItem('infant crib'); addItem('electric kettle'); addItem('car seat adapter'); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded.'));
    expect(calledUrls()).toEqual(['https://www.saferproducts.gov/RestWebServices/Recall?format=json']);
    expect(row('electric kettle').getByText('Nothing found')).toBeInTheDocument();
  });

  it('an empty CPSC list is a failure, not "nothing found"', async () => {
    live = () => ({ status: 200, body: [] });
    await open(); addItem('electric kettle'); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live update failed'));
    expect(row('electric kettle').getByText('Not checked')).toBeInTheDocument();
  });

  it('an empty NHTSA answer (HTTP 400, Count 0) is not a clean result', async () => {
    live = () => ({ status: 400, body: { Count: 0, Message: 'Results returned successfully', results: [] } });
    await open(); addVehicle('2018', 'Ford', 'F150'); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded.'));
    expect(row('2018 Ford F150').getByText('Not confirmed')).toBeInTheDocument();
  });

  it('one campaign that covers two of the vehicles is shown for both', async () => {
    live = url => ({ status: 200, body: { results: [NEW_NHTSA({ Make: 'ACME', Model: 'ROVER', ModelYear: /modelYear=(\d+)/.exec(url)![1] })] } });
    await open(); addVehicle('2019', 'Acme', 'Rover'); addVehicle('2020', 'Acme', 'Rover'); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded.'));
    expect(within(activeRecalls()).getByText('2019 Acme Rover')).toBeInTheDocument();
    expect(within(activeRecalls()).getByText('2020 Acme Rover')).toBeInTheDocument();
  });

  it('with only a car seat it does not claim that live data was loaded', async () => {
    await open(); addSeat(); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent(/nothing here can be looked up/i));
  });

  it('a notice found live is still there after a reload; Reset clears it', async () => {
    live = () => ({ status: 200, body: [NEW_CPSC('Electric Toasters'), NEW_CPSC('Garden Hoses', 99002)] });
    await open(); addItem('electric toaster'); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded.'));
    expect(JSON.parse(localStorage.getItem('cursed-objects-v1')!).live).toHaveLength(1);
    cleanup(); await open();
    expect(within(activeRecalls()).getByText('electric toaster')).toBeInTheDocument();
    press('Reset'); addItem('electric toaster');
    expect(row('electric toaster').getByText('Not checked')).toBeInTheDocument();
  });
});

describe('names typed as a product', () => {
  it('a car: says it was not compared with vehicle recalls, and points to NHTSA', async () => {
    await open(); addItem('2018 Ford F-150');
    expect(row('2018 Ford F-150').getByText('Not checked as a vehicle')).toBeInTheDocument();
    expect(row('2018 Ford F-150').getByRole('link')).toHaveAttribute('href', 'https://www.nhtsa.gov/recalls');
  });

  it('a product outside the saved copy keeps its note even when some notice matched', async () => {
    await open(); addItem('laptop battery');
    expect(within(activeRecalls()).getByText('laptop battery')).toBeInTheDocument();
    expect(row('laptop battery').getByText('Only partly checked')).toBeInTheDocument();
    expect(row('laptop battery').getByRole('link')).toHaveAttribute('href', 'https://www.cpsc.gov/Recalls');
  });

  it('"No active recall matches" is never shown', async () => {
    await open();
    for (const add of [() => addSeat(), () => addItem('electric toaster'), () => addItem('booster seat'), () => addVehicle('2021', 'Toyota', 'Corolla')]) {
      add();
      expect(document.body).not.toHaveTextContent(/no active recall/i);
      press('Reset');
    }
  });
});

describe('Exorcise handles one notice, not the whole item', () => {
  function exorciseTop(name: string) {
    fireEvent.click(within(activeRecalls()).getByText(name));
    screen.getAllByRole('checkbox').forEach(c => fireEvent.click(c));
    press('Exorcise');
  }
  const exorcised = () => screen.getByRole('region', { name: 'Exorcised notices' });

  it('the other notices stay open, also after a reload', async () => {
    await open(); addVehicle('2018', 'Ford', 'F-150');
    const before = more('2018 Ford F-150');
    exorciseTop('2018 Ford F-150');
    expect(more('2018 Ford F-150')).toBe(before - 1);
    expect(exorcised()).toHaveTextContent(`2018 Ford F-150: 1 notice handled, ${before} still open`);
    cleanup(); await open();
    expect(more('2018 Ford F-150')).toBe(before - 1);
  });

  it('when all are handled it does not say that nothing matched, and a new notice shows up', async () => {
    live = () => ({ status: 200, body: { results: [NEW_NHTSA({ Make: 'ACME', Model: 'ROVER' })] } });
    await open(); addVehicle('2018', 'Acme', 'Rover'); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded.'));
    exorciseTop('2018 Acme Rover');
    expect(screen.queryByRole('region', { name: 'Not checked or nothing found' })).toBeNull();
    expect(activeRecalls()).toHaveTextContent(/you marked every one/i);
    expect(activeRecalls()).toHaveTextContent(/does not mean/i);
    live = () => ({ status: 200, body: { results: [NEW_NHTSA({ Make: 'ACME', Model: 'ROVER', NHTSACampaignNumber: '99V002000' })] } });
    press('Check live data');
    await waitFor(() => expect(within(activeRecalls()).getByText('2018 Acme Rover')).toBeInTheDocument());
  });

  it('the car seat note stays', async () => {
    await open(); addItem('infant car seat'); exorciseTop('infant car seat');
    expect(row('infant car seat').getByText('Not checked')).toBeInTheDocument();
  });
});

describe('wording and links that carry the warning', () => {
  it('car seat form says it cannot check them, with the official link', async () => {
    await open();
    const form = screen.getByRole('form', { name: /car seat/i });
    expect(form).toHaveTextContent(/cannot check car seats/i);
    expect(within(form).getByRole('link')).toHaveAttribute('href', 'https://www.nhtsa.gov/recalls');
  });

  it('a covered product without a notice: "Nothing found", and that it does not mean safe', async () => {
    await open(); addItem('baby zorblax');
    const r = row('baby zorblax');
    expect(r.getByText('Nothing found')).toBeInTheDocument();
    expect(r.getByText(/does not mean the product is safe/i)).toBeInTheDocument();
    expect(r.getByRole('link')).toHaveAttribute('href', 'https://www.cpsc.gov/Recalls');
    expect(document.querySelector('.summary-bar')).toBeNull();
  });

  it('the summary and the house count what was not checked', async () => {
    await open(); addSeat(); addItem('electric toaster');
    expect(document.querySelector('.summary-bar')).toHaveTextContent('2 items not checked');
    expect(document.querySelector('.haunted-house, [class*="house"]')).toHaveTextContent(/not checked/i);
  });

  it('one source missing: says which, and sends a vehicle to NHTSA', async () => {
    snapshotOk = url => url.includes('cpsc');
    await open(); addVehicle('2018', 'Ford', 'F-150');
    expect(screen.getByRole('note', { name: 'What this page can check' })).toHaveTextContent('did not load (NHTSA)');
    expect(row('2018 Ford F-150').getByText('Not checked')).toBeInTheDocument();
    expect(row('2018 Ford F-150').getByRole('link')).toHaveAttribute('href', 'https://www.nhtsa.gov/recalls');
  });

  it('vehicle data missing: a vehicle outside the copy is told the data did not load, not that the copy lacks it', async () => {
    snapshotOk = url => url.includes('cpsc');
    await open(); addVehicle('2021', 'Toyota', 'Corolla');
    expect(row('2021 Toyota Corolla').getByText(/did not load/i)).toBeInTheDocument();
  });

  it('every product the note names is really covered', async () => {
    await open();
    for (const name of ['dresser', 'bunk bed', 'space heater', 'pressure cooker', 'power bank', 'hair dryer', 'high chair', 'stroller', 'crib']) addItem(name);
    expect(screen.queryByRole('region', { name: 'Not checked or nothing found' })).toBeNull();
  });

  it('Reset forgets that a live check was made', async () => {
    live = () => ({ status: 200, body: [NEW_CPSC('Toasters')] });
    await open(); press('Load demo home'); press('Check live data');
    await waitFor(() => expect(liveStatus()).not.toHaveTextContent('Checking'));
    press('Reset'); press('Load demo home');
    expect(liveStatus()).toBeNull();
  });

  it('the older of the two dates is shown', async () => {
    nhtsaDate = '2027-01-15T00:00:00Z';
    await open();
    expect(screen.getByRole('note', { name: 'What this page can check' })).toHaveTextContent('December 3, 2026');
  });

  it('while loading it does not say that nothing matched', () => {
    render(<App />); addItem('infant crib');
    expect(activeRecalls()).not.toHaveTextContent(/no matching notice/i);
  });

  it('loading the demo home twice does not double its items', async () => {
    await open(); press('Load demo home'); const before = more('pickup truck');
    press('Load demo home');
    expect(more('pickup truck')).toBe(before);
  });
});
