/* Inventory: only lots are stock; listings and sales draw on them, and what
 * no lot covers is still to buy. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { lotsOf, sumOf, placedOf, buyOfLots, ticketRows, stillCounted, isQuick, assignedOf } from '../src/lib/lots.js';
import { buildView, pipelineOf } from '../src/lib/model.js';
import { SK } from '../src/lib/sk.js';
import { demoMirror, ME } from '../src/lib/demo.js';

const NOW = Date.parse('2026-11-14T10:00:00');
const SOON = Date.parse('2026-11-20T20:00:00');
const ev = { key: 'e1', num: 1, vgEventId: '555', time: SOON, info: { name: 'Albania vs Serbia' },
  sectors: [{ id: '1', code: 'A1', price: null }, { id: '2', code: 'B2', price: { amount: 2000, currency: 'ALL' } }] };
const lekOf = (amount, currency) => (currency === 'USD' ? amount * 100 : amount);
const isPaid = s => s.status === 'Complete';
let n = 0;
const lot = (qty, price, assigned, extra) => ({ id: 'p' + (++n), eventKey: 'e1', sectorId: '1', qty, price, currency: 'ALL',
  boughtOn: '2026-11-0' + Math.min(9, n), createdAt: n, assigned: Object.assign({ listings: {}, sales: {} }, assigned), ...extra });
const listing = (id, tickets, extra) => ({ id, eventKey: 'e1', vgEventId: '555', sectorId: '1', section: 'A1', tickets, statusKind: 'active', time: SOON,
  currency: 'USD', money: { payoutL: 5000, ratio: 0.9, sellRate: 100 }, ...extra });
const sale = (id, tickets, payoutL, extra) => ({ id, eventKey: 'e1', vgEventId: '555', listingId: null, tickets, status: 'Complete', soldOn: '2026-11-10', time: SOON,
  money: { payoutL }, ...extra });
const run = x => lotsOf(Object.assign({ events: [ev], purchases: [], listings: [], sales: [], lekOf, isPaid, now: NOW }, x));

test('no lots: nothing held, nothing at risk, even with listings and sales', () => {
  const inv = run({ listings: [listing('L1', 4)], sales: [sale('S1', 2, 9000, { listingId: 'L1' })] });
  assert.equal(inv.groups.length, 0);
  assert.deepEqual([inv.total.bought, inv.total.inHand, inv.total.spentL, inv.total.toGoL], [0, 0, 0, 0]);
  assert.equal(inv.toBuy.length, 1);
  assert.deepEqual([inv.toBuy[0].sold, inv.toBuy[0].listed], [2, 4], 'the listing\'s sold and listed tickets are to buy');
});

test('a lot of 10 on one listing: its sales come off it, the rest is listed or free', () => {
  const p = lot(10, 3000, { listings: { L1: 7 } });
  const inv = run({ purchases: [p], listings: [listing('L1', 4)],
    sales: [sale('S1', 2, 9000, { listingId: 'L1' }), sale('S2', 1, 5000, { listingId: 'L1', status: 'Get Paid' })] });
  const x = inv.groups[0].lots[0];
  assert.deepEqual([x.qty, x.sold, x.listed, x.free, x.inHand], [10, 3, 4, 3, 7]);
  assert.equal(x.payoutL, 14000);
  assert.equal(x.unpaidL, 5000, 'the one-ticket sale is not paid yet');
  const t = inv.groups[0].total;
  assert.equal(t.spentL, 30000);
  assert.equal(t.toGoL, 16000);
  assert.equal(t.toGoEachL, 16000 / 7);
  assert.equal(t.ifListedL, -16000 + 4 * 5000);
  assert.ok(Math.abs(t.ask.amount - 16000 / 7 / 100 / 0.9) < 1e-9);
  assert.equal(inv.toBuy.length, 0, 'everything is covered');
});

test('two lots on one listing: the older one sells first; what no lot covers is to buy', () => {
  const a = lot(2, 1000, { listings: { L1: 2 } });
  const b = lot(3, 1000, { listings: { L1: 3 } });
  const inv = run({ purchases: [b, a], listings: [listing('L1', 4)], sales: [sale('S1', 3, 9000, { listingId: 'L1' })] });
  const [x, y] = inv.groups[0].lots.slice().sort((p, q) => p.p.createdAt - q.p.createdAt);
  assert.deepEqual([x.sold, x.listed], [2, 0]);
  assert.deepEqual([y.sold, y.listed], [1, 2]);
  assert.equal(inv.toBuy.length, 1);
  assert.deepEqual([inv.toBuy[0].sold, inv.toBuy[0].listed], [0, 2], 'the listing has 7 tickets in all, the lots 5');
});

test('a sale with no listing is put on a lot by hand; an ended listing gives its tickets back', () => {
  const p = lot(5, null, { sales: { S9: 2 }, listings: { L2: 3 } });
  const inv = run({ purchases: [p], listings: [listing('L2', 3, { statusKind: 'expired' })], sales: [sale('S9', 2, 8000), sale('S8', 1, 4000)] });
  const x = inv.groups[0].lots[0];
  assert.deepEqual([x.sold, x.listed, x.free], [2, 0, 3]);
  assert.equal(x.each, null, 'no price and no price list for A1');
  assert.equal(inv.groups[0].total.unpriced, 5);
  assert.deepEqual(inv.toBuy.map(e => [e.kind, e.qty]), [['sale', 1]], 'the other sale is still to buy');
  assert.equal(placedOf(p), 5);
});

test('the price list prices a lot with none; a past event drops off "To buy"', () => {
  const p = lot(2, null, {}, { sectorId: '2' });
  const past = Object.assign({}, ev, { key: 'e0', vgEventId: '444', time: Date.parse('2026-11-01T20:00:00') });
  const inv = lotsOf({ events: [ev, past], purchases: [p], listings: [listing('L3', 2, { eventKey: 'e0', vgEventId: '444' })], sales: [], lekOf, isPaid, now: NOW });
  assert.equal(inv.groups[0].lots[0].each, 2000);
  assert.equal(inv.toBuy.length, 0);
});

test('a viagogo event nobody tracks: its lot, listings and sales group by viagogo\'s id', () => {
  const p = { id: 'pv', eventKey: null, vgEventId: '777', eventTitle: 'Kosovo vs Sweden', section: 'Lindore', qty: 2, price: 25, currency: 'EUR',
    boughtOn: '2026-11-02', createdAt: 1, assigned: { listings: { LV: 2 }, sales: {} } };
  const inv = run({ purchases: [p], listings: [listing('LV', 1, { eventKey: null, vgEventId: '777', title: 'Kosovo vs Sweden', uploaded: true })],
    sales: [sale('SV', 1, 3000, { eventKey: null, vgEventId: '777', listingId: 'LV' })] });
  const g = inv.byKey['vg:777'];
  assert.equal(g.name, 'Kosovo vs Sweden');
  assert.deepEqual([g.total.sold, g.total.listed, g.total.free], [1, 1, 0]);
  assert.equal(inv.uploaded.length, 0, 'covered: nothing to confirm');
});

test('an uploaded listing no lot covers is offered as a lot; a viagogo id a tracked event is sold on counts as that event', () => {
  const inv = run({ listings: [listing('L5', 2, { eventKey: null, uploaded: true })] });
  assert.equal(inv.uploaded.length, 1);
  assert.equal(inv.uploaded[0].group.key, 'e1');
  assert.equal(inv.keyOf({ vgEventId: '555' }), 'e1');
});

test('sumOf adds events up', () => {
  const t = sumOf([{ bought: 2, inHand: 2, spentL: 100, payoutL: 0 }, { bought: 3, inHand: 1, spentL: 50, payoutL: 200 }]);
  assert.deepEqual([t.bought, t.inHand, t.netL, t.toGoL], [5, 3, 50, 0]);
});

test('the demo: lots on a listing and on a sale, the uploaded listing with no lot offered', () => {
  const v = buildView(demoMirror(NOW), ME, { now: NOW });
  const st = v.events.find(e => e.key === 'ebileta:2160').stock;
  assert.deepEqual([st.total.bought, st.total.sold, st.total.listed, st.total.free], [6, 2, 4, 0], '2 sold by hand, 4 on the E106 listing');
  const kos = v.inventory.byKey['vg:161600003'].total;
  assert.deepEqual([kos.bought, kos.ticketed, kos.free], [3, 3, 3], 'Kosovo vs Sweden: a lot from its PDF, on no listing');
  assert.deepEqual(v.inventory.uploaded.map(e => e.listing.id), ['20000000002'], 'the W105 listing is uploaded, with no lot');
  assert.ok(v.inventory.toBuy.some(e => e.key === 'l:20000000001' && e.listed === 2), 'the E106 listing has 6, its lot covers 4');
});

test('each sale that came off a lot is listed on it, oldest first, with its seats note', () => {
  const a = lot(2, 1000, { listings: { L1: 2 }, seats: '10-11', notes: { S1: '10' } });
  const b = lot(3, 1000, { listings: { L1: 3 }, seats: '16-18', notes: { S2: '16-17' } });
  const inv = run({ purchases: [a, b], listings: [listing('L1', 0)],
    sales: [sale('S2', 3, 9000, { listingId: 'L1', soldOn: '2026-11-12' }), sale('S1', 1, 3000, { listingId: 'L1', soldOn: '2026-11-11' })] });
  const [x, y] = inv.groups[0].lots;
  assert.equal(x.seats, '10-11');
  assert.deepEqual(x.sales.map(e => [e.sale.id, e.qty, e.note]), [['S1', 1, '10'], ['S2', 1, '']]);
  assert.deepEqual(y.sales.map(e => [e.sale.id, e.qty, e.note]), [['S2', 2, '16-17']]);
  assert.equal(x.payoutL, 3000 + 3000, 'each sale pays what it paid a ticket');
});

test('tickets sold outside viagogo count as sold, with their money', () => {
  const p = lot(10, 1000, { listings: { L1: 4 }, other: [{ id: 'o1', qty: 5, price: 20, currency: 'USD', on: '2026-11-12', where: 'cash', seats: '15-19' }, { id: 'o2', qty: 1 }] });
  const inv = run({ purchases: [p], listings: [listing('L1', 4)] });
  const x = inv.groups[0].lots[0];
  assert.deepEqual([x.sold, x.elsewhere, x.listed, x.free, x.inHand, x.noPrice], [6, 6, 4, 0, 4, 1]);
  assert.equal(x.payoutL, 5 * 2000);
  assert.equal(placedOf(p), 10);
  assert.equal(inv.groups[0].total.elsewhere, 6);
});

test('once the event is over, what did not sell is unsold: not in hand, not at risk but lost', () => {
  const past = Object.assign({}, ev, { time: Date.parse('2026-11-12T20:00:00') });
  const p = lot(10, 1000, { listings: { L1: 4 } });
  const inv = lotsOf({ events: [past], purchases: [p], listings: [listing('L1', 4, { time: past.time })], sales: [], lekOf, isPaid, now: NOW });
  const g = inv.groups[0];
  assert.deepEqual([g.total.unsold, g.total.inHand, g.total.listed, g.total.free], [10, 0, 0, 0]);
  assert.equal(g.total.toGoL, 10000);
  assert.equal(g.total.toGoEachL, 0);
  /* sold them for cash after all: the lot is done */
  const q = lot(10, 1000, { other: [{ id: 'o', qty: 10, price: 1500, currency: 'ALL' }] });
  const t = lotsOf({ events: [past], purchases: [q], listings: [], sales: [], lekOf, isPaid, now: NOW }).groups[0].total;
  assert.deepEqual([t.sold, t.unsold, t.inHand], [10, 0, 0]);
  assert.equal(t.netL, 5000);
});

test('added up: a finished event\'s loss is lost, not spread over another event\'s tickets', () => {
  const t = sumOf([
    { inHand: 4, toGoL: 0, riskL: 12000, lostL: 0, payoutL: 0, spentL: 12000 },
    { inHand: 0, riskL: 0, lostL: 2000, payoutL: 28000, spentL: 30000 }
  ]);
  assert.deepEqual([t.riskL, t.lostL, t.toGoL, t.toGoEachL], [12000, 2000, 14000, 3000]);
});

test('coverage: which lots fill a listing and a sale, and what their tickets cost', () => {
  const a = lot(3, 3000, { listings: { L1: 3 } });
  const b = lot(2, 4000, { listings: { L1: 2 } });
  const inv = run({ purchases: [a, b], listings: [listing('L1', 3)], sales: [sale('S1', 3, 9000, { listingId: 'L1' })] });
  const c = inv.cover.L1;
  assert.deepEqual(c.lots.map(x => [x.lot.id, x.qty, x.sold, x.listed]), [[a.id, 3, 3, 0], [b.id, 2, 0, 2]]);
  assert.deepEqual([c.sold, c.listed], [0, 1], 'one listed ticket has no lot');
  assert.deepEqual(inv.saleLots.S1.map(x => [x.lot.id, x.qty]), [[a.id, 3]]);
  assert.deepEqual(buyOfLots(inv.saleLots.S1), { amount: 3000, currency: 'ALL', qty: 3, unpriced: 0, lek: 3000 });
  /* weighted over the tickets, unpriced lots left out */
  const mixed = buyOfLots([{ lot: { priceFrom: 'paid', p: { price: 3000, currency: 'ALL' }, paidEach: 3000, each: 3000 }, qty: 1 },
    { lot: { priceFrom: 'paid', p: { price: 4000, currency: 'ALL' }, paidEach: 4000, each: 4000 }, qty: 3 },
    { lot: { priceFrom: 'list', p: { price: 0 }, each: 2000 }, qty: 5 }]);
  assert.deepEqual(mixed, { amount: 3750, currency: 'ALL', qty: 4, unpriced: 5, lek: 3750 });
  assert.equal(buyOfLots([]), null);
});

test('the view: a sale and a listing on a lot cost what the lot paid', () => {
  const v = buildView(demoMirror(NOW), ME, { now: NOW });
  /* 4 of its 6 tickets are p1's: the lot's price for those, the section's for the other 2 */
  const l = v.listings.find(x => x.id === '20000000001');
  assert.equal(l.buy.source, 'your lot for 4, section price for 2');
  assert.equal(l.buy.fromLots, 4);
  const r1 = v.requests.find(r => r.id === 'r1');
  assert.equal(r1.profit.total, l.money.total, 'its request shows the same money');
  const s = v.sales.find(x => x.id === '1460021001');
  assert.match(s.buy.source, /your lot/);
  assert.equal(s.money.missing, null);
});

/* ---------------- lots of tickets (from their PDF) ---------------- */
const tix = (lotId, n, extra = {}) => Array.from({ length: n }, (_, i) => Object.assign({
  id: `${lotId}-t${i + 1}`, purchaseId: lotId, page: i + 1, row: 'O', seat: String(i + 1), serial: `ALB ${lotId}${i + 1}`,
  price: 2575, currency: 'ALL', saleId: null, filePath: 'u/x.pdf', createdAt: i + 1
}, typeof extra === 'function' ? extra(i) : extra));
const on = (listingId, ...ids) => ids.map(ticketId => ({ listingId, ticketId }));
const states = lt => lt.tickets.map(e => e.state);

test('a lot of tickets: each ticket is sold, listed or free, from its links and its sale', () => {
  const p = lot(4, 2575, {});
  const t = tix(p.id, 4, i => (i === 0 ? { saleId: 'S1' } : {}));
  const inv = run({ purchases: [p], tickets: t, links: on('L1', t[0].id, t[1].id, t[2].id),
    listings: [listing('L1', 2)], sales: [sale('S1', 1, 9000, { listingId: 'L1' })] });
  const x = inv.groups[0].lots[0];
  assert.equal(x.kind, 'tickets');
  assert.deepEqual(states(x), ['sold', 'listed', 'listed', 'free']);
  assert.deepEqual([x.qty, x.sold, x.listed, x.free, x.inHand], [4, 1, 2, 1, 3]);
  assert.equal(x.payoutL, 9000, 'the sale pays its ticket');
  assert.equal(x.costL, 4 * 2575);
  assert.equal(inv.toBuy.length, 0, 'the listing\'s 2 are both tickets of the lot');
  assert.deepEqual(inv.cover.L1.lots.map(c => [c.qty, c.sold, c.listed]), [[3, 1, 2]]);
  assert.equal(inv.saleLots.S1[0].tickets[0].ticket.id, t[0].id);
  assert.deepEqual(x.sales.map(s => [s.sale.id, s.via, s.note]), [['S1', 'ticket', '1']]);
  assert.equal(inv.toPick.length, 0);
});

test('a listing that shrank holds no more than it lists: the rest of its tickets are free', () => {
  const p = lot(4, 2575, {});
  const t = tix(p.id, 4);
  const inv = run({ purchases: [p], tickets: t, links: on('L1', ...t.map(x => x.id)), listings: [listing('L1', 3)] });
  const x = inv.groups[0].lots[0];
  assert.deepEqual(states(x), ['listed', 'listed', 'listed', 'free']);
  assert.deepEqual([inv.cover.L1.listed, inv.cover.L1.sold], [0, 0], 'nothing to buy');
});

test('an ended listing gives its tickets back; its links stay as history', () => {
  const p = lot(2, 2575, {});
  const t = tix(p.id, 2);
  const inv = run({ purchases: [p], tickets: t, links: on('L1', t[0].id, t[1].id), listings: [listing('L1', 2, { statusKind: 'deactivated' })] });
  const x = inv.groups[0].lots[0];
  assert.deepEqual(states(x), ['free', 'free']);
  assert.equal(x.tickets[0].links[0].id, 'L1', 'still linked');
  assert.deepEqual(x.on.map(o => [o.listing.id, o.qty, o.listed]), [['L1', 2, 0]]);
});

test('one event, a lot of tickets and a counted lot on one listing: tickets first, the rest from the counted lot', () => {
  const old = lot(3, 1000, { listings: { L1: 3 } });
  const p = lot(2, 2575, {});
  const t = tix(p.id, 2);
  const inv = run({ purchases: [old, p], tickets: t, links: on('L1', t[0].id, t[1].id), listings: [listing('L1', 4)] });
  const [a, b] = [inv.lotById[old.id], inv.lotById[p.id]];
  assert.deepEqual([b.kind, b.listed, a.kind, a.listed, a.free], ['tickets', 2, 'count', 2, 1]);
  assert.equal(inv.cover.L1.listed, 0, 'to buy: listing.tickets - (linked unsold + counted)');
  const more = run({ purchases: [old, p], tickets: t, links: on('L1', t[0].id, t[1].id), listings: [listing('L1', 7)] });
  assert.equal(more.cover.L1.listed, 2, '7 listed: 2 tickets, 3 counted, 2 still to buy');
  assert.equal(more.toBuy[0].qty, 2);
});

test('a sale that did not say which tickets takes the listing\'s first unsold ones, until they are picked', () => {
  const p = lot(4, 2575, {});
  const t = tix(p.id, 4);
  const s = sale('S2', 2, 18000, { listingId: 'L1', seats: '3-4', row: 'O' });
  const inv = run({ purchases: [p], tickets: t, links: on('L1', ...t.map(x => x.id)), listings: [listing('L1', 2)], sales: [s] });
  const x = inv.groups[0].lots[0];
  assert.deepEqual(states(x), ['sold', 'sold', 'listed', 'listed']);
  assert.deepEqual(x.tickets.map(e => e.guess), [true, true, false, false]);
  assert.equal(x.payoutL, 18000);
  assert.equal(inv.toPick.length, 1);
  assert.deepEqual([inv.toPick[0].sale.id, inv.toPick[0].need, inv.toPick[0].candidates.length], ['S2', 2, 4]);
  assert.deepEqual(x.sales.map(e => [e.via, e.qty]), [['guess', 2]]);
});

test('sold outside viagogo, by ticket, and by a viagogo sale, while still on a StubHub listing', () => {
  const p = lot(3, 2575, { other: [{ id: 'o1', qty: 1, price: 4000, currency: 'ALL', tickets: [] }] });
  const t = tix(p.id, 3, i => (i === 1 ? { saleId: 'S3' } : {}));
  p.assigned.other[0].tickets = [t[2].id];
  const sh = listing('sh:9', 2, { market: 'stubhub' });
  const inv = run({ purchases: [p], tickets: t, links: [...on('L1', t[1].id), ...on('sh:9', t[1].id, t[2].id)],
    listings: [listing('L1', 1), sh], sales: [sale('S3', 1, 9000, { listingId: 'L1' })] });
  const x = inv.groups[0].lots[0];
  assert.deepEqual(states(x), ['free', 'sold', 'sold']);
  assert.deepEqual([x.sold, x.elsewhere, x.payoutL], [2, 1, 9000 + 4000]);
  assert.deepEqual(inv.takeOff, [], 'the double-sale alarm is not worked out here: lib/model.js vitalOf gives it');
});

test('the view: the double-sale alarm, by the PCs\' own rule, on the banner, the badges and the listing', () => {
  const m = demoMirror(NOW);
  const lotId = 'p-vital';
  const base = Object.values(m.purchases).find(p => p.userId === ME);
  m.purchases[lotId] = Object.assign({}, base, { id: lotId, qty: 3, price: 2575, currency: 'ALL', requestId: null,
    assigned: { listings: {}, sales: {}, seats: '', notes: {}, other: [] }, frozen: false });
  m.tickets = {};
  for (const t of tix(lotId, 3, { userId: ME })) m.tickets[t.id] = t;
  const vg = Object.values(m.listings).find(x => x.userId === ME && /^active/i.test(x.status) && x.eventKey === base.eventKey);
  m.listings['sh:77'] = Object.assign({}, vg, { id: 'sh:77', market: 'stubhub', status: 'Active', tickets: 3, payout: null });
  m.sales['7700'] = { id: '7700', userId: ME, listingId: vg.id, eventKey: base.eventKey, tickets: 1, status: 'Get Paid', soldOn: '2026-11-13', currency: 'USD', amount: 100, market: 'viagogo' };
  m.tickets[lotId + '-t1'].saleId = '7700';
  m.ticketLinks = [1, 2, 3].flatMap(i => [{ listingId: vg.id, ticketId: `${lotId}-t${i}`, userId: ME }, { listingId: 'sh:77', ticketId: `${lotId}-t${i}`, userId: ME }]);
  const v = buildView(m, ME, { now: NOW });
  assert.deepEqual(v.vital.groups.map(g => [g.key, g.market, g.items.map(a => a.ticket.id)]), [['sh:77', 'stubhub', [lotId + '-t1']]],
    'sold on viagogo, still on StubHub: one group, for the listing to fix');
  assert.equal(v.vital.tickets, 1);
  assert.match(v.vital.groups[0].message.title, /^DOUBLE SALE RISK · take it off StubHub$/);
  const lt = v.inventory.ticketById[lotId + '-t1'];
  assert.deepEqual(lt.status.badges.includes('take_off'), true, 'its status shows Take it off');
  assert.deepEqual(v.inventory.takeOff.map(a => a.key), [`takeoff:${lotId}-t1:sh:77`], 'and its listing sheet asks for it');
  assert.equal(v.listings.find(l => l.id === 'sh:77').url, '', 'a StubHub listing has no viagogo link');
  /* sold on viagogo, naming none of three: each may be it */
  m.tickets[lotId + '-t1'].saleId = null;
  const maybe = buildView(m, ME, { now: NOW }).vital;
  assert.deepEqual(maybe.items.map(a => [a.ticket.id, a.maybe]), [1, 2, 3].map(i => [`${lotId}-t${i}`, true]));
});

test('a frozen lot is a counted lot: the tickets of others never touch it', () => {
  const f = lot(2, 1000, { listings: { L1: 2 } }, { frozen: true });
  const inv = run({ purchases: [f], tickets: tix('other', 2), listings: [listing('L1', 2)] });
  const x = inv.groups[0].lots[0];
  assert.deepEqual([x.kind, x.frozen, x.listed, x.tickets.length], ['count', true, 2, 0]);
});

test('once the event is over, a lot\'s unsold tickets are unsold; their cost is lost', () => {
  const past = Object.assign({}, ev, { time: Date.parse('2026-11-12T20:00:00') });
  const p = lot(2, 2575, {});
  const t = tix(p.id, 2, i => (i === 0 ? { saleId: 'S4' } : {}));
  const inv = lotsOf({ events: [past], purchases: [p], tickets: t, links: on('L1', t[1].id), listings: [listing('L1', 1, { time: past.time })],
    sales: [sale('S4', 1, 3000, { listingId: 'L1' })], lekOf, isPaid, now: NOW });
  const x = inv.groups[0].lots[0];
  assert.deepEqual(states(x), ['sold', 'unsold']);
  assert.deepEqual([x.unsold, x.inHand, x.leftCostL], [1, 0, 0]);
  assert.equal(inv.groups[0].total.ticketed, 2);
});

test('what tickets cost: the lot\'s face value and its share of the fees, the same for each', () => {
  /* 3 tickets of 2,000 L face value, 300 L of fees for the order: 6,300 L paid */
  const p = lot(3, 2000, {}, { fees: 300 });
  const t = tix(p.id, 3, i => [{ price: 2575 }, { price: null }, { price: 30, currency: 'USD' }][i]);
  const inv = run({ purchases: [p], tickets: t });
  const x = inv.groups[0].lots[0];
  assert.equal(x.paidEach, 2100);
  assert.deepEqual(x.tickets.map(e => e.eachL), [2100, 2100, 2100], 'one face value for the lot: a ticket\'s own price is not its cost');
  assert.equal(x.costL, 6300);
  assert.deepEqual(buyOfLots([{ lot: x, qty: 2, tickets: x.tickets.slice(0, 2) }]), { amount: 2100, currency: 'ALL', qty: 2, unpriced: 0, lek: 2100 });
  const none = run({ purchases: [lot(2, null, {})], tickets: tix('pX', 0) }).groups[0].lots[0];
  assert.equal(none.paidEach, null, 'no face value: no price');
});

/* ---------------- Spent: what the bank charged, kept in lek ---------------- */
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≉ ${b}`);

test('a lot\'s Spent is what it cost, whatever the rate; with none, the rate of the day it was bought', () => {
  const kept = lot(3, 70, {}, { currency: 'USD', spentAll: 19500, spentAuto: false });
  const est = lot(2, 70, {}, { currency: 'USD', spentAll: null });
  const inv = run({ purchases: [kept, est] });
  const [x, y] = inv.groups[0].lots.slice().sort((p, q) => p.p.createdAt - q.p.createdAt);
  assert.deepEqual([x.costL, x.each, x.spentL, x.spentAuto, x.estimate], [19500, 6500, 19500, false, false], '3 × $70 cost 19,500 L: kept');
  assert.deepEqual([y.costL, y.spentL, y.estimate], [14000, null, true], 'no Spent yet: $70 × 100 at the day\'s rate, an estimate');
  assert.equal(inv.groups[0].total.spentL, 19500 + 14000);
  assert.equal(run({ purchases: [lot(2, 2575, {})] }).groups[0].lots[0].estimate, false, 'a lot bought in lek is exact');
});

test('a lot of tickets shares its Spent evenly: what the bank took beats any rate', () => {
  const p = lot(3, 50, {}, { currency: 'USD', fees: 6, spentAll: 9000 });
  const t = tix(p.id, 3, i => [{ price: 40, currency: 'USD' }, { price: null }, { price: 50, currency: 'USD' }][i]);
  const x = run({ purchases: [p], tickets: t }).groups[0].lots[0];
  x.tickets.forEach(e => near(e.eachL, 3000));
  near(x.costL, 9000);
  const lb = buyOfLots([{ lot: x, qty: 1, tickets: [x.tickets[0]] }]);
  assert.deepEqual([lb.amount, lb.currency], [52, 'USD'], 'a ticket: $50 face value + $2 of the fees');
  near(lb.lek, 3000);
  /* no Spent yet: what the order came to, at the rate of the day it was bought */
  const est = run({ purchases: [lot(2, 70, {}, { currency: 'USD', fees: 10, spentAll: null })] }).groups[0].lots[0];
  assert.deepEqual([est.costL, est.estimate], [15000, true], '($70 × 2 + $10) × 100');
});

test('a sale outside viagogo brought its own lek, else its price at the rate of its day', () => {
  const p = lot(4, 2000, { other: [
    { id: 'o1', qty: 2, price: 50, currency: 'USD', lek: 9200, lekAuto: false, on: '2026-11-10' },
    { id: 'o2', qty: 1, price: 50, currency: 'USD', on: '2026-11-10' }] });
  const x = run({ purchases: [p] }).groups[0].lots[0];
  assert.equal(x.payoutL, 9200 + 5000);
  assert.deepEqual(x.other.map(o => o.eachL), [4600, 5000]);
});

test('the view: a sale and a listing cost what their lots cost (their Spent), at any rate', () => {
  const m = demoMirror(NOW);
  m.purchases.p2 = Object.assign({}, m.purchases.p2, { spentAll: 9100, spentAuto: false });      // the 2 tickets of sale 1460021001
  m.purchases.p1 = Object.assign({}, m.purchases.p1, { price: 45, currency: 'EUR', spentAll: 17600 });   // 4 on listing 20000000001
  const v = buildView(m, ME, { now: NOW });
  const s = v.sales.find(x => x.id === '1460021001');
  assert.deepEqual([s.buy.lek, s.money.costL], [4550, 9100]);
  const l = v.listings.find(x => x.id === '20000000001');
  assert.equal(l.buy.source, 'your lot for 4, section price for 2');
  assert.equal(Math.round(l.buy.lek * 6), 4 * 4400 + 2 * 4000, 'the lot\'s 4 at their Spent, the other 2 at the section\'s price');
});

test('the view: a listing of linked tickets costs what those tickets cost', () => {
  const m = demoMirror(NOW);
  const lotId = 'p-tix';
  const base = Object.values(m.purchases).find(p => p.userId === ME);
  m.purchases[lotId] = Object.assign({}, base, { id: lotId, qty: 2, price: 2575, currency: 'ALL', requestId: null,
    assigned: { listings: {}, sales: {}, seats: '', notes: {}, other: [] }, frozen: false });
  m.tickets = {};
  for (const t of tix(lotId, 2, { userId: ME, price: 3000 })) m.tickets[t.id] = t;
  const l = Object.values(m.listings).find(x => x.userId === ME && /^active/i.test(x.status) && x.eventKey === base.eventKey);
  m.ticketLinks = [{ listingId: l.id, ticketId: lotId + '-t1', userId: ME }];
  const v = buildView(m, ME, { now: NOW });
  const vl = v.listings.find(x => x.id === l.id);
  assert.ok(v.inventory.cover[l.id].lots.some(c => c.lot.id === lotId && c.tickets.length === 1));
  assert.ok(vl.buy && vl.buy.fromLots >= 1, 'its buy price comes from lots');
  assert.equal(vl.market, 'viagogo');
  assert.equal(v.tickets.length, 2);
});

/* ---------------- statuses (core/stages.js) ---------------- */
test('each ticket of a lot of tickets gets its status, and the lot counts them', () => {
  const p = lot(5, 2575, { other: [{ id: 'o1', qty: 1, price: 4000, currency: 'ALL', lek: 4000, tickets: [] }] });
  const t = tix(p.id, 5, i => [{ saleId: 'S1' }, { saleId: 'S2' }, {}, {}, { filePath: '' }][i]);
  p.assigned.other[0].tickets = [t[3].id];
  const inv = run({ purchases: [p], tickets: t, links: on('L1', t[2].id),
    listings: [listing('L1', 1)], sales: [sale('S1', 1, 9000, { listingId: 'L1', status: 'Get Paid' }), sale('S2', 1, 9000, { listingId: 'L1', money: { payoutL: 9000, depositId: 'd1' } })] });
  const x = inv.groups[0].lots[0];
  assert.deepEqual(x.tickets.map(e => e.status.key), ['sold', 'done', 'listed', 'done', 'awaiting_tickets'],
    'sold (not paid), in a deposit, on a listing, sold elsewhere with its lek, and one with no PDF');
  assert.deepEqual(x.statuses, { sold: 1, done: 2, listed: 1, awaiting_tickets: 1 });
  assert.deepEqual(inv.groups[0].statuses, x.statuses);
  assert.deepEqual(inv.statuses, x.statuses);
});

test('a sale moves on: awaiting payout 3 hours after the event starts, paid out when viagogo says Complete', () => {
  const p = lot(2, 2575, {});
  const t = tix(p.id, 2, i => ({ saleId: i ? 'S2' : 'S1' }));
  const at = now => run({ purchases: [p], tickets: t, now,
    sales: [sale('S1', 1, 9000, { status: 'Get Paid' }), sale('S2', 1, 9000, { status: 'Complete' })] }).groups[0].lots[0].tickets.map(e => e.status.key);
  assert.deepEqual(at(SOON + 2 * 3600000), ['sold', 'paid_out']);
  assert.deepEqual(at(SOON + 3 * 3600000), ['awaiting_payout', 'paid_out']);
});

test('the event is over 3 hours after it starts: then what did not sell is unsold', () => {
  const p = lot(2, 2575, {});
  const t = tix(p.id, 2);
  const inv = now => run({ purchases: [p], tickets: t, now });
  assert.equal(inv(SOON + 2 * 3600000).groups[0].past, false);
  const after = inv(SOON + 3 * 3600000).groups[0];
  assert.equal(after.past, true, 'the same evening, not the next day');
  assert.deepEqual(after.lots[0].tickets.map(e => e.status.key), ['unsold', 'unsold']);
});

test('badges: no PDF yet on a listed ticket; take it off on one sold and still listed elsewhere', () => {
  const p = lot(2, 2575, {});
  const t = tix(p.id, 2, i => (i ? { saleId: 'S1' } : { filePath: '' }));
  const sh = listing('sh:1', 1, { market: 'stubhub' });
  /* the double-sale alarm (lib/model.js vitalOf) has t[1] still on StubHub */
  const inv = run({ purchases: [p], tickets: t, links: [...on('L1', t[0].id), ...on('sh:1', t[1].id)], listings: [listing('L1', 1), sh], sales: [sale('S1', 1, 9000, { listingId: 'L1' })],
    takeOff: [{ key: `takeoff:${t[1].id}:sh:1`, ticket: t[1], listing: sh }] });
  const x = inv.groups[0].lots[0];
  assert.deepEqual(x.tickets.map(e => e.status.badges), [['no_pdf'], ['take_off']]);
  assert.deepEqual(x.badges, { no_pdf: 1, take_off: 1 });
});

test('a status set by hand holds while the facts stay, and is stale once they move', () => {
  const p = lot(2, 2575, {});
  const t = tix(p.id, 2, i => (i ? { statusPin: 'sold', pinnedOver: 'listed' } : { statusPin: 'sold', pinnedOver: 'ready' }));
  const x = run({ purchases: [p], tickets: t }).groups[0].lots[0];
  assert.deepEqual(x.tickets.map(e => [e.status.key, e.status.pinned, e.status.stalePin]), [['sold', true, false], ['ready', false, true]],
    'the first was pinned over ready and is still ready; the second was pinned over listed, and is not listed any more');
});

test('a counted lot counts its statuses: free ones are awaiting tickets, a frozen lot\'s ready', () => {
  const p = lot(6, 1000, { listings: { L1: 3 }, other: [{ id: 'o1', qty: 1, price: null, currency: 'ALL', tickets: [] }] });
  const inv = run({ purchases: [p], listings: [listing('L1', 2)], sales: [sale('S1', 1, 9000, { listingId: 'L1', status: 'Get Paid' })] });
  const x = inv.groups[0].lots[0];
  assert.deepEqual(x.statuses, { sold: 1, sold_elsewhere: 1, listed: 2, awaiting_tickets: 2 });
  assert.deepEqual(x.badges, { no_pdf: 3 }, 'listed and sold with no PDF yet');
  const f = lot(2, 1000, {}, { frozen: true });
  const y = run({ purchases: [f] }).groups[0].lots[0];
  assert.deepEqual([y.statuses, y.badges], [{ ready: 2 }, {}]);
});

test('the Tickets list: a row per ticket, and a row per status of a counted lot', () => {
  const p = lot(3, 2575, {});
  const t = tix(p.id, 3);
  const c = lot(4, 1000, { listings: { L1: 1 } });
  const rows = ticketRows(run({ purchases: [p, c], tickets: t, listings: [listing('L1', 1)] }));
  assert.deepEqual(rows.map(r => [r.entry ? 'ticket' : 'count', r.status, r.n, r.badges.join()]), [
    ['ticket', 'ready', 1, ''], ['ticket', 'ready', 1, ''], ['ticket', 'ready', 1, ''],
    ['count', 'awaiting_tickets', 3, ''], ['count', 'listed', 1, 'no_pdf']
  ], 'a counted lot\'s rows come in the stages\' order');
});

test('the view: each sale\'s stage, and the money pipeline', () => {
  const m = demoMirror(NOW);
  const v = buildView(m, ME, { now: NOW });
  assert.ok(v.sales.every(s => SK.stages.MONEY.includes(s.stage)));
  const total = SK.stages.MONEY.reduce((n, k) => n + v.pipeline[k].sales, 0);
  assert.equal(total, v.sales.length);
  assert.deepEqual(pipelineOf([{ stage: 'done', tickets: 2, money: { payoutL: 100 } }, { stage: 'done', tickets: 1, money: {} }, { stage: 'x' }]).done,
    { key: 'done', sales: 2, tickets: 3, lek: 100, noLek: 1, others: { sales: 0, tickets: 0, lek: 0 } });
});

/* ---------------- tickets before their PDF ---------------- */
test('a lot whose tickets wait for their PDF: awaiting tickets, and No PDF yet once listed', () => {
  const p = lot(3, 2575, {});
  const t = tix(p.id, 3, () => ({ filePath: '' }));
  const x = run({ purchases: [p], tickets: t, links: on('L1', t[0].id), listings: [listing('L1', 1)] }).groups[0].lots[0];
  assert.equal(x.kind, 'tickets', 'it keeps its tickets one by one, with no file yet');
  assert.deepEqual(x.tickets.map(e => [e.status.key, e.status.badges.join()]), [['listed', 'no_pdf'], ['awaiting_tickets', ''], ['awaiting_tickets', '']]);
});

test('a mobile transfer has come once you say so: then it is ready to list', () => {
  const p = lot(3, 2575, {});
  const t = tix(p.id, 3, i => ({ filePath: '', delivery: 'mobile', receivedAt: i === 2 ? NOW : 0 }));
  const x = run({ purchases: [p], tickets: t, links: on('L1', t[0].id), listings: [listing('L1', 1)] }).groups[0].lots[0];
  assert.deepEqual(x.tickets.map(e => [e.status.key, e.status.badges.join()]), [['listed', 'not_received'], ['awaiting_tickets', ''], ['ready', '']]);
});

test('a PDF ticket has come with its PDF, and stays come once the PDF is deleted after the event', () => {
  const p = lot(2, 2575, {});
  const t = tix(p.id, 2, i => (i ? { filePath: '', fileGoneAt: NOW, receivedAt: 0 } : { receivedAt: NOW }));
  const x = run({ purchases: [p], tickets: t }).groups[0].lots[0];
  assert.deepEqual(x.tickets.map(e => e.status.key), ['ready', 'ready']);
});

test('lots still counted: not frozen, not of a past event, not already tickets', () => {
  const counted = lot(2, 1000, {});
  const frozen = lot(2, 1000, {}, { frozen: true });
  const ticketed = lot(1, 1000, {});
  const pastEv = Object.assign({}, ev, { key: 'e0', vgEventId: '444', time: Date.parse('2026-11-01T20:00:00') });
  const old = lot(2, 1000, {}, { eventKey: 'e0' });
  const inv = lotsOf({ events: [ev, pastEv], purchases: [counted, frozen, ticketed, old], tickets: tix(ticketed.id, 1), listings: [], sales: [], lekOf, isPaid, now: NOW });
  assert.deepEqual(stillCounted(inv).map(l => l.id), [counted.id]);
});

test('a quick lot is a count by choice: never "still counted", and its mark is kept', () => {
  const counted = lot(2, 1000, {});
  const quick = lot(3, 2500, { quick: true }, { expectPayout: 18000 });
  const inv = lotsOf({ events: [ev], purchases: [counted, quick], tickets: [], listings: [], sales: [], lekOf, isPaid, now: NOW });
  assert.deepEqual(stillCounted(inv).map(l => l.id), [counted.id]);
  assert.ok(isQuick(quick) && !isQuick(counted) && !isQuick(null));
  assert.equal(assignedOf(quick).quick, true, 'Edit and sales keep it');
  assert.equal('quick' in assignedOf(counted), false);
  const x = inv.groups[0].lots.find(l => l.id === quick.id);
  assert.equal(x.qty, 3, 'it counts its tickets like any lot');
});

test('a quick lot with its payout: every ticket sold, the payout in its own currency is money in', () => {
  const quick = lot(4, 2500, { quick: true, other: [{ id: 'o1', qty: 4, price: 60, currency: 'USD', on: '2026-11-14', where: 'viagogo', seats: '' }] });
  const x = run({ purchases: [quick] }).groups[0].lots[0];
  assert.equal(x.sold, 4);
  assert.equal(x.payoutL, 4 * 60 * 100, "$60 a ticket, in lek at its day's rate");
  assert.equal(stillCounted(run({ purchases: [quick] })).length, 0);
});

/* ---------------- reservations (a buyer viagogo is checking) ---------------- */
const res = (id, listingId, tickets, extra) => Object.assign({ id, listingId, tickets, seats: '', confirmedAt: 0, createdAt: NOW - 3600000 }, extra);

test('a reservation takes the listing\'s first unsold tickets until they are picked; viagogo lists the rest', () => {
  const p = lot(4, 2575, {});
  const t = tix(p.id, 4);
  /* viagogo took 2 off the listing of 4 while it checks the buyer */
  const inv = run({ purchases: [p], tickets: t, links: on('L1', ...t.map(x => x.id)), listings: [listing('L1', 2)], reservations: [res('R1', 'L1', 2)] });
  const x = inv.groups[0].lots[0];
  assert.deepEqual(states(x), ['reserved', 'reserved', 'listed', 'listed']);
  assert.deepEqual(x.tickets.map(e => e.status.key), ['reserved', 'reserved', 'listed', 'listed']);
  assert.deepEqual([x.reserved, x.listed, x.free, x.inHand], [2, 2, 0, 4], 'reserved: not listed, not free, still in hand');
  assert.equal(inv.cover.L1.reservations[0].guessed.length, 2);
  assert.equal(inv.toBuy.length, 0);
});

test('the tickets picked for a reservation are its own; confirmed, they are sold', () => {
  const p = lot(3, 2575, {});
  const t = tix(p.id, 3, i => (i === 2 ? { reservationId: 'R1' } : {}));
  const inv = run({ purchases: [p], tickets: t, links: on('L1', ...t.map(x => x.id)), listings: [listing('L1', 2)],
    reservations: [res('R1', 'L1', 1, { confirmedAt: NOW - 600000 })] });
  const x = inv.groups[0].lots[0];
  assert.deepEqual(x.tickets.map(e => [e.state, e.status.key]), [['listed', 'listed'], ['listed', 'listed'], ['reserved', 'sold']]);
  assert.equal(inv.cover.L1.reservations[0].picked[0].ticket.id, t[2].id);
});

test('a reservation on a listing of counted lots, and one no lot covers: still to buy', () => {
  const p = lot(3, 1000, { listings: { L1: 3 } });
  const inv = run({ purchases: [p], listings: [listing('L1', 1), listing('L2', 1)], reservations: [res('R1', 'L1', 2), res('R2', 'L2', 2)] });
  const x = inv.groups[0].lots[0];
  assert.deepEqual([x.reserved, x.listed, x.free], [2, 1, 0]);
  assert.deepEqual(x.statuses, { reserved: 2, listed: 1 });
  assert.deepEqual(x.badges, { no_pdf: 3 }, 'reserved and listed, no PDF yet');
  const tb = inv.toBuy.find(e => e.listing.id === 'L2');
  assert.deepEqual([tb.reserved, tb.listed, tb.qty], [2, 1, 3], 'a buyer for 2 more than you have: to buy');
});

test('after the event a reservation still open stays one: not counted unsold', () => {
  const past = Object.assign({}, ev, { time: Date.parse('2026-11-12T20:00:00') });
  const p = lot(3, 2575, {});
  const t = tix(p.id, 3);
  const inv = lotsOf({ events: [past], purchases: [p], tickets: t, links: on('L1', ...t.map(x => x.id)), listings: [listing('L1', 1, { time: past.time })],
    sales: [], reservations: [res('R1', 'L1', 1)], lekOf, isPaid, now: NOW });
  const x = inv.groups[0].lots[0];
  assert.deepEqual(x.tickets.map(e => e.status.key), ['reserved', 'unsold', 'unsold']);
  assert.equal(x.unsold, 2);
});

test('a confirmed reservation that more than one sale could be: you say which', () => {
  const p = lot(4, 2575, {});
  const t = tix(p.id, 4);
  const sales = [sale('S1', 2, 9000, { listingId: 'L1', soldOn: '2026-11-14' }), sale('S2', 2, 9000, { listingId: 'L1', soldOn: '2026-11-14' })];
  const inv = run({ purchases: [p], tickets: t, links: on('L1', ...t.map(x => x.id)), listings: [listing('L1', 4)], sales,
    reservations: [res('R1', 'L1', 2, { confirmedAt: NOW })] });
  assert.deepEqual(inv.toJoin.map(x => [x.r.id, x.sales.map(s => s.id)]), [['R1', ['S1', 'S2']]]);
  const x = inv.groups[0].lots[0];
  assert.deepEqual(states(x), ['sold', 'sold', 'sold', 'sold'], 'its sales hold the tickets; the reservation holds none, so nothing counts twice');
  assert.equal(x.reserved, 0);
});

test('a confirmed reservation whose sale is read is that sale: no lot behind it counts once', () => {
  const s = sale('S1', 2, 9000, { listingId: 'L1', soldOn: '2026-11-14' });
  const inv = run({ listings: [listing('L1', 2)], sales: [s], reservations: [res('R1', 'L1', 2, { confirmedAt: NOW })] });
  assert.deepEqual(inv.toBuy.map(e => [e.sold, e.listed, e.reserved, e.qty]), [[2, 2, 0, 4]]);
  assert.deepEqual(inv.reservations.map(x => [x.r.id, x.sales.length, x.noLot]), [['R1', 1, 0]]);
});

/* ---------------- selling for someone else (SK.whose) ---------------- */

test('the same split on a PC and here: SK.whose.allocate takes the very tickets and lots lots.js does', () => {
  const old = lot(3, 1000, { listings: { L1: 3 } });
  const p = lot(4, 2575, {});
  const q = lot(2, 1500, { sales: { S9: 1 } });
  const t = tix(p.id, 4, i => (i === 1 ? { saleId: 'S2' } : i === 3 ? { reservationId: 'R1' } : {}));
  const rows = {
    purchases: [p, old, q], tickets: t, links: on('L1', ...t.map(x => x.id)),
    listings: [listing('L1', 2), listing('L2', 3, { statusKind: 'deactivated' })],
    sales: [sale('S1', 2, 9000, { listingId: 'L1', soldOn: '2026-11-08' }), sale('S2', 2, 9000, { listingId: 'L1', soldOn: '2026-11-09' }),
      sale('S3', 3, 9000, { listingId: 'L1', soldOn: '2026-11-10' }), sale('S9', 2, 4000, { soldOn: '2026-11-11' })],
    reservations: [res('R1', 'L1', 1)]
  };
  const inv = run(rows);
  const a = SK.whose.allocate(rows);
  const app = Object.fromEntries(Object.entries(inv.saleLots).map(([id, list]) => [id,
    list.flatMap(x => (x.tickets ? x.tickets.map(e => e.ticket.id) : [`${x.lot.id}x${x.qty}`])).sort()]));
  const pc = Object.fromEntries(Object.entries(a.sales).filter(([, o]) => o.tickets.length || o.lots.length)
    .map(([id, o]) => [id, [...o.tickets.map(x => x.id), ...o.lots.map(z => `${z.lot.id}x${z.qty}`)].sort()]));
  assert.deepEqual(pc, app, 'every sale took the same tickets and lots');
  const listedApp = inv.cover.L1.lots.flatMap(x => (x.tickets ? x.listedTickets.map(e => e.ticket.id) : x.listed ? [`${x.lot.id}x${x.listed}`] : [])).sort();
  const listedPc = [...a.listings.L1.tickets.map(x => x.id), ...a.listings.L1.lots.map(z => `${z.lot.id}x${z.qty}`)].sort();
  assert.deepEqual(listedPc, listedApp, 'and the listing lists the same');
  assert.equal(a.sales.S9.rest, inv.toBuy.find(e => e.kind === 'sale').qty, 'what no lot covers is the same too');
});

test('whose each ticket is: the lot\'s mark, "mine" over it; To pass on until handed over; the totals count your own', () => {
  const p = lot(4, 2000, {}, { forUser: 'u-ana', spentAll: 8000 });
  const t = tix(p.id, 4, i => (i === 0 ? { saleId: 'S1' } : i === 3 ? { saleId: 'S1', forUser: 'u-me', userId: 'u-me' } : {}));
  const deposited = { listingId: 'L1', money: { payoutL: 18000, depositId: 'd1' } };
  const x = { purchases: [Object.assign({ userId: 'u-me' }, p)], tickets: t, links: on('L1', t[1].id, t[2].id), listings: [listing('L1', 2)],
    sales: [sale('S1', 2, 18000, deposited)] };
  const inv = run(x);
  const l = inv.lotById[p.id];
  assert.deepEqual(l.tickets.map(e => (e.who ? e.who.user : 'own')), ['u-ana', 'u-ana', 'u-ana', 'own']);
  assert.deepEqual(l.tickets.map(e => e.status.key), ['to_pass_on', 'listed', 'listed', 'done'], 'Ana\'s sold one: in your bank, hers to pass on');
  assert.deepEqual(l.forOthers.map(o => [o.key, o.qty, o.sold]), [['u-ana', 3, 1]]);
  assert.deepEqual([l.own.qty, l.own.sold, l.own.costL, l.own.payoutL], [1, 1, 2000, 9000], 'your own ticket: its cost and what it brought');
  const g = inv.groups[0].total;
  assert.deepEqual([g.bought, g.sold, g.listed, g.spentL, g.payoutL], [1, 1, 0, 2000, 9000], 'the event\'s totals: yours only');
  /* handed over: done */
  const h = { id: 'h1', toUser: 'u-ana', items: [{ ref: 's:S1', toKey: 'u-ana' }] };
  const after = run(Object.assign({}, x, { handed: SK.whose.coverOf([h]) }));
  assert.equal(after.lotById[p.id].tickets[0].status.key, 'done');
  /* a counted lot for someone outside the team, sold elsewhere: to pass on, and in nobody's totals */
  const c = lot(2, 1000, { other: [{ id: 'o1', qty: 2, lek: 5000, on: '2026-11-10' }] }, { forName: 'Uncle Tom' });
  const inv2 = run({ purchases: [c] });
  assert.deepEqual(inv2.lotById[c.id].statuses, { to_pass_on: 2 });
  assert.deepEqual([inv2.groups[0].total.bought, inv2.groups[0].total.payoutL, inv2.groups[0].total.lots], [0, 0, 0]);
});
