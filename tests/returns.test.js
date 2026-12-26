/* Return on capital (the extension's docs/plans/return-on-capital.md):
 * the rows of Money → Return from lots and sales, your share, sales left
 * out, never sold, sold outside viagogo, money locked now, and grouping. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { lotsOf } from '../src/lib/lots.js';
import { buildView } from '../src/lib/model.js';
import { returnRows, groupRows, periodFrom, inPeriod, GROUPS } from '../src/lib/returns.js';
import { SK } from '../src/lib/sk.js';
import { demoMirror, ME } from '../src/lib/demo.js';

const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg || ''} ${a} ≈ ${b}`);
const NOW = Date.parse('2026-11-30T10:00:00');
const SOON = Date.parse('2026-12-20T20:00:00');
const PAST = Date.parse('2026-11-25T20:00:00');
const ev = { key: 'e1', num: 1, vgEventId: '555', time: SOON, info: { name: 'Albania vs Serbia' }, sectors: [{ id: '1', code: 'A1', price: null }] };
const old = { key: 'e0', num: 2, vgEventId: '444', time: PAST, info: { name: 'Coldplay' }, sectors: [{ id: '1', code: 'B2', price: null }] };
const lekOf = (amount, currency) => (currency === 'USD' ? amount * 100 : amount);
const isPaid = s => s.status === 'Complete';
const lot = (id, qty, price, boughtOn, assigned, extra) => ({ id, eventKey: 'e1', sectorId: '1', qty, price, currency: 'ALL', spentAll: price * qty,
  boughtOn, createdAt: 1, assigned: Object.assign({ listings: {}, sales: {} }, assigned), ...extra });
/* a sale with its money worked out (lib/model.js saleMoneyOf) */
const sale = (id, tickets, costL, payoutL, soldOn, depositOn, extra) => ({ id, eventKey: 'e1', vgEventId: '555', listingId: null, tickets,
  status: 'Complete', soldOn, section: 'A1', title: 'Albania vs Serbia',
  money: { missing: null, costL, payoutL, profitL: payoutL - costL, depositId: depositOn ? 'd1' : null, rateDay: depositOn || '2026-11-30' }, ...extra });
const view = (purchases, sales, events = [ev]) => ({
  sales, inventory: lotsOf({ events, purchases, listings: [], sales, lekOf, isPaid, now: NOW })
});
const rows = (v, o) => returnRows(v, Object.assign({ weight: 50, today: NOW }, o));

/* the owner's example: A 1,000 → 3,000 (sold day 5, bank day 20), B 5,000 → 8,000 (11, 15) */
const exampleView = () => view(
  [lot('pA', 1, 1000, '2026-11-01', { sales: { SA: 1 } }), lot('pB', 1, 5000, '2026-11-01', { sales: { SB: 1 } }, { boughtFrom: 'ebileta', accountId: 'acc1' })],
  [sale('SA', 1, 1000, 3000, '2026-11-06', '2026-11-21'), sale('SB', 1, 5000, 8000, '2026-11-12', '2026-11-16')]
);

test('the owner\'s example: each sale\'s two clocks and its return per day', () => {
  const r = rows(exampleView());
  assert.equal(r.items.length, 2);
  const a = r.items.find(x => x.sale.id === 'SA'), b = r.items.find(x => x.sale.id === 'SB');
  assert.deepEqual([a.soldDays, a.cashDays, a.days], [5, 20, 12.5]);
  near(a.perDay, 0.16);
  assert.deepEqual([b.soldDays, b.cashDays, b.days], [11, 15, 13]);
  near(b.perDay, 0.6 / 13);
  assert.equal(a.out, false);
  assert.equal(a.boughtOn, '2026-11-01');
  assert.match(a.label, /^\[1\] Albania vs Serbia · A1 · sale SA$/);
  const sold = rows(exampleView(), { weight: 100 });
  near(sold.items.find(x => x.sale.id === 'SA').perDay, 0.4, 'all on the sold date');
});

test('a sale still out: the cash clock runs to today and its cost is money locked', () => {
  const v = view([lot('p1', 2, 1000, '2026-11-10', { sales: { S1: 2 } })], [sale('S1', 2, 2000, 3000, '2026-11-20', null, { status: 'Get Paid' })]);
  const r = rows(v);
  const x = r.items[0];
  assert.equal(x.out, true);
  assert.equal(x.cashDays, 20, 'Nov 10 → Nov 30');
  assert.equal(r.locked.outL, 2000);
  assert.equal(r.locked.outDays, 20);
});

test('left out: no lot behind it (R8), or money that cannot be worked out', () => {
  const v = view([lot('p1', 1, 1000, '2026-11-01', { sales: { S2: 1 } })],
    [sale('S1', 1, 1000, 3000, '2026-11-06', null), sale('S2', 1, null, 3000, '2026-11-06', null, { money: { missing: 'rate' } })]);
  const r = rows(v);
  assert.equal(r.items.length, 0);
  assert.deepEqual(r.noLot.map(s => s.id), ['S1']);
  assert.deepEqual(r.noMoney.map(s => s.id), ['S2']);
});

test('your share only (R13): part of it someone else\'s halves the money; all theirs is left out', () => {
  const half = { parts: [{ key: '' }, { key: 'u2' }], own: 0.5, ownUnits: 1, total: 2 };
  const none = { parts: [{ key: 'u2' }], own: 0, ownUnits: 0, total: 2 };
  const v = view([lot('p1', 2, 1000, '2026-11-01', { sales: { S1: 2 } }), lot('p2', 2, 1000, '2026-11-01', { sales: { S2: 2 } })],
    [sale('S1', 2, 2000, 4000, '2026-11-06', '2026-11-11', { part: half }), sale('S2', 2, 2000, 4000, '2026-11-06', '2026-11-11', { part: none })]);
  const r = rows(v);
  assert.equal(r.items.length, 1);
  assert.deepEqual([r.items[0].costL, r.items[0].payoutL], [1000, 2000]);
  near(r.items[0].ret, 1, 'the return stays the same');
});

test('never sold (R15): −100%, both clocks from the purchase to the event day', () => {
  const p = lot('p9', 3, 2000, '2026-11-05', {}, { eventKey: 'e0' });
  const r = rows(view([p], [], [ev, old]));
  assert.equal(r.items.length, 1);
  const x = r.items[0];
  assert.equal(x.kind, 'unsold');
  assert.equal(x.costL, 6000);
  assert.equal(x.ret, -1);
  assert.deepEqual([x.soldDays, x.cashDays, x.on], [20, 20, '2026-11-25']);
  assert.match(x.label, /Coldplay · B2 · not sold$/);
});

test('sold outside viagogo: its own day and lek, paid in hand', () => {
  const p = lot('p3', 2, 1000, '2026-11-01', { other: [{ id: 'o1', qty: 1, lek: 2500, on: '2026-11-04', where: 'to a friend' }] });
  const r = rows(view([p], []));
  const x = r.items.find(i => i.kind === 'other');
  assert.ok(x);
  assert.deepEqual([x.costL, x.payoutL, x.soldDays, x.cashDays, x.out], [1000, 2500, 3, 3, false]);
  assert.match(x.label, /sold to a friend$/);
  assert.equal(r.locked.stockL, 1000, 'the other ticket is still in hand');
  assert.equal(r.locked.stockDays, 29);
});

test('a sale from two lots: days averaged by cost; split by lot when grouped by lot (R9)', () => {
  const a = lot('pa', 1, 3000, '2026-11-01', { sales: { S1: 1 } });
  const b = lot('pb', 1, 1000, '2026-11-09', { sales: { S1: 1 } });
  const r = rows(view([a, b], [sale('S1', 2, 4000, 8000, '2026-11-11', '2026-11-11')]));
  const x = r.items[0];
  near(x.soldDays, (3000 * 10 + 1000 * 2) / 4000);
  assert.equal(x.lot.id, 'pa', 'the main lot: the one that cost the most');
  const byLot = groupRows(r.items, 'lot', { weight: 50, today: NOW });
  assert.equal(byLot.length, 2);
  const ga = byLot.find(g => g.key === 'pa'), gb = byLot.find(g => g.key === 'pb');
  assert.deepEqual([ga.costL, ga.payoutL, ga.days], [3000, 4000, 10]);
  assert.deepEqual([gb.costL, gb.payoutL, gb.days], [1000, 4000, 2]);
});

test('Group by: every option groups, and the totals are money-weighted (R19)', () => {
  const r = rows(exampleView());
  assert.equal(groupRows(r.items, 'sale'), null, 'each sale: no groups');
  for (const [k] of GROUPS.slice(1)) assert.ok(Array.isArray(groupRows(r.items, k, { accounts: [{ id: 'acc1', email: 'buyer@example.com' }] })), k);
  const byEvent = groupRows(r.items, 'event');
  assert.equal(byEvent.length, 1);
  near(byEvent[0].perDay, 5000 / (1000 * 12.5 + 5000 * 13));
  const bySite = groupRows(r.items, 'site');
  assert.deepEqual(bySite.map(g => g.label).sort(), ['Not said', SK.events.sellerLabel('ebileta')].sort());
  const byAccount = groupRows(r.items, 'account', { accounts: [{ id: 'acc1', email: 'buyer@example.com' }] });
  assert.ok(byAccount.some(g => g.label === 'buyer@example.com'));
  assert.deepEqual(groupRows(r.items, 'month').map(g => g.label), ['November 2026']);
  assert.deepEqual(groupRows(r.items, 'section').map(g => g.label), ['A1 · [1] Albania vs Serbia']);
});

test('periods: from the first of the month or the year', () => {
  const now = new Date(2026, 11, 18);
  assert.equal(periodFrom('month', now), '2026-12-01');
  assert.equal(periodFrom('year', now), '2026-01-01');
  assert.equal(periodFrom('all', now), '');
  assert.equal(inPeriod({ on: '2026-11-30' }, '2026-12-01'), false);
  assert.equal(inPeriod({ on: '2026-12-01' }, '2026-12-01'), true);
});

test('the demo data builds its rows without a hitch', () => {
  const v = buildView(demoMirror(), ME);
  const r = returnRows(v, { weight: 50 });
  assert.ok(Array.isArray(r.items));
  for (const x of r.items) {
    assert.ok(Number.isFinite(x.perDay), x.label);
    assert.ok(x.label);
  }
  for (const [k] of GROUPS.slice(1)) groupRows(r.items, k, { events: v.events, accounts: v.accounts, weight: 50 });
});
