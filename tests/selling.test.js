/* Selling for someone else (the extension's docs/plans/selling-for-others.md,
 * SK.whose): what the seller sees (their totals leave the others' part out,
 * the money owed, the bank's lines) and what the teammate it is for sees
 * (read-only, counted in their totals). An outsider counts in nobody's. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildView, spentBySeller } from '../src/lib/model.js';
import { emptyMirror } from '../src/lib/shapes.js';

const NOW = Date.parse('2026-11-14T10:00:00Z');
const A = 'u-sam', B = 'u-ana';
const lotRow = o => Object.assign({ id: 'p1', userId: A, accountId: 'a1', eventKey: null, requestId: null, vgEventId: '555', eventTitle: 'Albania vs Serbia',
  section: 'A1', sectorId: null, qty: 4, price: 2000, currency: 'ALL', boughtOn: '2026-11-01', orderRef: '', notes: '', spentAll: 8000, spentAuto: false,
  boughtFrom: 'ticketmaster', assigned: { listings: {}, sales: {}, seats: '', notes: {}, other: [] }, frozen: false, createdAt: 1, forUser: B, forName: '' }, o);
const ticketRow = (i, o) => Object.assign({ id: 't' + i, userId: A, purchaseId: 'p1', page: i, row: 'O', seat: String(i), price: 2000, currency: 'ALL',
  saleId: null, filePath: 'x.pdf', delivery: 'pdf', receivedAt: 1, reservationId: null, shareId: null, createdAt: i, forUser: null, forName: '' }, o);
const listingRow = o => Object.assign({ id: 'L1', userId: A, eventKey: null, vgEventId: '555', title: 'Albania vs Serbia', when: '2026-11-20T20:00:00',
  section: 'A1', row: '', status: 'Active', currency: 'USD', price: 100, payout: 90, tickets: 1, history: [], seenAt: NOW, track: 'auto', market: 'viagogo',
  forUser: null, forName: '' }, o);
const saleRow = (id, o) => Object.assign({ id, userId: A, listingId: 'L1', vgEventId: '555', title: 'Albania vs Serbia', when: '2026-11-20T20:00:00',
  section: 'A1', tickets: 1, currency: 'USD', amount: 100, status: 'Complete', soldOn: '2026-11-05', market: 'viagogo', forUser: null, forName: '' }, o);

/* Sam (A) sells Ana's (B's) lot of 4; one ticket of it is Sam's own ("mine").
 * S1 took t1 (Ana's) and t4 (Sam's), S2 took t2 (Ana's), t3 (Ana's) is still
 * listed. Both sales reached Sam's bank in one deposit: 27,000 L. */
function team() {
  const m = emptyMirror();
  m.members = [{ userId: A }, { userId: B }];
  m.profiles = { [A]: { displayName: 'Sam', settings: {}, snoozeUntil: 0 }, [B]: { displayName: 'Ana', settings: {}, snoozeUntil: 0 } };
  m.fx = { '2026-11-01': { USD: 100, EUR: 110 } };
  m.accounts = { a1: { id: 'a1', userId: A, email: 'sam@example.com' } };
  m.purchases = { p1: lotRow() };
  m.tickets = {
    t1: ticketRow(1, { saleId: 'S1' }), t2: ticketRow(2, { saleId: 'S2' }), t3: ticketRow(3), t4: ticketRow(4, { saleId: 'S1', forUser: A })
  };
  m.ticketLinks = ['t1', 't2', 't3', 't4'].map(t => ({ listingId: 'L1', ticketId: t, userId: A, createdAt: 1 }));
  m.listings = { L1: listingRow() };
  m.sales = { S1: saleRow('S1', { tickets: 2, amount: 200 }), S2: saleRow('S2', { tickets: 1, amount: 100 }) };
  m.deposits = { d1: { id: 'd1', userId: A, receivedOn: '2026-11-08', currency: 'USD', amount: 300, amountAll: 27000, rate: 90, bank: 'BKT', notes: '', createdAt: 1 } };
  m.depositSales = [{ depositId: 'd1', saleId: 'S1', userId: A }, { depositId: 'd1', saleId: 'S2', userId: A }];
  return m;
}
/* what Ana sees of it: the held_* views (never t4, Sam's own) */
function anas(m) {
  const out = emptyMirror();
  Object.assign(out, { members: m.members, profiles: m.profiles, fx: m.fx, handovers: m.handovers, handoverItems: m.handoverItems });
  const lot = Object.assign({}, m.purchases.p1);
  delete lot.accountId; delete lot.orderRef; delete lot.notes;
  out.heldLots = { p1: lot };
  out.heldTickets = { t1: m.tickets.t1, t2: m.tickets.t2, t3: m.tickets.t3 };
  out.heldLinks = m.ticketLinks.filter(k => k.ticketId !== 't4');
  out.heldListings = { L1: m.listings.L1 };
  out.heldSales = {
    S1: Object.assign({}, m.sales.S1, { bankedAll: 18000, bankedOn: '2026-11-08', named: 2 }),
    S2: Object.assign({}, m.sales.S2, { bankedAll: 9000, bankedOn: '2026-11-08', named: 1 })
  };
  return out;
}
const handover = (m, o) => {
  m.handovers = { h1: Object.assign({ id: 'h1', userId: A, toUser: B, toName: '', givenOn: '2026-11-10', amountAll: 17800, feeAll: 200, notes: '', createdBy: A, createdAt: 1 }, o) };
  m.handoverItems = [{ handoverId: 'h1', userId: A, ref: 's:S1', toKey: B, lek: 9000 }, { handoverId: 'h1', userId: A, ref: 's:S2', toKey: B, lek: 9000 }];
  return m;
};

test('the seller: a mixed sale counts their share, one all Ana\'s is To pass on, the listing holding hers counts none', () => {
  const v = buildView(team(), A, { now: NOW });
  const s1 = v.sales.find(s => s.id === 'S1'), s2 = v.sales.find(s => s.id === 'S2');
  assert.deepEqual([s1.part.own, s1.forTag, s1.stage], [0.5, 'for Ana', 'done'], 'half of S1 is Sam\'s: in the bank, done');
  assert.deepEqual([s2.part.own, s2.forTag, s2.stage], [0, 'for Ana', 'to_pass_on'], 'S2 is all Ana\'s: in Sam\'s bank, to pass on');
  const l = v.listings[0];
  assert.deepEqual([l.forTag, l.part.own, l.ownMoney.tickets], ['for Ana', 0, 0]);
  /* the pipeline: Sam's half of S1 is done; Ana's money waits apart */
  assert.deepEqual([v.pipeline.done.sales, v.pipeline.done.tickets, Math.round(v.pipeline.done.lek)], [1, 1, 9000]);
  assert.deepEqual([v.pipeline.to_pass_on.sales, v.pipeline.to_pass_on.others.sales, Math.round(v.pipeline.to_pass_on.others.lek)], [0, 1, 9000]);
  /* Inventory: Sam's own ticket only */
  assert.deepEqual([v.inventory.total.bought, v.inventory.total.sold, v.inventory.total.spentL], [1, 1, 2000]);
  /* Spent by seller: a quarter of the lot */
  assert.deepEqual(spentBySeller(team(), v.purchases, '').map(r => [r.lek, r.tickets]), [[2000, 1]]);
});

test('the seller: Selling for others and the bank say what is Ana\'s, until it is handed over', () => {
  let v = buildView(team(), A, { now: NOW });
  const [ana] = v.forOthers;
  assert.deepEqual([ana.label, Math.round(ana.itemsL), ana.final, ana.status, Math.round(ana.owedL)], ['Ana', 18000, true, 'owed', 18000]);
  assert.deepEqual(ana.tickets, { lots: 3, listed: 1, sold: 2 });
  const d = v.bank.deposits[0];
  assert.deepEqual(d.others.map(o => [o.label, o.lek, o.done]), [['Ana', 18000, false]], 'of which 18,000 L is Ana\'s, to pass on');
  assert.equal(v.bank.bankedL, 27000 - 18000, 'in the bank: Sam\'s part');
  /* handed over: 17,800 L, 200 L kept for the transfer */
  v = buildView(handover(team()), A, { now: NOW });
  assert.equal(v.sales.find(s => s.id === 'S2').stage, 'done');
  assert.deepEqual([v.forOthers[0].status, Math.round(v.forOthers[0].owedL)], ['settled', 0]);
  assert.deepEqual([v.bank.deposits[0].others[0].done, v.bank.deposits[0].others[0].handedOn], [true, '2026-11-10']);
  assert.deepEqual(v.bank.handedOut.map(h => [h.label, h.amountAll]), [['Ana', 17800]]);
});

test('Ana: Sam\'s sales of her tickets, her share, read-only, With Sam until handed over; then received, in her bank', () => {
  let v = buildView(anas(team()), B, { now: NOW });
  assert.deepEqual(v.sales, [], 'never one of her own sales');
  assert.deepEqual(v.held.sales.map(s => [s.id, s.tickets, Math.round(s.money.payoutL), s.stage, s.stageLabel, s.heldBy]).sort(),
    [['S1', 1, 9000, 'to_pass_on', 'With Sam', 'Sam'], ['S2', 1, 9000, 'to_pass_on', 'With Sam', 'Sam']]);
  assert.deepEqual(v.held.listings.map(l => [l.id, l.tickets, l.readOnly]), [['L1', 1, true]]);
  assert.deepEqual([v.pipeline.to_pass_on.sales, Math.round(v.pipeline.to_pass_on.lek)], [2, 18000], 'her pipeline counts it');
  assert.deepEqual(v.held.forMe.map(r => [r.sellerName, Math.round(r.owedL), r.status, r.tickets.sold]), [['Sam', 18000, 'owed', 2]]);
  assert.deepEqual(v.held.inventory.groups[0].lots[0].tickets.map(e => e.status.key), ['to_pass_on', 'to_pass_on', 'listed']);
  assert.deepEqual(spentBySeller(anas(team()), v.held.purchases, '', B).map(r => [r.lek, r.tickets]), [[6000, 3]], 'three quarters of the lot\'s cost is hers');
  v = buildView(anas(handover(team())), B, { now: NOW });
  assert.deepEqual(v.held.sales.map(s => s.stage), ['done', 'done']);
  assert.deepEqual([v.bank.received.map(h => [h.fromName, h.amountAll]), v.bank.bankedL], [[['Sam', 17800]], 17800], 'what Sam handed her is in her bank');
});

test('someone outside the team: out of the seller\'s totals, in nobody\'s; their money owed by name', () => {
  const m = team();
  m.purchases.p1 = lotRow({ forUser: null, forName: 'Uncle  Tom' });
  m.tickets.t4 = ticketRow(4, { saleId: 'S1' });
  const v = buildView(m, A, { now: NOW });
  assert.deepEqual([v.inventory.total.bought, v.sales.find(s => s.id === 'S1').forTag], [0, 'for Uncle Tom']);
  assert.deepEqual(v.forOthers.map(r => [r.key, r.label, r.outside, Math.round(r.owedL)]), [['n:uncletom', 'Uncle Tom', true, 27000]]);
  assert.equal(v.bank.bankedL, 0, 'all of the deposit is his');
  assert.deepEqual(v.namesUsed, ['Uncle Tom'], 'his name is offered again');
});
