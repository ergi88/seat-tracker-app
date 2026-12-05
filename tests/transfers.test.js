/* Transfer (selling for others, phase 2; the extension's
 * docs/plans/selling-for-others.md, section 5): what of a lot can be handed
 * to a teammate (the database's transfer_check, on the mirror), the cost
 * that goes with part of a lot (accept_transfer's split), the PDFs the new
 * owner's app moves, the orphan sweep that keeps a file a handed-over ticket
 * still points at, the offers in the view, and the sync of both sides. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { transferable, wholeLot, costShare, strayFiles, inUseKept, offersOf, offerOn } from '../src/lib/transfers.js';
import { buildView } from '../src/lib/model.js';
import { emptyMirror, SPECS } from '../src/lib/shapes.js';
import { pull } from '../src/lib/sync.js';

const NOW = Date.parse('2026-11-14T10:00:00Z');
const A = 'u-sam', B = 'u-ana';
const lotRow = o => Object.assign({ id: 'p1', userId: A, accountId: 'a1', eventKey: null, requestId: null, vgEventId: '555', eventTitle: 'Albania vs Serbia',
  section: 'A1', sectorId: null, qty: 6, price: 2000, currency: 'ALL', boughtOn: '2026-11-01', orderRef: '', notes: '', spentAll: 12000, spentAuto: false,
  boughtFrom: 'ticketmaster', assigned: { listings: {}, sales: {}, seats: '', notes: {}, other: [] }, frozen: false, createdAt: 1, forUser: null, forName: '' }, o);
const ticketRow = (i, o) => Object.assign({ id: 't' + i, userId: A, purchaseId: 'p1', page: i, row: 'O', seat: String(i), serial: 'N' + i, price: 2000, currency: 'ALL',
  saleId: null, filePath: `${A}/t${i}.pdf`, delivery: 'pdf', receivedAt: 1, reservationId: null, shareId: null, statusPin: null, createdAt: i, forUser: null, forName: '' }, o);
const listing = (id, status) => ({ id, userId: A, eventKey: null, vgEventId: '555', title: 'Albania vs Serbia', section: 'A1', status, currency: 'USD', price: 100,
  tickets: 1, history: [], seenAt: NOW, track: 'auto', market: 'viagogo', forUser: null, forName: '' });

function team() {
  const m = emptyMirror();
  m.members = [{ userId: A }, { userId: B }];
  m.profiles = { [A]: { displayName: 'Sam', settings: {}, snoozeUntil: 0 }, [B]: { displayName: 'Ana', settings: {}, snoozeUntil: 0 } };
  m.accounts = { a1: { id: 'a1', userId: A, email: 'sam@example.com' } };
  m.purchases = { p1: lotRow() };
  m.listings = { L1: listing('L1', 'Active'), L2: listing('L2', 'Deactivated'), L3: listing('L3', 'Paused') };
  return m;
}

test('a lot of tickets: only the free ones go (not sold, reserved, shared, sold by hand, sold elsewhere, nor on a listing that is up)', () => {
  const m = team();
  m.purchases.p1 = lotRow({ assigned: { listings: {}, sales: {}, seats: '', notes: {}, other: [{ id: 'o1', qty: 1, tickets: ['t8'] }] } });
  m.tickets = {
    t1: ticketRow(1), t2: ticketRow(2, { saleId: 'S1' }), t3: ticketRow(3, { reservationId: 'R1' }), t4: ticketRow(4, { shareId: 'sh1' }),
    t5: ticketRow(5, { statusPin: 'paid_out' }), t6: ticketRow(6), t7: ticketRow(7), t8: ticketRow(8)
  };
  m.ticketLinks = [{ listingId: 'L1', ticketId: 't6' }, { listingId: 'L2', ticketId: 't7' }];
  const c = transferable(m, 'p1', A);
  assert.equal(c.ok, true);
  assert.equal(c.counted, false);
  assert.deepEqual(c.rows.map(r => [r.ticket.id, r.busy]), [['t1', ''], ['t2', 'sold'], ['t3', 'reserved'], ['t4', 'shared'], ['t5', 'sold'],
    ['t6', 'listed'], ['t7', ''], ['t8', 'sold elsewhere']], 'a deactivated listing holds nothing back');
  assert.deepEqual([c.size, c.free], [8, 2]);
  /* a paused listing is still up, as the database reads it */
  m.ticketLinks = [{ listingId: 'L3', ticketId: 't1' }];
  assert.equal(transferable(m, 'p1', A).rows[0].busy, 'listed');
});

test('never a frozen lot, a shared lot or a teammate\'s lot; nothing free: nothing offered', () => {
  const m = team();
  m.tickets = { t1: ticketRow(1, { saleId: 'S1' }) };
  assert.deepEqual([transferable(m, 'p1', A).ok, transferable(m, 'p1', A).why], [false, 'None of its tickets is free: they are sold, reserved, shared or listed.']);
  assert.equal(transferable(m, 'p1', B).ok, false, 'only its owner');
  m.purchases.p1 = lotRow({ frozen: true });
  assert.match(transferable(m, 'p1', A).why, /frozen/);
  m.purchases.p1 = lotRow();
  m.shares = { sh1: { id: 'sh1', userId: A, purchaseId: 'p1', members: [] } };
  assert.match(transferable(m, 'p1', A).why, /shared lot/);
  assert.match(transferable(m, 'nope', A).why, /gone/);
});

test('a lot with no tickets: its count less what listings still up, sales and sales elsewhere took', () => {
  const m = team();
  m.purchases.p1 = lotRow({ qty: 6, assigned: { listings: { L1: 2, L2: 3 }, sales: { S1: 1 }, seats: '', notes: {}, other: [{ id: 'o1', qty: 1, tickets: [] }] } });
  const c = transferable(m, 'p1', A);
  assert.deepEqual([c.ok, c.counted, c.size, c.free], [true, true, 6, 2], '6 - 2 listed (L2 is down) - 1 sold - 1 elsewhere');
  m.purchases.p1 = lotRow({ qty: 2, assigned: { listings: { L1: 2 }, sales: {}, seats: '', notes: {}, other: [] } });
  assert.equal(transferable(m, 'p1', A).ok, false);
});

test('the whole lot moves; part of one takes its share of Spent (as accept_transfer)', () => {
  const lot = lotRow({ qty: 4, spentAll: 8000 });
  assert.equal(wholeLot(lot, 4, 4), true);
  assert.equal(wholeLot(lot, 4, 3), false);
  assert.equal(costShare(lot, 4, 4), 8000);
  assert.equal(costShare(lot, 4, 1), 2000);
  /* bought 6, 4 tickets made so far: all 4 are not the whole lot */
  const big = lotRow({ qty: 6, spentAll: 8000 });
  assert.equal(wholeLot(big, 4, 4), false);
  assert.equal(costShare(big, 4, 4), 5333.33);
  /* a lot with no tickets, by number */
  assert.equal(wholeLot(lotRow({ qty: 3 }), 0, 3), true);
  assert.equal(costShare(lotRow({ qty: 3, spentAll: 100 }), 0, 1), 33.33);
  assert.equal(costShare(lotRow({ spentAll: null }), 4, 1), null, 'no Spent yet: none goes');
});

test('the new owner\'s app moves the PDFs still in someone else\'s folder', () => {
  const tickets = [ticketRow(1, { userId: B }), ticketRow(2, { userId: B, filePath: `${B}/t2.pdf` }), ticketRow(3, { userId: B, filePath: null }), ticketRow(4)];
  assert.deepEqual(strayFiles(tickets, B).map(t => t.id), ['t1']);
  assert.deepEqual(strayFiles(tickets, A), []);
});

test('the orphan sweep keeps a file a handed-over ticket still points at', () => {
  const files = [{ name: 't1.pdf' }, { name: 't2.pdf' }, { name: 't3.pdf' }];
  assert.deepEqual(inUseKept(files, [`${A}/t1.pdf`, `${A}/t3.pdf`], A).map(f => f.name), ['t2.pdf']);
  assert.deepEqual(inUseKept(files, [], A).length, 3);
});

test('the offers: to you (in) and yours waiting (out), with names and the event; one per lot', () => {
  const m = team();
  m.events = {};
  m.transfers = {
    x1: { id: 'x1', userId: A, toUser: B, purchaseId: 'p1', ticketIds: ['t1'], qty: null, createdAt: 2, eventKey: null, eventTitle: 'Albania vs Serbia', section: 'A1', tickets: 1, seats: 'row O seat 1' },
    x2: { id: 'x2', userId: B, toUser: A, purchaseId: 'p9', ticketIds: [], qty: 2, createdAt: 3, eventKey: null, eventTitle: '', section: 'B2', tickets: 2, seats: '' }
  };
  const forA = offersOf(m, A);
  assert.deepEqual(forA.in.map(o => [o.id, o.fromName, o.eventName]), [['x2', 'Ana', 'an event']]);
  assert.deepEqual(forA.out.map(o => [o.id, o.toName, o.eventName]), [['x1', 'Ana', 'Albania vs Serbia']]);
  assert.deepEqual(offersOf(m, B).in.map(o => o.id), ['x1']);
  assert.equal(offerOn(m, 'p1').id, 'x1');
  assert.equal(offerOn(m, 'p2'), null);
  const v = buildView(m, A, { now: NOW });
  assert.deepEqual([v.transfers.in.length, v.transfers.out.length], [1, 1]);
  /* a mirror from before transfers: none, and nothing fails */
  const old = team();
  delete old.transfers;
  assert.deepEqual(buildView(old, A, { now: NOW }).transfers, { in: [], out: [] });
});

function fakeDb(tables, status) {
  return {
    status,
    rpc: async () => Object.assign({ member: true, now: new Date().toISOString() }, status),
    async select(table, cols, filter) {
      let rows = tables[table] || [];
      if (filter && filter.gt) rows = rows.filter(r => r[filter.gt[0]] > filter.gt[1]);
      return rows;
    }
  };
}

test('sync: a lot handed over leaves the giver\'s mirror on the next pull (idCol); the offers come from transfer_offers; a database without them syncs the rest', async () => {
  assert.ok(SPECS.find(s => s.name === 'purchases').idCol, 'purchases drop the ids that are gone');
  const acc = { id: 'a1', user_id: A, email: 'sam@example.com', updated_at: '2026-11-01T00:00:00Z' };
  const lot = (id, at) => ({ id, user_id: A, account_id: 'a1', qty: 2, bought_on: '2026-11-01', updated_at: at });
  const offer = { id: 'x1', user_id: A, to_user: B, purchase_id: 'p1', ticket_ids: [], qty: 2, created_at: '2026-11-05T00:00:00Z', event_key: null,
    event_title: 'Albania vs Serbia', section: 'A1', price: '2000', currency: 'ALL', bought_on: '2026-11-01', tickets: '2', seats: '' };
  const tables = { devices: [], members: [], alerts: [], buy_accounts: [acc], purchases: [lot('p1', '2026-11-01T00:00:00Z'), lot('p2', '2026-11-02T00:00:00Z')], transfer_offers: [offer] };
  const status = { accounts: '2026-11-01T00:00:00Z|1', purchases: '2026-11-02T00:00:00Z|2', transfers: 'x|1', alerts: 0 };
  const db = fakeDb(tables, status);
  const a = await pull(db, null, A);
  assert.deepEqual(Object.keys(a.mirror.purchases).sort(), ['p1', 'p2']);
  assert.deepEqual([a.mirror.transfers.x1.toUser, a.mirror.transfers.x1.tickets, a.mirror.transfers.x1.price], [B, 2, 2000]);
  /* Ana accepted p1 (it is hers now), and Sam bought p3: still two lots, a newer max */
  tables.purchases = [lot('p2', '2026-11-02T00:00:00Z'), lot('p3', '2026-11-06T00:00:00Z')];
  tables.transfer_offers = [];
  db.status.purchases = '2026-11-06T00:00:00Z|2';
  db.status.transfers = '|0';
  const b = await pull(db, a.mirror, A);
  assert.deepEqual(Object.keys(b.mirror.purchases).sort(), ['p2', 'p3']);
  assert.deepEqual(b.mirror.transfers, {});
  const old = await pull(fakeDb({ devices: [], members: [], alerts: [] }, { alerts: 0 }), null, A);
  assert.deepEqual(old.mirror.transfers, {});
});
