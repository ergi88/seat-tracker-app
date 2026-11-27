/* Tickets, the pure part: a counted lot's pages pre-ticked, viagogo's Seats
 * read, a sale matched to its tickets (or left to be picked), and which PDFs
 * go after their event. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { preTicksOf, parseSeats, autoSellPlan, expiredFiles, orphanFiles, seatKey } from '../src/lib/tickets.js';

const DAY = 86400000;
const entry = (id, seat, row = 'O', extra = {}) => ({ ticket: Object.assign({ id, seat, row, saleId: null }, extra) });

test('a counted lot getting its PDF: sold first, then sold elsewhere, then listed, the rest free', () => {
  const lot = {
    sales: [{ sale: { id: 'S1' }, qty: 2, via: 'listing', listing: { id: 'L1' } }, { sale: { id: 'S2' }, qty: 1, via: 'hand' }],
    other: [{ id: 'o1', qty: 1 }],
    on: [{ listing: { id: 'L1' }, qty: 4, sold: 2, listed: 2 }, { listing: null, listingId: 'gone', qty: 1, listed: 0 }]
  };
  assert.deepEqual(preTicksOf(lot, 7).map(k => [k.kind, k.saleId || k.otherId || k.listingId || '', k.listingId || '']), [
    ['sale', 'S1', 'L1'], ['sale', 'S1', 'L1'], ['sale', 'S2', ''], ['other', 'o1', ''], ['listing', 'L1', 'L1'], ['listing', 'L1', 'L1'], ['free', '', '']
  ]);
  assert.equal(preTicksOf(lot, 2).length, 2, 'a shorter PDF: the first of them');
  assert.deepEqual(preTicksOf(null, 2).map(k => k.kind), ['free', 'free']);
});

test('viagogo\'s Seats, as written', () => {
  assert.deepEqual(parseSeats('1-4'), ['1', '2', '3', '4']);
  assert.deepEqual(parseSeats('Seats 1 - 3'), ['1', '2', '3']);
  assert.deepEqual(parseSeats('1, 2, 03'), ['1', '2', '3']);
  assert.deepEqual(parseSeats('12 to 13'), ['12', '13']);
  assert.deepEqual(parseSeats('A1-A3'), ['A1', 'A2', 'A3']);
  assert.deepEqual(parseSeats('7; 9 and 11'), ['7', '9', '11']);
  assert.deepEqual(parseSeats(''), []);
  assert.deepEqual(parseSeats('1-400'), [], 'a range that long is not seats');
  assert.deepEqual(parseSeats('A1-B3'), []);
  assert.equal(seatKey(' a-01 '), 'A01', 'letters kept, case folded');
  assert.equal(seatKey('007'), '7');
});

test('a sale is matched when its Seats name exactly its tickets, in its row', () => {
  const candidates = [entry('t1', '1'), entry('t2', '2'), entry('t3', '3'), entry('t4', '4'), entry('t5', '3', 'P')];
  const pick = (s, extra = {}) => Object.assign({ sale: Object.assign({ id: 'S', tickets: 2, row: 'O' }, s), matched: 0, candidates }, extra);
  assert.deepEqual(autoSellPlan([pick({ seats: '3-4' })]), [{ saleId: 'S', ticketIds: ['t3', 't4'] }]);
  assert.deepEqual(autoSellPlan([pick({ seats: '3-4', row: '' })]), [], 'no row: seat 3 is in two rows, ask');
  assert.deepEqual(autoSellPlan([pick({ seats: '3' })]), [], 'Seats name 1, the sale took 2: ask');
  assert.deepEqual(autoSellPlan([pick({ seats: '' })]), [], 'no Seats: ask');
  assert.deepEqual(autoSellPlan([pick({ seats: '8-9' })]), [], 'not on this listing: ask');
  assert.deepEqual(autoSellPlan([pick({ seats: '3-4' }, { matched: 1 })]), [], 'one already picked by hand: left alone');
});

test('a PDF goes 7 days after its event: the printed time, else the event\'s', () => {
  const now = Date.parse('2026-11-27T12:00:00Z');
  const tickets = [
    { id: 'a', filePath: 'u/a.pdf', eventAt: now - 8 * DAY },
    { id: 'b', filePath: 'u/b.pdf', eventAt: now - 6 * DAY },
    { id: 'c', filePath: 'u/c.pdf', eventAt: 0 },
    { id: 'd', filePath: '', eventAt: now - 30 * DAY },
    { id: 'e', filePath: 'u/e.pdf', eventAt: 0 }
  ];
  const eventTimeOf = t => (t.id === 'c' ? now - 10 * DAY : null);
  assert.deepEqual(expiredFiles({ tickets, eventTimeOf, now }).map(t => t.id), ['a', 'c']);
});

test('a file no ticket points at goes, once it is a day old', () => {
  const now = Date.parse('2026-11-27T12:00:00Z');
  const iso = ms => new Date(ms).toISOString();
  const files = [
    { name: 'a.pdf', created_at: iso(now - 3 * DAY) },
    { name: 'gone.pdf', created_at: iso(now - 3 * DAY) },
    { name: 'fresh.pdf', created_at: iso(now - 3600000) },
    { name: 'cleared.pdf', created_at: iso(now - 3 * DAY) },
    { name: 'notes.txt', created_at: iso(now - 3 * DAY) }
  ];
  const tickets = [{ id: 'a', filePath: 'u/a.pdf' }, { id: 'cleared', filePath: '' }];
  assert.deepEqual(orphanFiles({ files, tickets, now }).map(f => f.name), ['gone.pdf', 'cleared.pdf']);
});
