/* Lot review (the extension's docs/plans/lot-review.md): a lot's review
 * from the view and the raw rows, the lock on its expected payout, and the
 * Review tab's book. The math itself is tested in the extension
 * (tests/reviews.test.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { lotsOf, expectLocked } from '../src/lib/lots.js';
import { reviewsOf, lotReview, reviewBook, periodFrom } from '../src/lib/reviews.js';
import { SK } from '../src/lib/sk.js';
import { buildView } from '../src/lib/model.js';
import { demoMirror, ME } from '../src/lib/demo.js';

const NOW = Date.parse('2026-11-30T10:00:00Z');
const PAST = Date.parse('2026-11-20T19:00:00Z');
const SOON = Date.parse('2026-12-20T19:00:00Z');
const lekOf = (amount, currency) => (currency === 'USD' ? amount * 100 : amount);
const isPaid = s => s.status === 'Complete';
const T = day => Date.parse(day + 'T12:00:00Z');

/* a daily record of the event: section E106 at shown 63 / 70, r 0.7 */
const rec = day => ({ day, summary: { v: 1, day, main: 'in|USD', kinds: { 'in|USD': { scans: 2, r: 0.7, sold: { listings: 1, tickets: 1, value: 70, partial: 0 },
  sections: { k1: { label: 'Section E106', last: [4, 8, 63, 70], low: 63, sold: [1, 1, 70], added: [0, 0] } } } } } });
const days = [];
for (let d = 2; d <= 16; d++) days.push(rec(`2026-11-${String(d).padStart(2, '0')}`));

const ev = (key, time, extra) => Object.assign({ key, num: 1, time, info: { name: 'Max Amini' }, venueId: 'v1', sectors: [{ id: '1', code: 'E106', price: null }],
  vgScans: { days, scans: [] }, lastSales: [] }, extra);
const lot = (id, extra) => Object.assign({ id, userId: 'me', eventKey: 'e1', sectorId: '1', qty: 2, price: 2500, currency: 'ALL', spentAll: 5000,
  boughtOn: '2026-11-01', createdAt: 1, expectPayout: 10000, expectAt: T('2026-11-01'), assigned: { listings: {}, sales: { S1: 2 } } }, extra);
const sale = (id, extra) => Object.assign({ id, eventKey: 'e1', listingId: 'L1', tickets: 2, status: 'Complete', soldOn: '2026-11-16', section: 'E106',
  money: { missing: null, costL: 5000, payoutL: 8000 } }, extra);
/* the listing that held it: $130 from Nov 2, $95 on Nov 15, sold Nov 16 */
const mirror = { listings: { L1: { id: 'L1', price: 95, currency: 'USD', section: 'E106', history: [
  { at: T('2026-11-02'), price: 130, tickets: 2, status: 'Active' },
  { at: T('2026-11-15'), price: 95, tickets: 2, status: 'Active' },
  { at: T('2026-11-16'), price: 95, tickets: 0, status: 'Sold' }
] } }, sales: {}, priceCmp: {}, fx: {}, team: {} };

function view(purchases, sales, events) {
  return { me: 'me', events, venues: [{ id: 'v1', name: 'Arena Kombëtare' }], vgEvents: [],
    inventory: lotsOf({ events, purchases, listings: [], sales, lekOf, isPaid, now: NOW }) };
}

test('a finished lot: its outcome against the expected payout, too dear, held high then cut late', () => {
  const v = view([lot('p1')], [sale('S1')], [ev('e1', PAST)]);
  const r = lotReview(v, mirror, 'p1', { now: NOW });
  assert.equal(r.state, 'done');
  assert.equal(r.doneOn, '2026-11-16');
  assert.equal(r.venue, 'Arena Kombëtare');
  assert.equal(r.outcome.size, 'small', '8,000 L: a profit, under the 10,000 L expected');
  assert.equal(r.outcome.vsExpectL, -2000);
  assert.equal(r.days, 15);
  assert.equal(r.timeline.days.length, 14, 'Nov 2 to Nov 15: sold out on the 16th');
  assert.equal(r.tooDear.verdict, 'too_dear');
  assert.equal(r.tooDear.daysAbove, 13);
  assert.equal(r.style.style, 'held_cut_late');
  assert.equal(r.locked, true, 'sold: its expected payout is locked');
  assert.equal(expectLocked(v.inventory.lotById.p1), true);
});

test('a lot still selling: no verdict; one not sold yet: open and editable; an expected payout typed after selling is not judged', () => {
  const v = view([lot('p2', { qty: 4, spentAll: 10000, assigned: { listings: {}, sales: { S1: 2 } } }), lot('p3', { assigned: { listings: {}, sales: {} } })],
    [sale('S1')], [ev('e1', SOON)]);
  const all = reviewsOf(v, mirror, { now: NOW });
  const p2 = all.byId.p2, p3 = all.byId.p3;
  assert.equal(p2.state, 'progress');
  assert.equal(p2.outcome, null);
  assert.equal(p2.sofar.soldQty, 2);
  assert.equal(p3.state, 'open');
  assert.equal(p3.locked, false);
  const late = lotReview(view([lot('p4', { expectAt: T('2026-11-20') })], [sale('S1')], [ev('e1', PAST)]), mirror, 'p4', { now: NOW });
  assert.equal(late.late, true);
  assert.equal(late.outcome.basis, 'margin', 'judged by the 25% margin instead');
  assert.equal(late.outcome.size, 'big', '+60% on cost');
  /* a lot made after the sale (sold first, bought after), its expected payout typed with it: it counts */
  const made = T('2026-11-20');
  const first = lotReview(view([lot('p7', { createdAt: made, expectAt: made + 60000 })], [sale('S1')], [ev('e1', PAST)]), mirror, 'p7', { now: NOW });
  assert.equal(first.late, false);
  assert.equal(first.outcome.basis, 'expected');
});

test('unsold when the event is over: payout 0, a loss (LR6); never a teammate\'s lot', () => {
  const v = view([lot('p5', { assigned: { listings: {}, sales: {} } }), lot('p6', { userId: 'mate' })], [], [ev('e1', PAST)]);
  const all = reviewsOf(v, mirror, { now: NOW });
  const r = all.byId.p5;
  assert.equal(r.state, 'done');
  assert.equal(r.unsold, 2);
  assert.equal(r.outcome.payoutL, 0);
  assert.equal(r.outcome.size, 'loss');
  assert.equal(r.doneOn, SK.reviews.dayKey(PAST));
  assert.equal(all.byId.p6, undefined, 'someone else\'s lot has no review here');
});

test('the Review tab\'s book: the period, too few lots for advice, the groups', () => {
  const v = view([lot('p1'), lot('p5', { assigned: { listings: {}, sales: {} } })], [sale('S1')], [ev('e1', PAST)]);
  const all = reviewsOf(v, mirror, { now: NOW });
  const b = reviewBook(all.lots, { period: 'all', now: NOW });
  assert.equal(b.done.length, 2);
  assert.equal(b.enough, false);
  assert.deepEqual(b.advice, []);
  assert.equal(b.total.n, 2);
  assert.deepEqual(b.strip.map(s => s.mark).join(''), 'sL');
  assert.equal(b.venues[0].label, 'Arena Kombëtare');
  assert.equal(b.events.length, 1);
  assert.equal(reviewBook(all.lots, { period: '30', now: Date.parse('2027-03-01') }).done.length, 0, 'out of the last 30 days');
  assert.equal(periodFrom('90', NOW), '2026-09-01');
  assert.equal(periodFrom('all', NOW), '');
  assert.equal(reviewBook(all.lots, { period: 'all', now: NOW, filter: r => r.id === 'p1' }).done.length, 1, 'the search');
});

test('the demo: its finished lots make a Review tab with advice', () => {
  const m = demoMirror(NOW);
  const v = buildView(m, ME, { now: NOW });
  const all = reviewsOf(v, m, { now: NOW });
  const b = reviewBook(all.lots, { period: 'all', now: NOW });
  assert.ok(b.done.length >= 5, `${b.done.length} finished`);
  assert.equal(b.enough, true);
  assert.ok(b.advice.some(a => a.key === 'target'), b.advice.map(a => a.key).join());
  assert.equal(all.byId.p1.expectIn, 24000);
  assert.equal(all.byId.p9, undefined, "a teammate's lot");
});
