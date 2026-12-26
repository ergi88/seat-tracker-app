/* Tickets, the pure part: a counted lot's pages pre-ticked, viagogo's Seats
 * read, a sale matched to its tickets (or left to be picked), and which PDFs
 * go after their event. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { preTicksOf, parseSeats, autoSellPlan, expiredFiles, orphanFiles, seatKey, blankTickets, matchPages, isReceived, reservationSales,
  noteSeats, nextSeat, seatStep, followPages, seatRun, restSeats } from '../src/lib/tickets.js';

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

test('a lot\'s tickets before its PDF: seats from its note when it names exactly as many', () => {
  assert.deepEqual(blankTickets(2, 'R5 S10, R5 S11'), [{ row: '5', seat: '10' }, { row: '5', seat: '11' }], 'the checkout drawer\'s notes');
  assert.deepEqual(blankTickets(3, 'row 5, 10-12'), [{ row: '5', seat: '10' }, { row: '5', seat: '11' }, { row: '5', seat: '12' }]);
  assert.deepEqual(blankTickets(2, '7, 9'), [{ row: '', seat: '7' }, { row: '', seat: '9' }]);
  assert.deepEqual(blankTickets(3, '10-11'), [{ row: '', seat: '' }, { row: '', seat: '' }, { row: '', seat: '' }], 'two seats for three tickets: blank');
  assert.deepEqual(blankTickets(1, ''), [{ row: '', seat: '' }]);
  assert.deepEqual(blankTickets(0, '1-4'), []);
});

test('a PDF for a lot with its tickets: by number, else row and seat, else in order, else a new one', () => {
  const tickets = [
    { id: 'a', serial: 'ALB 1', row: 'O', seat: '1', filePath: 'u/a.pdf' },
    { id: 'b', serial: '', row: 'O', seat: '2' },
    { id: 'c', serial: '', row: '', seat: '' },
    { id: 'd', serial: '', row: 'P', seat: '9' }
  ];
  const pages = [
    { serial: 'ALB 1', row: 'O', seat: '1' },      // a: its number (it has its PDF: replaced)
    { serial: 'ALB 7', row: 'O', seat: '02' },     // b: its seat
    { serial: 'ALB 8', row: 'Q', seat: '5' },      // c: the one whose seat is not known
    { serial: '', row: '', seat: '' },             // d: the page's seat not read, so the next with no PDF
    { serial: 'ALB 9', row: 'R', seat: '1' }       // none left: new
  ];
  assert.deepEqual(matchPages(pages, tickets).map(x => [x.ticketId, x.how]), [['a', 'serial'], ['b', 'seat'], ['c', 'order'], ['d', 'order'], [null, 'new']]);
  assert.deepEqual(matchPages([{ serial: '', row: 'Q', seat: '5' }], [{ id: 'd', serial: '', row: 'P', seat: '9' }]).map(x => x.how), ['new'],
    'a known seat never goes on a ticket that is another known seat');
});

test('a ticket has come: received, or a PDF ticket with its file', () => {
  assert.equal(isReceived({ receivedAt: 5 }), true);
  assert.equal(isReceived({ filePath: 'u/x.pdf' }), true, 'from before received_at');
  assert.equal(isReceived({ fileGoneAt: 5 }), true, 'its PDF deleted after the event: it had come');
  assert.equal(isReceived({ delivery: 'mobile', filePath: 'u/x.pdf' }), false, 'a mobile transfer comes when you say so');
  assert.equal(isReceived({}), false);
});

test('the sales a reservation may have become: its listing, its size, not older than the day before, none of their tickets picked', () => {
  const r = { id: 'R1', listingId: 'L1', tickets: 2, createdAt: Date.parse('2026-11-14T10:00:00Z') };
  const sales = [
    { id: 'S1', listingId: 'L1', tickets: 2, soldOn: '2026-11-14' },
    { id: 'S2', listingId: 'L1', tickets: 3, soldOn: '2026-11-14' },     // another size
    { id: 'S3', listingId: 'L2', tickets: 2, soldOn: '2026-11-14' },     // another listing
    { id: 'S4', listingId: 'L1', tickets: 2, soldOn: '2026-11-10' },     // older
    { id: 'S5', listingId: 'L1', tickets: 2, soldOn: '2026-11-13' },     // the day before: kept
    { id: 'S6', listingId: 'L1', tickets: 2, soldOn: '2026-11-15' }      // its tickets picked already
  ];
  assert.deepEqual(reservationSales(r, sales, [{ id: 't1', saleId: 'S6' }]).map(s => s.id), ['S1', 'S5']);
  assert.deepEqual(reservationSales(null, sales, []), []);
});

/* ---- autofill ---- */
test('the next seat: a number at its end goes on, its letters and zeros kept', () => {
  assert.equal(nextSeat('20'), '21');
  assert.equal(nextSeat('A12'), 'A13');
  assert.equal(nextSeat('09'), '10');
  assert.equal(nextSeat('007', 2), '009');
  assert.equal(nextSeat('11', 2), '13');
  assert.equal(nextSeat('12A'), '', 'no number at its end: nothing');
  assert.equal(nextSeat(''), '');
  assert.equal(nextSeat('1', -1), '', 'not below 1');
  assert.equal(seatStep('11', '13'), 2);
  assert.equal(seatStep('20', '19'), -1);
  assert.equal(seatStep('20', '30'), 1, 'a jump is no step');
  assert.equal(seatStep('A1', 'B2'), 1);
});

const pg = (page, x = {}) => {
  const out = Object.assign({ page, sectorText: '', row: '', seat: '', price: '' }, x);
  out.typed = Object.fromEntries(['sectorText', 'row', 'seat', 'price'].map(k => [k, out[k] !== '']));
  return out;
};
const cols = pages => pages.map(x => [x.sectorText, x.row, x.seat, String(x.price)]);

test('New Lot: a box nobody typed follows the ticket before it', () => {
  const pages = [pg(1, { sectorText: 'TRIBUNA E206', row: '5', seat: '20', price: 4500 }), pg(2), pg(3), pg(4), pg(5)];
  followPages(pages);
  assert.deepEqual(cols(pages), [1, 2, 3, 4, 5].map(i => ['TRIBUNA E206', '5', String(19 + i), '4500']));
  assert.ok(!pages[1].typed.seat, 'still following');

  pages[0].seat = '30'; followPages(pages);
  assert.deepEqual(pages.map(x => x.seat), ['30', '31', '32', '33', '34'], 'the first changed: the rest follow');

  pages[2].seat = '40'; pages[2].typed.seat = true; followPages(pages);
  assert.deepEqual(pages.map(x => x.seat), ['30', '31', '40', '41', '42'], 'one typed: the ones after go on from it');
});

test('New Lot: every second seat, the PDF read kept, the price list first, the box being typed left alone', () => {
  const odd = [pg(1, { seat: '11' }), pg(2, { seat: '13' }), pg(3), pg(4)];
  assert.deepEqual(followPages(odd).map(x => x.seat), ['11', '13', '15', '17']);

  const read = [pg(1, { seat: '20' }), pg(2, { seat: '27' }), pg(3)];
  assert.deepEqual(followPages(read).map(x => x.seat), ['20', '27', '28'], 'what the PDF read stays');

  const priced = [pg(1), pg(2)];
  assert.deepEqual(followPages(priced, { firstPrice: '3000' }).map(x => x.price), ['3000', '3000']);

  const typing = [pg(1, { seat: '20' }), pg(2)];
  followPages(typing);
  typing[1].seat = ''; typing[1].typed.seat = false;
  followPages(typing, { skip: { page: 2, key: 'seat' } });
  assert.equal(typing[1].seat, '', 'emptied while typed in: left empty');
  followPages(typing);
  assert.equal(typing[1].seat, '21', 'left empty: follows again');
});

test('a lot with no PDF: one seat becomes the run of its tickets', () => {
  assert.deepEqual(seatRun('20', 5), { text: '20-24', row: '', start: '20' });
  assert.deepEqual(seatRun('row 5, 20', 3), { text: 'row 5, 20-22', row: '5', start: '20' });
  assert.deepEqual(seatRun('R5 S20', 2), { text: 'row 5, 20-21', row: '5', start: '20' });
  assert.equal(seatRun('A9', 3).text, 'A9-A11');
  assert.equal(seatRun('20', 1), null, 'one ticket: nothing to run');
  assert.equal(seatRun('20-24', 5), null, 'a range already');
  assert.equal(seatRun('12A', 3), null);
  for (const [note, n] of [['20', 5], ['row 5, 20', 3], ['R5 S20', 2], ['A9', 3]]) {
    assert.equal(blankTickets(n, seatRun(note, n).text).filter(x => x.seat).length, n, `${note}: the run fills every ticket`);
  }
  assert.deepEqual(blankTickets(2, seatRun('R5 S20', 2).text), [{ row: '5', seat: '20' }, { row: '5', seat: '21' }]);
  assert.equal(noteSeats('10-15').length, 6, 'how many seats a note names');
  assert.equal(noteSeats('R5 S10, R5 S11').length, 2);
  assert.deepEqual(noteSeats(''), []);
});

test('a seat saved on a ticket: the blank ones right after it take the next seats', () => {
  const t = (id, seat = '', row = '') => ({ id, seat, row });
  const lot = [t('a'), t('b', '20', '5'), t('c'), t('d', '', '7'), t('e', '30'), t('f')];
  assert.deepEqual(restSeats(lot, 'b'), [{ id: 'c', seat: '21', row: '5' }, { id: 'd', seat: '22', row: null }], 'up to the first with a seat');
  assert.deepEqual(restSeats(lot, 'e'), [{ id: 'f', seat: '31', row: null }]);
  assert.deepEqual(restSeats(lot, 'a'), [], 'no seat saved: nothing');
  assert.deepEqual(restSeats([t('x', 'VIP')], 'x'), []);
});
