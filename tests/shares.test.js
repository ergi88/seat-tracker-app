/* Shared tickets: who gets which sold ticket (round the members, the buyer
 * first), what each paid and earned, and who owes whom. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { splitOf, roundRobin, transfersOf, membersOf, owesText } from '../src/lib/shares.js';
import { lotsOf } from '../src/lib/lots.js';
import { buildView } from '../src/lib/model.js';
import { demoMirror, demoShared, ME, MATE } from '../src/lib/demo.js';

const A = 'u-ergi', B = 'u-aldo', C = 'u-ana';
const NAMES = { [A]: 'Ergi', [B]: 'Aldo', [C]: 'Ana' };
const share = (members, o) => Object.assign({ id: 'g1', userId: A, purchaseId: 'p1', members }, o);
/* four tickets of 10,000 L each, all shared */
const entry = (i, o) => Object.assign({ ticket: { id: 't' + i, page: i, shareId: 'g1', soldAt: 0 }, state: 'listed', sale: null, other: null, reservation: null, eachL: 10000 }, o);
const sale = (id, userId, tickets, payoutL, o) => Object.assign({ id, userId, tickets, soldOn: '2026-11-20', money: { payoutL, depositId: null } }, o);
const lotOf = entries => ({ id: 'p1', p: { id: 'p1', userId: A }, tickets: entries, other: [] });
const sold = (i, s, soldAt) => entry(i, { state: 'sold', sale: s, ticket: { id: 't' + i, page: i, shareId: 'g1', soldAt } });

test('round the members, the buyer first, skipping a full share', () => {
  const two = [{ user: A, qty: 2 }, { user: B, qty: 2 }];
  assert.deepEqual(roundRobin(two, 4), [A, B, A, B]);
  assert.deepEqual(roundRobin([{ user: A, qty: 3 }, { user: B, qty: 1 }], 4), [A, B, A, A], 'Aldo has his one');
  assert.deepEqual(roundRobin([{ user: A, qty: 1 }, { user: B, qty: 1 }, { user: C, qty: 1 }], 3), [A, B, C]);
  assert.deepEqual(roundRobin(two, 5), [A, B, A, B, A], 'more sold than shared: round them all');
  assert.deepEqual(membersOf({ userId: A, members: [{ user: B, qty: 1 }, { user: A, qty: 3 }] }).map(m => m.user), [A, B], 'the buyer always first');
});

test('one of four sold, by the buyer: it is the buyer\'s; the cost is split in half, so Aldo owes half of it', () => {
  const s1 = sale('S1', A, 1, 15000);
  const x = splitOf({ share: share([{ user: A, qty: 2 }, { user: B, qty: 2 }]), lot: lotOf([sold(1, s1, 1), entry(2), entry(3), entry(4)]), names: NAMES, me: B });
  const [a, b] = x.members;
  assert.deepEqual(x.sold.map(s => s.user), [A]);
  assert.deepEqual([a.costL, a.earnedL, a.heldL, a.paidL, a.profitL], [20000, 15000, 15000, 40000, -5000]);
  assert.deepEqual([b.costL, b.earnedL, b.profitL, b.balanceL], [20000, 0, -20000, -20000]);
  assert.deepEqual(x.transfers, [{ from: B, to: A, amountL: 20000, fromName: 'Aldo', toName: 'Ergi' }]);
  assert.equal(x.status, 'estimate', 'three still to sell, and the sale is not in the bank');
  assert.equal(owesText(x, B, n => `${n} L`), 'You owe Ergi 20000 L');
  assert.equal(owesText(x, A, n => `${n} L`), 'Aldo owes you 20000 L');
});

test('all four sold on Aldo\'s account: they go Ergi, Aldo, Ergi, Aldo; Aldo pays Ergi back his cost and his half', () => {
  const s1 = sale('S1', B, 2, 40000), s2 = sale('S2', B, 2, 44000, { soldOn: '2026-11-21' });
  const x = splitOf({ share: share([{ user: A, qty: 2 }, { user: B, qty: 2 }]), lot: lotOf([sold(1, s1, 1), sold(2, s1, 1), sold(3, s2, 2), sold(4, s2, 2)]), names: NAMES, me: A });
  assert.deepEqual(x.sold.map(s => [s.entry.ticket.id, s.user]), [['t1', A], ['t2', B], ['t3', A], ['t4', B]]);
  const [a, b] = x.members;
  assert.deepEqual([a.earnedL, a.heldL, a.profitL], [42000, 0, 22000]);
  assert.deepEqual([b.earnedL, b.heldL, b.profitL], [42000, 84000, 22000]);
  assert.deepEqual(x.transfers.map(t => [t.from, t.to, t.amountL]), [[B, A, 62000]], 'his 40,000 cost back and his 22,000 profit');
  assert.equal(x.status, 'estimate', 'the payouts are at today\'s rate until they reach the bank');
  /* in the bank: final, at what the bank credited */
  for (const s of [s1, s2]) s.money.depositId = 'd1';
  assert.equal(splitOf({ share: share([{ user: A, qty: 2 }, { user: B, qty: 2 }]), lot: lotOf([sold(1, s1, 1), sold(2, s1, 1), sold(3, s2, 2), sold(4, s2, 2)]) }).status, 'final');
});

test('the order they sold in: the day, then when it was recorded; sold elsewhere by Aldo counts too, his money', () => {
  const sA = sale('S1', A, 1, 15000, { soldOn: '2026-11-21', money: { payoutL: 15000, depositId: 'd1' } });
  const other = { id: 'o1', qty: 1, tickets: ['t2'], lek: 9000, currency: 'ALL', on: '2026-11-20', by: B, at: 5 };
  const lot = lotOf([sold(1, sA, 10), entry(2, { state: 'sold', other }), entry(3, { state: 'unsold' }), entry(4, { state: 'unsold' })]);
  lot.other = [Object.assign({}, other, { eachL: 9000 })];
  const x = splitOf({ share: share([{ user: A, qty: 2 }, { user: B, qty: 2 }]), lot, names: NAMES });
  assert.deepEqual(x.sold.map(s => [s.entry.ticket.id, s.user, s.seller]), [['t2', A, B], ['t1', B, A]], 'Aldo\'s cash sale came a day earlier: the first sold is Ergi\'s');
  const [a, b] = x.members;
  assert.deepEqual([a.earnedL, a.heldL, b.earnedL, b.heldL], [9000, 15000, 15000, 9000]);
  assert.equal(x.status, 'final', 'the event is over (the rest unsold) and each sale\'s lek is known');
  assert.deepEqual(x.transfers.map(t => [t.from, t.to, t.amountL]), [[B, A, 14000]],
    'Ergi paid 40,000 and holds 15,000 (-25,000) but should end at 9,000 - 20,000 (-11,000); Aldo holds 9,000 but should end at -5,000');
});

test('three partners, uneven shares: the buyer owes nobody; each settles with the buyer', () => {
  const s = sale('S1', C, 3, 36000);
  const x = splitOf({ share: share([{ user: A, qty: 2 }, { user: B, qty: 1 }, { user: C, qty: 1 }]), lot: lotOf([sold(1, s, 1), sold(2, s, 1), sold(3, s, 1), entry(4)]), names: NAMES });
  assert.deepEqual(x.sold.map(s => s.user), [A, B, C]);
  assert.deepEqual(x.members.map(m => Math.round(m.balanceL)), [32000, 2000, -34000]);
  assert.deepEqual(x.transfers.map(t => [t.from, t.to, t.amountL]), [[C, A, 32000], [C, B, 2000]]);
  assert.equal(transfersOf([{ user: A, balanceL: 0.2 }, { user: B, balanceL: -0.2 }]).length, 0, 'under half a lek is even');
});

test('in the inventory: a teammate\'s lot is shown, its money is not yours; their listing and sale only say where the tickets went', () => {
  const ev = { key: 'e1', num: 1, vgEventId: '', time: Date.parse('2026-12-01T20:00:00'), info: { name: 'Albania vs Serbia' }, sectors: [] };
  const theirs = { id: 'p1', userId: A, partner: true, eventKey: 'e1', qty: 4, price: 10000, currency: 'ALL', boughtOn: '2026-11-01', spentAll: 40000, assigned: {} };
  const tickets = [1, 2, 3, 4].map(i => ({ id: 't' + i, userId: A, purchaseId: 'p1', page: i, shareId: 'g1', price: 10000, currency: 'ALL', saleId: i <= 2 ? 'S1' : null }));
  const mine = { id: 'LB', userId: B, eventKey: 'e1', tickets: 6, statusKind: 'active', money: { payoutL: 5000 } };
  const hers = { id: 'LA', userId: A, partner: true, eventKey: 'e1', tickets: 4, statusKind: 'active', money: { payoutL: 5000 } };
  const s1 = { id: 'S1', userId: A, partner: true, eventKey: 'e1', listingId: 'LA', tickets: 2, status: 'Complete', money: { payoutL: 30000 } };
  const inv = lotsOf({
    events: [ev], purchases: [theirs], listings: [mine, hers], sales: [s1], tickets,
    links: tickets.flatMap(t => [{ listingId: 'LA', ticketId: t.id }, { listingId: 'LB', ticketId: t.id }]),
    lekOf: a => a, isPaid: () => true, now: Date.parse('2026-11-20T10:00:00')
  });
  const g = inv.byKey.e1;
  assert.equal(g.lots.length, 1);
  assert.equal(g.lots[0].mine, false);
  assert.deepEqual(g.lots[0].tickets.map(e => e.state), ['sold', 'sold', 'listed', 'listed']);
  assert.deepEqual([inv.total.spentL, inv.total.payoutL, inv.total.bought], [0, 0, 0], 'Ergi\'s spend and sales are not Aldo\'s money');
  assert.deepEqual(g.listings.map(l => l.id), ['LB'], 'her listing is not on his list');
  assert.deepEqual(g.sales, [], 'nor her sale');
  assert.deepEqual(inv.toBuy.map(e => e.key), ['l:LB'], 'his own listing lists more than the shared tickets left on it: the rest are his to buy; hers never are');
});

test('the whole view: a lot a teammate shares with you, sold on their viagogo, rings for your StubHub and theirs', () => {
  const NOW = Date.parse('2026-11-14T10:00:00');
  const plain = buildView(demoMirror(NOW), ME, { now: NOW });
  const v = buildView(demoShared(demoMirror(NOW), NOW), ME, { now: NOW });
  const groups = v.vital.groups.filter(g => g.key.startsWith('sh:88'));
  assert.deepEqual(groups.map(g => [g.key, g.mine, g.ownerName, g.items.map(a => a.ticket.id)]),
    [['sh:880001', true, '', ['s1', 's2']], ['sh:880002', false, 'Alex', ['s1', 's2']]]);
  assert.match(groups[1].message.title, /^DOUBLE SALE RISK · Alex must take 2 tickets off StubHub$/);
  assert.equal(v.shares.length, 1);
  const s = v.shares[0];
  assert.deepEqual([s.mine, s.buyerName, s.sold.map(x => x.user)], [false, 'Alex', [MATE, ME]], 'the first sold is Alex\'s (the buyer), the second yours');
  assert.equal(s.status, 'estimate');
  const lot = v.inventory.lotById.p8;
  assert.deepEqual([lot.mine, lot.tickets.map(e => e.splitTo || '-')], [false, [MATE, ME, '-', '-']]);
  assert.deepEqual([v.inventory.total.spentL, v.inventory.total.payoutL], [plain.inventory.total.spentL, plain.inventory.total.payoutL], 'Alex\'s lot is not your money');
  assert.ok(!v.listings.some(l => l.id === '20000000008'), 'Alex\'s listing is not on your list');
  assert.ok(v.sharedPurchases.some(p => p.id === 'p8' && p.partner));
});

test('a sync keeps your own links to a teammate\'s shared tickets; orphans go', async () => {
  const { prune, emptyMirror } = await import('../src/lib/shapes.js');
  const m = Object.assign(emptyMirror(), {
    listings: { 'sh:99': { id: 'sh:99', userId: ME } },
    /* my StubHub listing holds the teammate's shared s1: my link, read with my own */
    ticketLinks: [{ listingId: 'sh:99', ticketId: 's1' }, { listingId: 'sh:99', ticketId: 'gone' }],
    sharedLots: { p9: { id: 'p9', userId: MATE } },
    sharedTickets: { s1: { id: 's1', userId: MATE, purchaseId: 'p9', shareId: 'g9' }, orphan: { id: 'orphan', userId: MATE, purchaseId: 'nolot', shareId: 'g9' } },
    sharedLinks: [{ listingId: 'A1', ticketId: 's1' }, { listingId: 'A1', ticketId: 'orphan' }]
  });
  prune(m);
  assert.deepEqual(m.ticketLinks, [{ listingId: 'sh:99', ticketId: 's1' }]);
  assert.deepEqual(Object.keys(m.sharedTickets), ['s1']);
  assert.deepEqual(m.sharedLinks, [{ listingId: 'A1', ticketId: 's1' }]);
});
