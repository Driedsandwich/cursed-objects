import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, render, screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react';
import App from '../../src/ui/app';
import cpsc from '../../public/data/cpsc.json';
import nhtsa from '../../public/data/nhtsa.json';
import { fullCpscList } from '../fixtures/cpsc-list';

type Handler = (url: string) => { status: number; body: unknown } | 'network-error';
type LiveReply = ReturnType<Handler>;
let live: (url: string) => LiveReply | Promise<LiveReply>;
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
    const r = await live(url);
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
  const list = screen.getByRole('region', { name: 'What this page did not check' });
  return within(within(list).getByText(name).closest('li')!);
};
const activeRecalls = () => screen.getByRole('region', { name: 'Active recalls' });

describe('uploading an order history CSV', () => {
  const form = () => screen.getByRole('form', { name: 'Upload order history CSV' });
  const stored = () => JSON.parse(localStorage.getItem('cursed-objects-v1')!);
  const names = () => stored().items.map((item: { name: string }) => item.name);
  function upload(csv: string) {
    fireEvent.change(within(form()).getByLabelText(/CSV file/), {
      target: { files: [new File([csv], 'orders.csv', { type: 'text/csv' })] },
    });
  }

  it('shows both readings before saving a quoted Japanese name with a comma and a line break', async () => {
    await open();
    upload('item_name,quantity\r\n"木の椅子, 白\r\n折りたたみ",1');
    const quoted = await within(form()).findByRole('button', { name: 'Read as 1 item (with quotes)' });
    expect(within(form()).getByRole('button', { name: 'Read as 2 items (line by line)' })).toBeVisible();
    expect(within(form()).getAllByRole('listitem').map(li => li.textContent))
      .toEqual(['木の椅子, 白\n折りたたみ', '木の椅子', '折りたたみ']);
    expect(names()).toEqual([]);
    type('Assign room', 'Bedroom');
    fireEvent.click(quoted);
    expect(names()).toEqual(['木の椅子, 白\n折りたたみ']);
    expect(stored().rooms).toEqual([{ itemId: stored().items[0].id, room: 'Bedroom' }]);
    expect(within(form()).getByRole('status')).toHaveTextContent('Added 1 item(s) from CSV.');
    expect(within(form()).queryByRole('button', { name: /Read as/ })).toBeNull();
  });

  it('keeps the two orders when the user chooses line by line for a stray closing quote', async () => {
    await open();
    upload('id,item_name,quantity\n1,"infant crib,1\n2,space heater",1');
    const recovered = await within(form()).findByRole('button', { name: 'Read as 2 items (line by line)' });
    expect(within(form()).getAllByRole('listitem').map(li => li.textContent))
      .toEqual(['infant crib,1\n2,space heater', 'infant crib', 'space heater']);
    expect(names()).toEqual([]);
    fireEvent.click(recovered);
    expect(names()).toEqual(['infant crib', 'space heater']);
  });

  it('asks when the item count is the same but the names differ', async () => {
    await open();
    upload('id,item_name,quantity\n1,"木の椅子, 白\n続き",');
    const quoted = await within(form()).findByRole('button', { name: 'Read as 1 item (with quotes)' });
    expect(within(form()).getByRole('button', { name: 'Read as 1 item (line by line)' })).toBeVisible();
    expect(names()).toEqual([]);
    fireEvent.click(quoted);
    expect(names()).toEqual(['木の椅子, 白\n続き']);
  });

  it('registers ordinary quoted fields and recovers an unclosed quote without a choice', async () => {
    await open();
    upload('note,item_name\n"a, b\nc, d","Crib, white"\n,"5"" shelf"\n,"two\nlines"\nmissing,');
    expect(await within(form()).findByRole('status'))
      .toHaveTextContent('Added 3 item(s) from CSV. 1 row(s) without a name were not added.');
    expect(names()).toEqual(['Crib, white', '5" shelf', 'two\nlines']);
    upload('item_name,quantity\n"棚,1\n机,1');
    expect(await within(form()).findByRole('status')).toHaveTextContent('Added 2 item(s) from CSV.');
    expect(names()).toEqual(['Crib, white', '5" shelf', 'two\nlines', '棚', '机']);
    expect(within(form()).queryByRole('button', { name: /Read as/ })).toBeNull();
  });

  it('does not add a pending CSV after Reset or after selecting another file', async () => {
    await open();
    const csv = 'item_name,quantity\n"木の椅子, 白\n折りたたみ",1';
    upload(csv);
    await within(form()).findByRole('button', { name: /Read as 1 item/ });
    press('Reset');
    expect(within(form()).queryByRole('button', { name: /Read as/ })).toBeNull();
    expect(names()).toEqual([]);
    upload(csv);
    await within(form()).findByRole('button', { name: /Read as 1 item/ });
    upload('');
    expect(await within(form()).findByRole('alert')).toHaveTextContent('No items found.');
    expect(within(form()).queryByRole('button', { name: /Read as/ })).toBeNull();
    expect(names()).toEqual([]);
  });

  it('previews every name in a large ambiguous file and saves only the chosen reading', async () => {
    await open();
    const rows = Array.from({ length: 300 }, (_, i) => `注文 ${i + 1},1`);
    upload(['item_name,quantity', '"木の椅子, 白', '折りたたみ",1', ...rows].join('\n'));
    const quoted = await within(form()).findByRole('button', { name: 'Read as 301 items (with quotes)' });
    expect(within(form()).getByRole('button', { name: 'Read as 302 items (line by line)' })).toBeVisible();
    expect(within(form()).getAllByText('注文 300')).toHaveLength(2);
    expect(names()).toEqual([]);
    fireEvent.click(quoted);
    expect(names()).toEqual(['木の椅子, 白\n折りたたみ', ...rows.map(row => row.split(',')[0])]);
  });
});

describe('car seat manufacture dates', () => {
  it('requires the date and keeps a Japanese model and its exact date after reload', async () => {
    await open();
    type('Seat model', '星のシート');
    press('Add car seat');
    expect(screen.getByText('Manufacture date is required.')).toBeInTheDocument();
    expect(screen.queryByText('星のシート car seat')).toBeNull();
    type('Manufacture date', '2024-02-29');
    press('Add car seat');
    addSeat();
    const check = () => {
      expect(row('星のシート car seat').getByText('2024-02-29')).toBeInTheDocument();
      expect(row('Example car seat').getByText('2024-05-01')).toBeInTheDocument();
      expect(row('星のシート car seat').getByText('Not checked')).toBeInTheDocument();
    };
    check();
    const stored = JSON.parse(localStorage.getItem('cursed-objects-v1')!);
    expect(stored.items.map((item: { manufactureDate: string }) => item.manufactureDate))
      .toEqual(['2024-02-29', '2024-05-01']);
    cleanup(); await open();
    check();
    press('Check live data');
    expect(await screen.findByText('Nothing here can be looked up live.')).toBeInTheDocument();
    expect(calledUrls()).toEqual([]);
  });

  it('shows a previous version’s seat as not recorded and preserves its saved data', async () => {
    const seat = { id: 'old-seat', name: '前のシート car seat', category: 'car-seat', model: '前のシート' };
    localStorage.setItem('cursed-objects-v1', JSON.stringify({
      items: [seat], rooms: [{ itemId: seat.id, room: 'Nursery' }],
      exorcised: [], tickedSteps: {}, liveStatus: 'idle',
    }));
    await open();
    expect(row(seat.name).getByText('Manufacture date: Not recorded')).toBeInTheDocument();
    const stored = JSON.parse(localStorage.getItem('cursed-objects-v1')!);
    expect(stored.items).toEqual([seat]);
    addItem('baby car seat');
    expect(row('baby car seat').getAllByText(/Manufacture date:/)).toHaveLength(1);
  });
});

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

  it('a covered product shows its notices, and still says that a car seat was not checked', async () => {
    await open(); addItem('infant crib');
    expect(within(activeRecalls()).getByText('infant crib')).toBeInTheDocument();
    expect(row('infant crib').getByText('Checked as a product only')).toBeInTheDocument();
    expect(document.querySelector('.summary-bar')).not.toHaveTextContent(/not checked/);
  });

  it('a car seat under any other name: its row says so and links to NHTSA, before and after a live check', async () => {
    live = () => ({ status: 200, body: fullCpscList(NEW_CPSC('Toasters')) });
    const names = ['toddler booster', 'baby car booster', 'infant travel system', 'infant car bed', 'infant bucket seat', 'Graco travel system stroller', 'Graco SnugRide 35', 'Silverado'];
    await open(); names.forEach(addItem);
    const check = () => names.forEach(name => {
      expect(row(name).getByText(/child car seat was not checked/)).toBeInTheDocument();
      expect(row(name).getByRole('link', { name: /NHTSA/ })).toHaveAttribute('href', 'https://www.nhtsa.gov/recalls');
    });
    check(); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded.'));
    check();
  });

  it('food and medicine are said not to be in the data', async () => {
    await open(); addItem('infant formula');
    expect(row('infant formula').getByText('Not checked')).toBeInTheDocument();
    expect(row('infant formula').getByText(/food, medicine and cosmetics are not in this data/i)).toBeInTheDocument();
  });

  it('items with the same note share one entry', async () => {
    await open(); addItem('electric kettle'); addItem('garden hose');
    expect(row('electric kettle').getByText('garden hose')).toBeInTheDocument();
  });

  it('the summary counts every open notice, not only the ones shown', async () => {
    await open(); addVehicle('2018', 'Ford', 'F-150');
    expect(document.querySelector('.summary-bar')).toHaveTextContent(`the 1 notice shown, and ${more('2018 Ford F-150')} more open`);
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
    press('Reset'); addItem('infant crib');
    expect(row('infant crib').getByText('Not checked')).toBeInTheDocument();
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
    live = url => isCpsc(url) ? { status: 200, body: fullCpscList(NEW_CPSC('Toasters')) } : 'network-error';
    const before = await openWithWarnings(); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Some live lookups failed'));
    expect(liveStatus()).toHaveTextContent('Not looked up: 2018 Ford F-150.');
    expectKept(before);
  });

  it('keeps completed coverage visible while a replacement lookup is pending', async () => {
    const products = { status: 200, body: fullCpscList(NEW_CPSC('Garden Hoses')) };
    const vehicle = { status: 200, body: { Count: 0, results: [] } };
    live = url => isCpsc(url) ? products : vehicle;
    await open(); addItem('electric kettle'); addItem('garden hose'); addVehicle('2021', 'Toyota', 'Corolla');
    press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded.'));

    let finishVehicle!: (reply: LiveReply) => void;
    const pending = new Promise<LiveReply>(resolve => { finishVehicle = resolve; });
    live = url => isCpsc(url) ? products : pending;
    press('Check live data');
    expect(screen.getByRole('button', { name: 'Checking…' })).toBeDisabled();
    expect(row('electric kettle').getByText('No product notice matched')).toBeInTheDocument();
    expect(row('garden hose').getByText('Checked as a product only')).toBeInTheDocument();
    expect(row('2021 Toyota Corolla').getByText('Not confirmed')).toBeInTheDocument();

    finishVehicle(vehicle);
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded.'));
    expect(row('2021 Toyota Corolla').getByText('Not confirmed')).toBeInTheDocument();
  });

  it('a failed retry keeps live notices but no longer counts products as checked', async () => {
    live = () => ({ status: 200, body: fullCpscList(NEW_CPSC('Garden Hoses')) });
    await open(); addItem('electric kettle'); addItem('garden hose'); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded.'));
    expect(row('electric kettle').getByText('No product notice matched')).toBeInTheDocument();
    expect(row('garden hose').getByText('Checked as a product only')).toBeInTheDocument();

    live = () => 'network-error';
    press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live update failed'));
    expect(within(activeRecalls()).getByText('garden hose')).toBeInTheDocument();
    expect(row('electric kettle').getByText('Not checked')).toBeInTheDocument();
    expect(row('garden hose').getByText('Only partly checked')).toBeInTheDocument();
    expect(document.querySelector('.summary-bar')).toHaveTextContent('2 items not checked');
  });

  it('an incomplete retry replaces an earlier empty answer only for the affected vehicle', async () => {
    live = () => ({ status: 200, body: { Count: 0, results: [] } });
    await open(); addVehicle('2021', 'Toyota', 'Corolla'); addVehicle('2022', 'Toyota', 'Corolla');
    press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded.'));
    expect(row('2021 Toyota Corolla').getByText('Not confirmed')).toBeInTheDocument();

    live = url => ({ status: 200, body: { Count: url.includes('modelYear=2021') ? 1 : 0, results: [] } });
    press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Not looked up: 2021 Toyota Corolla.'));
    expect(row('2021 Toyota Corolla').getByText('Not checked')).toBeInTheDocument();
    expect(row('2022 Toyota Corolla').getByText('Not confirmed')).toBeInTheDocument();
  });

  it('a truncated CPSC list keeps existing warnings, adds readable notices and names unchecked products', async () => {
    live = url => ({ status: 200, body: isCpsc(url) ? [NEW_CPSC('Infant Cribs')] : { results: [NEW_NHTSA()] } });
    const before = await openWithWarnings(); addItem('electric kettle'); press('Check live data');
    await waitFor(() => expect(liveStatus()).not.toBeNull());
    expectKept(before);
    expect(more('infant crib')).toBe(before.crib + 1);
    expect(liveStatus()).toHaveTextContent('Some live lookups failed');
    expect(liveStatus()).toHaveTextContent('Not looked up: infant crib, electric kettle.');
    expect(row('electric kettle').getByText('Not checked')).toBeInTheDocument();
  });

  it('a notice that cannot be read: the readable ones are kept, and the lookup does not count as done', async () => {
    live = () => ({ status: 200, body: fullCpscList(NEW_CPSC('Electric Toasters'), { RecallID: 1 }) });
    await open(); addItem('electric toaster'); addItem('garden hose'); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Some live lookups failed'));
    expect(within(activeRecalls()).getByText('electric toaster')).toBeInTheDocument();
    expect(row('garden hose').getByText('Not checked')).toBeInTheDocument();
  });

  it('no vehicle in the list: NHTSA is not asked, and its saved notices stay', async () => {
    live = () => ({ status: 200, body: fullCpscList(NEW_CPSC('Toasters')) });
    await open(); addItem('infant crib'); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded.'));
    expect(calledUrls().every(isCpsc)).toBe(true);
    addVehicle('2018', 'Ford', 'F-150');
    expect(within(activeRecalls()).getByText('2018 Ford F-150')).toBeInTheDocument();
  });

  it('success adds the new notice to the saved ones', async () => {
    live = url => ({ status: 200, body: isCpsc(url) ? fullCpscList(NEW_CPSC('Infant Cribs')) : { results: [NEW_NHTSA()] } });
    const before = await openWithWarnings(); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded.'));
    expect(more('infant crib')).toBe(before.crib + 1);
    expect(more('2018 Ford F-150')).toBe(before.truck + 1);
  });
});

describe('Check live data: what it says about each item', () => {
  it('fetches the CPSC list once and sends no item name', async () => {
    live = () => ({ status: 200, body: fullCpscList(NEW_CPSC('Toasters')) });
    await open(); addItem('infant crib'); addItem('electric kettle'); addItem('car seat adapter'); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded.'));
    expect(calledUrls()).toEqual(['https://www.saferproducts.gov/RestWebServices/Recall?format=json']);
    expect(row('electric kettle').getByText('No product notice matched')).toBeInTheDocument();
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

  it('does not report an empty NHTSA reply as finished when Count says notices are missing', async () => {
    live = () => ({ status: 400, body: { Count: 2, results: [] } });
    await open(); addVehicle('2018', 'Acme', 'Rover'); press('Check live data');
    await waitFor(() => expect(liveStatus()).not.toBeNull());
    expect(liveStatus()).toHaveTextContent('Not looked up: 2018 Acme Rover.');
    expect(row('2018 Acme Rover').getByText('Not checked')).toBeInTheDocument();
  });

  it('keeps the readable NHTSA notices when Count says the reply is incomplete', async () => {
    live = () => ({ status: 200, body: { Count: 2, results: [NEW_NHTSA({ Make: 'ACME', Model: 'ROVER' })] } });
    await open(); addVehicle('2018', 'Acme', 'Rover'); press('Check live data');
    await waitFor(() => expect(liveStatus()).not.toBeNull());
    expect(within(activeRecalls()).getByText('2018 Acme Rover')).toBeInTheDocument();
    expect(liveStatus()).toHaveTextContent('Not looked up: 2018 Acme Rover.');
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
    live = () => ({ status: 200, body: fullCpscList(NEW_CPSC('Electric Toasters'), NEW_CPSC('Garden Hoses', 99002)) });
    await open(); addItem('electric toaster'); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded.'));
    await waitFor(() => expect(JSON.parse(localStorage.getItem('cursed-objects-v1')!).live).toHaveLength(1));
    cleanup(); await open();
    expect(within(activeRecalls()).getByText('electric toaster')).toBeInTheDocument();
    press('Reset'); addItem('electric toaster');
    expect(row('electric toaster').getByText('Not checked')).toBeInTheDocument();
  });
});

describe('what the browser keeps', () => {
  const stored = () => JSON.parse(localStorage.getItem('cursed-objects-v1')!);

  it('a saved notice that CPSC extended under the same number still warns after a reload', async () => {
    const old = cpsc.records.find(r => r.productNames.length > 0)!;
    live = () => ({ status: 200, body: fullCpscList({ ...NEW_CPSC('Electric Toasters'), RecallID: Number(old.id), RecallNumber: old.id }) });
    await open(); addItem('electric toaster'); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded.'));
    await waitFor(() => expect(stored().live).toHaveLength(1));
    expect(stored().liveAt > cpsc.fetchedAt).toBe(true);
    cleanup(); await open();
    expect(within(activeRecalls()).getByText('electric toaster')).toBeInTheDocument();
  });

  it('keeps updated CPSC text after a reload when the item matches only the saved name', async () => {
    const saved = cpsc.records[0]!;
    const mockFetch = vi.mocked(fetch);
    const originalFetch = mockFetch.getMockImplementation()!;
    let savedAvailable = true;
    mockFetch.mockImplementation(input => input === './data/cpsc.json'
      ? Promise.resolve(savedAvailable
        ? Response.json({ fetchedAt: '2020-01-01T00:00:00Z', records: [saved] })
        : new Response('', { status: 503 }))
      : originalFetch(input));
    const updated = {
      ...NEW_CPSC('Infant Rockers', Number(saved.id)),
      Description: 'The recall now covers additional production dates.',
    };
    live = () => ({ status: 200, body: fullCpscList(updated) });
    const itemName = saved.productNames[0]!;
    const expectUpdatedNotice = () => {
      fireEvent.click(within(activeRecalls()).getByText(itemName));
      expect(screen.getByRole('dialog')).toHaveTextContent(updated.Description);
    };

    await open(); addItem(itemName); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded.'));
    expectUpdatedNotice();
    cleanup(); await open();
    expectUpdatedNotice();
    savedAvailable = false;
    cleanup(); await open();
    expectUpdatedNotice();
  });

  it('keeps a live model-number match if a newer saved copy later fails to load', async () => {
    const notice = {
      ...NEW_CPSC('Travel Toasters'),
      Products: [{ Name: 'Travel Toasters', Model: 'AC100' }],
    };
    const mockFetch = vi.mocked(fetch);
    const originalFetch = mockFetch.getMockImplementation()!;
    let savedReply = () => Response.json({ fetchedAt: cpsc.fetchedAt, records: [] });
    mockFetch.mockImplementation(input => input === './data/cpsc.json'
      ? Promise.resolve(savedReply())
      : originalFetch(input));
    live = () => ({ status: 200, body: fullCpscList(notice) });
    await open(); addItem('AC100'); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded.'));
    expect(within(activeRecalls()).getByText('AC100')).toBeInTheDocument();
    await waitFor(() => expect(stored().live).toHaveLength(1));

    const kept = stored();
    const fetchedAt = new Date(Date.parse(kept.liveAt) + 1).toISOString();
    nhtsaDate = fetchedAt;
    savedReply = () => Response.json({ fetchedAt, records: [{ ...kept.live[0], modelNumbers: [] }] });
    cleanup(); await open();
    expect(within(activeRecalls()).queryByText('AC100')).toBeNull();

    savedReply = () => new Response('', { status: 503 });
    cleanup(); await open();
    expect(within(activeRecalls()).getByText('AC100')).toBeInTheDocument();
  });

  it('keeps a match on a product name only the newer saved copy lists if that copy later fails to load', async () => {
    const notice = { ...NEW_CPSC('Travel Toasters'), Title: 'Acme recalls kitchen appliances' };
    const mockFetch = vi.mocked(fetch);
    const originalFetch = mockFetch.getMockImplementation()!;
    let savedReply = () => Response.json({ fetchedAt: cpsc.fetchedAt, records: [] });
    mockFetch.mockImplementation(input => input === './data/cpsc.json'
      ? Promise.resolve(savedReply())
      : originalFetch(input));
    live = () => ({ status: 200, body: fullCpscList(notice) });
    await open(); addItem('Travel Toaster'); addItem('Waffle Iron'); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded.'));
    expect(within(activeRecalls()).queryByText('Waffle Iron')).toBeNull();
    await waitFor(() => expect(stored().live).toHaveLength(1));

    const kept = stored();
    const fetchedAt = new Date(Date.parse(kept.liveAt) + 1).toISOString();
    nhtsaDate = fetchedAt;
    savedReply = () => Response.json({
      fetchedAt, records: [{ ...kept.live[0], productNames: ['Travel Toasters', 'Waffle Irons'] }],
    });
    cleanup(); await open();
    expect(within(activeRecalls()).getByText('Waffle Iron')).toBeInTheDocument();

    savedReply = () => new Response('', { status: 503 });
    cleanup(); await open();
    expect(within(activeRecalls()).getByText('Waffle Iron')).toBeInTheDocument();
  });

  it('does not turn a newer saved title into a stronger product match after a reload', async () => {
    const notice = { ...NEW_CPSC('Electric Toasters'), Title: 'Acme updates electric toaster recall' };
    const mockFetch = vi.mocked(fetch);
    const originalFetch = mockFetch.getMockImplementation()!;
    let savedReply = () => Response.json({ fetchedAt: cpsc.fetchedAt, records: [] });
    mockFetch.mockImplementation(input => input === './data/cpsc.json'
      ? Promise.resolve(savedReply())
      : originalFetch(input));
    live = () => ({ status: 200, body: fullCpscList(notice) });
    const name = 'Acme Travel Toaster';
    await open(); addItem(name); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded.'));
    await waitFor(() => expect(stored().live).toHaveLength(1));

    const kept = stored();
    const fetchedAt = new Date(Date.parse(kept.liveAt) + 1).toISOString();
    nhtsaDate = fetchedAt;
    savedReply = () => Response.json({ fetchedAt, records: [{ ...kept.live[0], title: 'Acme Travel Toaster Recalled' }] });
    for (let i = 0; i < 2; i++) {
      cleanup(); await open();
      fireEvent.click(within(activeRecalls()).getByText(name));
      const dialog = screen.getByRole('dialog');
      expect(dialog).toHaveTextContent('Acme Travel Toaster Recalled');
      expect(dialog).toHaveTextContent('Weak signal');
    }
  });

  it('live notices kept by an earlier version still warn', async () => {
    const found = { ...cpsc.records[0]!, id: '99009', title: 'Acme Recalls Electric Toasters', productNames: ['Electric Toasters'] };
    localStorage.setItem('cursed-objects-v1', JSON.stringify({
      items: [{ id: 'a', name: 'electric toaster', category: 'general' }, { id: 'b', name: 'infant bouncer', category: 'general' }], rooms: [{ itemId: 'a', room: 'Kitchen' }],
      exorcised: [], tickedSteps: {}, snapshot: { cpsc: [...cpsc.records.slice(0, 5), found], nhtsa: [] }, liveStatus: 'ok',
    }));
    await open();
    expect(within(activeRecalls()).getByText('electric toaster')).toBeInTheDocument();
    await waitFor(() => expect(stored().live.map((r: { id: string }) => r.id)).toEqual(['99009']));
  });

  it('of the same notice, the later text is shown: the copy when it was saved after the lookup, else the live one', async () => {
    const crib = cpsc.records.find(r => r.severity === 'death' && /\bcrib/i.test(r.title))!;
    const shown = async (liveAt: string) => {
      localStorage.setItem('cursed-objects-v1', JSON.stringify({
        items: [{ id: 'a', name: crib.title, category: 'general' }], rooms: [{ itemId: 'a', room: 'Nursery' }], exorcised: [], tickedSteps: {},
        live: [{ ...crib, title: `${crib.title} (other text)` }], liveAt, liveStatus: 'ok',
      }));
      await open();
      const seen: string[] = [];
      for (let n = more(crib.title) + 1; n > 0 && !seen.some(t => t.startsWith(crib.title)); n--) {
        fireEvent.click(within(activeRecalls()).getByText(crib.title));
        seen.push(screen.getByRole('dialog').textContent!.includes('(other text)') ? `${crib.title} (other text)` : screen.getByRole('dialog').textContent!.includes(crib.title) ? crib.title : '');
        screen.getAllByRole('checkbox').forEach(c => { if (!(c as HTMLInputElement).checked) fireEvent.click(c); });
        press('Exorcise');
      }
      cleanup();
      return seen.at(-1);
    };
    expect(await shown('')).toBe(crib.title);
    expect(await shown('2026-12-20T00:00:00.000Z')).toBe(`${crib.title} (other text)`);
  });

  it('the other notices are listed with those that have most of the typed words first', async () => {
    await open(); addItem('stroller fan'); addItem('Graco stroller');
    for (const [name, first] of [['stroller fan', /\bfans?\b/i], ['Graco stroller', /\bgraco\b/i]] as const) {
      fireEvent.click(within(activeRecalls()).getByText(name));
      const links = within(screen.getByText(/other recall notices also name/)).getAllByRole('link', { hidden: true });
      expect(links[0]).toHaveTextContent(first);
      press('Close panel');
    }
  });

  it('the detail panel lists the other notices with their official links', async () => {
    await open(); addItem('infant crib');
    const others = more('infant crib');
    fireEvent.click(within(activeRecalls()).getByText('infant crib'));
    const list = within(screen.getByText(/other recall notices also name/)).getAllByRole('link', { hidden: true });
    expect(list).toHaveLength(others);
    expect(new Set(list.map(a => a.getAttribute('href'))).size).toBe(others);
    expect(list.every(a => a.getAttribute('href')!.startsWith('https://www.cpsc.gov/'))).toBe(true);
  });

  it('an item stored twice by an earlier version is counted once', async () => {
    const twice = { id: 'demo-1', name: 'infant crib', category: 'general' };
    localStorage.setItem('cursed-objects-v1', JSON.stringify({ items: [twice, twice], rooms: [], exorcised: [], tickedSteps: {}, liveStatus: 'idle' }));
    await open();
    const counted = more('infant crib');
    press('Reset'); addItem('infant crib');
    expect(counted).toBe(more('infant crib'));
  });

  it('says so when the browser cannot keep the live notices, or anything', async () => {
    live = () => ({ status: 200, body: [NEW_CPSC('Electric Toasters')] });
    await open(); addItem('electric toaster');
    expect(screen.queryByRole('alert')).toBeNull();
    let refuse = (v: string) => v.includes('99001');
    const real = Storage.prototype.setItem;
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k, v) {
      if (refuse(v)) throw new DOMException('full', 'QuotaExceededError');
      real.call(this, k, v);
    });
    press('Check live data');
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/no room for the notices found live/));
    refuse = () => true;
    addItem('lamp');
    expect(screen.getByRole('alert')).toHaveTextContent(/does not let this page save anything/);
    full.mockRestore();
    press('Reset');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('names typed as a product', () => {
  it('a car: says it was not compared with vehicle recalls, and points to NHTSA', async () => {
    await open(); addItem('2018 Ford F-150');
    expect(row('2018 Ford F-150').getByText('Not checked as a vehicle')).toBeInTheDocument();
    expect(row('2018 Ford F-150').getAllByRole('link').map(l => l.getAttribute('href'))).toEqual(['https://www.nhtsa.gov/recalls', 'https://www.cpsc.gov/Recalls']);
  });

  it('a product outside the saved copy keeps its note even when some notice matched', async () => {
    await open(); addItem('laptop battery');
    expect(within(activeRecalls()).getByText('laptop battery')).toBeInTheDocument();
    expect(row('laptop battery').getByText('Only partly checked')).toBeInTheDocument();
    expect(row('laptop battery').getAllByRole('link').map(l => l.getAttribute('href'))).toEqual(['https://www.cpsc.gov/Recalls', 'https://www.nhtsa.gov/recalls']);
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
    expect(screen.queryByRole('region', { name: 'What this page did not check' })).toBeNull();
    expect(activeRecalls()).toHaveTextContent(/you marked every one/i);
    expect(activeRecalls()).toHaveTextContent(/does not mean/i);
    live = () => ({ status: 200, body: { results: [NEW_NHTSA({ Make: 'ACME', Model: 'ROVER', NHTSACampaignNumber: '99V002000' })] } });
    press('Check live data');
    await waitFor(() => expect(within(activeRecalls()).getByText('2018 Acme Rover')).toBeInTheDocument());
  });

  it('a handled notice that CPSC extends under the same number is open again', async () => {
    const notice = { ...NEW_CPSC('Electric Kettles'), Title: 'Acme Recalls Electric Kettles Due to Burn Hazard', Hazards: [{ Name: 'Burn hazard' }] };
    live = () => ({ status: 200, body: [notice] });
    await open(); addItem('electric kettle'); press('Check live data');
    await waitFor(() => expect(within(activeRecalls()).getByText('electric kettle')).toBeInTheDocument());
    exorciseTop('electric kettle');
    expect(activeRecalls()).toHaveTextContent(/you marked every one/i);
    live = () => ({ status: 200, body: [{ ...notice, Title: 'Acme Expands Recall of Electric Kettles After Death' }] });
    press('Check live data');
    await waitFor(() => expect(within(activeRecalls()).getByText('electric kettle')).toBeInTheDocument());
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

  it('a product compared without a match: "No product notice matched", and that it does not mean safe', async () => {
    live = () => ({ status: 200, body: fullCpscList(NEW_CPSC('Toasters')) });
    await open(); addItem('electric kettle'); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded.'));
    const r = row('electric kettle');
    expect(r.getByText('No product notice matched')).toBeInTheDocument();
    expect(r.getByText(/does not mean the product is safe/i)).toBeInTheDocument();
    expect(r.getAllByRole('link').map(l => l.getAttribute('href'))).toEqual(['https://www.cpsc.gov/Recalls', 'https://www.nhtsa.gov/recalls']);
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
    for (const name of ['dresser', 'bunk bed', 'space heater', 'pressure cooker', 'power bank', 'hair dryer', 'high chair', 'stroller', 'crib']) {
      addItem(name);
      expect(row(name).getByText('Checked as a product only')).toBeInTheDocument();
    }
  });

  it('after a successful live check a name that may be a car seat still leads to NHTSA', async () => {
    live = () => ({ status: 200, body: fullCpscList(NEW_CPSC('Hair dryer car booster')) });
    await open(); addItem('car booster'); addItem('Graco SnugRide 35'); press('Check live data');
    await waitFor(() => expect(liveStatus()).toHaveTextContent('Live data loaded'));
    for (const name of ['car booster', 'Graco SnugRide 35']) {
      expect(row(name).getByText(/child car seat was not checked/)).toBeInTheDocument();
      expect(row(name).getByRole('link', { name: /NHTSA/ })).toHaveAttribute('href', 'https://www.nhtsa.gov/recalls');
    }
  });

  it('Reset forgets that a live check was made', async () => {
    live = () => ({ status: 200, body: fullCpscList(NEW_CPSC('Toasters')) });
    await open(); press('Load demo home'); press('Check live data');
    await waitFor(() => expect(liveStatus()).not.toHaveTextContent('Checking'));
    press('Reset'); press('Load demo home');
    expect(liveStatus()).toBeNull();
    addItem('electric toaster');
    expect(row('electric toaster').getByText('Not checked')).toBeInTheDocument();
  });

  it('Reset also forgets it for the demo home, whose items come back under the same ids', async () => {
    snapshotOk = url => url.includes('cpsc');
    live = url => ({ status: 200, body: isCpsc(url) ? fullCpscList(NEW_CPSC('Toasters')) : { results: [] } });
    const unchecked = () => screen.getByRole('region', { name: 'What this page did not check' }).textContent;
    await open(); press('Load demo home'); const before = unchecked();
    press('Check live data');
    await waitFor(() => expect(unchecked()).not.toBe(before));
    press('Reset'); press('Load demo home');
    expect(unchecked()).toBe(before);
  });

  it('ignores a live reply that arrives after Reset', async () => {
    let finishLookup!: (response: Response) => void;
    const delayed = new Promise<Response>(resolve => { finishLookup = resolve; });
    vi.mocked(fetch).mockImplementation(input => isCpsc(String(input))
      ? delayed
      : Promise.resolve(Response.json({ records: [] })));

    await open(); addItem('electric toaster'); press('Check live data');
    expect(screen.getByRole('button', { name: 'Checking…' })).toBeDisabled();
    press('Reset'); addItem('electric toaster');
    expect(row('electric toaster').getByText('Not checked')).toBeInTheDocument();

    await act(async () => {
      finishLookup(Response.json([NEW_CPSC('Electric Toasters')]));
    });
    expect(within(activeRecalls()).queryByText('electric toaster')).not.toBeInTheDocument();
    cleanup(); await open();
    expect(row('electric toaster').getByText('Not checked')).toBeInTheDocument();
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
