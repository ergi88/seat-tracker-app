/* ------------------------------------------------------------------
 * Tickets, the pure part: what the app works out before it writes.
 *
 *   preTicksOf(lot, n)    a counted lot getting its PDF: where each page's
 *                         ticket went, in page order, from what the lot says
 *                         (sold first, then sold elsewhere, then listed)
 *   parseSeats(text)      viagogo's Seats ("1-4", "1, 2, 3") as seat keys
 *   autoSellPlan(picks)   which tickets a sale took, when its Seats (and
 *                         row) name exactly as many of the listing's tickets
 *   expiredFiles(...)     PDFs due to go: 7 days after their event
 *   orphanFiles(...)      PDFs in the bucket no ticket points at any more
 *   blankTickets(n, note) a lot's tickets before its PDF: row and seat from
 *                         its Seats note when it names exactly n seats
 *   nextSeat, followPages, seatRun, restSeats
 *                         autofill: a box worked out from the ones before it
 *   matchPages(...)       a PDF arriving for a lot that has its tickets:
 *                         which ticket each page is
 *   isReceived(t)         the ticket itself has come
 * ------------------------------------------------------------------ */

import { SK } from './sk.js';

const DAY = 24 * 60 * 60 * 1000;
export const KEEP_PDF_DAYS = 7;

/* "07" and "7", "a1" and "A 1" are the same seat. seatKey, parseSeats and
 * autoSellPlan live in the extension's core/stages.js now, so a PC matches a
 * sale to its tickets by the very same rule (and the double-sale alarm does
 * not wait for the app to be opened). */
export const seatKey = s => SK.stages.seatKey(s);

/* lot: a counted lot from lib/lots.js -> [{ kind: 'sale'|'other'|'listing'|'free', saleId, listingId, otherId }], n long */
export function preTicksOf(lot, n) {
  const out = [];
  const push = (k, q) => { for (let i = 0; i < q && out.length < n; i++) out.push(Object.assign({}, k)); };
  for (const s of (lot && lot.sales) || []) {
    push({ kind: 'sale', saleId: s.sale.id, listingId: s.via === 'listing' && s.listing ? s.listing.id : null }, s.qty);
  }
  for (const x of (lot && lot.other) || []) push({ kind: 'other', otherId: x.id }, x.qty);
  for (const o of (lot && lot.on) || []) if (o.listing && o.listed > 0) push({ kind: 'listing', listingId: o.listing.id }, o.listed);
  while (out.length < n) out.push({ kind: 'free' });
  return out;
}

/* -> seat keys, or [] when it does not read as seats. "1-4" "1 - 4" "1 to 4"
 * "1, 2, 3" "A1-A3" "12;13"; a range of more than 50 is not believed */
export const parseSeats = text => SK.stages.parseSeats(text);

/* picks: lib/lots.js inventory.toPick. A sale no ticket names yet (matched
 * 0) whose Seats name exactly its number of the listing's unsold tickets,
 * one each, in its row when it gives one -> [{ saleId, ticketIds }] */
export const autoSellPlan = picks => SK.stages.autoSellPlan(picks);

/* tickets whose PDF is due to go: their event (as printed, else the
 * event's own time) more than 7 days ago. eventTimeOf(ticket) -> ms or null */
export function expiredFiles({ tickets, eventTimeOf, now = Date.now(), days = KEEP_PDF_DAYS }) {
  return (tickets || []).filter(t => {
    if (!t.filePath) return false;
    const at = t.eventAt || (eventTimeOf ? eventTimeOf(t) : null);
    return !!at && at + days * DAY < now;
  });
}

/* files: the bucket's listing of your folder ([{ name, created_at }]).
 * A file whose ticket is gone, or no longer points at it, goes once it is a
 * day old (a ticket being saved on another phone right now is not touched). */
export function orphanFiles({ files, tickets, now = Date.now(), minAge = DAY }) {
  const live = new Set((tickets || []).filter(t => t.filePath).map(t => String(t.filePath).split('/').pop()));
  return (files || []).filter(f => {
    if (!f || !f.name || !/\.pdf$/i.test(f.name) || live.has(f.name)) return false;
    const at = Date.parse(f.created_at || f.updated_at || '') || 0;
    return at > 0 && now - at > minAge;
  });
}

/* The ticket itself has come: received_at (a PDF attached, or a mobile
 * transfer you said came). A PDF ticket from before received_at counts as
 * come once it has (or had) its file. Shared with the extension
 * (core/stages.js), whose alerts about tickets not here yet use it too. */
export const isReceived = t => SK.stages.isReceived(t);

const ROW_HEAD = /^\s*(?:row|rreshti|r)\s*([A-Z0-9]+)\s*[,;:]?\s*/i;
const PAIR = /^R\s*(\S+)\s+S\s*(\S+)$/i;

/* the seats a lot's Seats note names, however many: [{ row, seat }].
 * "R5 S10, R5 S11" (the drawer's notes), "row 5, 10-13", "10-13" */
export function noteSeats(note) {
  const text = String(note || '').trim();
  if (!text) return [];
  const pairs = text.split(/\s*,\s*/).map(p => PAIR.exec(p));
  if (pairs.every(Boolean)) return pairs.map(m => ({ row: m[1], seat: m[2] }));
  const r = ROW_HEAD.exec(text);
  return parseSeats(r ? text.slice(r[0].length) : text).map(seat => ({ row: r ? r[1] : '', seat }));
}

/* n tickets of a lot with no PDF yet: [{ row, seat }]. The lot's Seats note
 * fills them when it names exactly n seats; else they stay blank, to be
 * filled one by one or by the PDF. */
export function blankTickets(n, note) {
  const out = Array.from({ length: Math.max(0, n) }, () => ({ row: '', seat: '' }));
  if (!out.length) return out;
  const named = noteSeats(note);
  return named.length === n ? named : out;
}

/* ---- autofill: what a box can be worked out from ----
 * Tickets of one lot sit side by side, in the same sector and row, at one
 * price: a box nobody typed in follows the ticket before it. */

const NUM_END = /^(.*?)(\d+)$/;
/* the seat `step` on from this one: "20" -> "21", "A12" -> "A13", "09" -> "10";
 * '' when it has no number at its end (or would go below 1) */
export function nextSeat(seat, step = 1) {
  const m = NUM_END.exec(String(seat ?? '').trim());
  if (!m) return '';
  const n = Number(m[2]) + step;
  if (n < 1) return '';
  return m[1] + (m[2].length > 1 && m[2][0] === '0' ? String(n).padStart(m[2].length, '0') : String(n));
}
/* how a run goes from seat a to seat b: every seat (±1) or every second
 * (±2, stadiums that number odd and even sides); anything else: 1 */
export function seatStep(a, b) {
  const x = NUM_END.exec(String(a ?? '').trim()), y = NUM_END.exec(String(b ?? '').trim());
  if (!x || !y || x[1].toUpperCase() !== y[1].toUpperCase()) return 1;
  const d = Number(y[2]) - Number(x[2]);
  return [-2, -1, 1, 2].includes(d) ? d : 1;
}

/* New Lot's ticket boxes. pages: the kept ones, in order, each { page,
 * sectorText, row, seat, price, typed: { sectorText, row, seat, price } }.
 * A box typed (by you, or read off the PDF) stays; any other follows the
 * ticket before it: its sector, row and price, and the next seat (at the
 * step of the two before). The first ticket's price, when not typed, is
 * firstPrice (the sector's on the price list). skip: { page, key }, the box
 * being typed in, left as it is (it follows again once you leave it empty).
 * Changes the pages in place. */
export const FOLLOWS = ['sectorText', 'row', 'seat', 'price'];
export function followPages(pages, { firstPrice = '', skip = null } = {}) {
  pages.forEach((pg, i) => {
    const prev = pages[i - 1] || null, before = pages[i - 2] || null;
    for (const k of FOLLOWS) {
      if ((pg.typed && pg.typed[k]) || (skip && skip.page === pg.page && skip.key === k)) continue;
      let val = '';
      if (k === 'seat') val = prev && prev.seat ? nextSeat(prev.seat, before && before.seat ? seatStep(before.seat, prev.seat) : 1) : '';
      else if (prev) val = prev[k] ?? '';
      else if (k === 'price') val = firstPrice ?? '';
      if (pg[k] !== val) pg[k] = val;
    }
  });
  return pages;
}

/* A lot with no PDF: its Seats box holding one seat ("20", "row 5, 20",
 * "R5 S20") for n tickets -> the run they make: { text: "row 5, 20-24",
 * row, start }; null when it is no single seat, or n is 1 */
export function seatRun(note, n) {
  const t = String(note || '').trim();
  if (!(Number(n) > 1) || !t) return null;
  const pair = PAIR.exec(t);
  const r = pair ? null : ROW_HEAD.exec(t);
  const row = pair ? pair[1] : r ? r[1] : '';
  const seat = (pair ? pair[2] : r ? t.slice(r[0].length) : t).trim();
  if (!/^[A-Z]*\d+$/i.test(seat)) return null;
  const last = nextSeat(seat, Number(n) - 1);
  if (!last) return null;
  return { text: `${row ? `row ${row}, ` : ''}${seat}-${last}`, row, start: seat };
}

/* After a ticket's seat is saved: the tickets right after it with no seat
 * (up to the first that has one) and the seats they take on from it, with
 * its row where theirs is blank. tickets: the lot's, in page order ->
 * [{ id, seat, row }] (row null: theirs stays) */
export function restSeats(tickets, savedId) {
  const list = tickets || [];
  const i = list.findIndex(t => t.id === savedId);
  if (i < 0 || !list[i].seat) return [];
  const out = [];
  let seat = list[i].seat;
  for (const t of list.slice(i + 1)) {
    if (String(t.seat || '').trim()) break;
    seat = nextSeat(seat);
    if (!seat) break;
    out.push({ id: t.id, seat, row: !String(t.row || '').trim() && list[i].row ? list[i].row : null });
  }
  return out;
}

/* A PDF for a lot that has its tickets (some without their PDF): which
 * ticket each page is. pages: [{ serial, row, seat }], in order; tickets:
 * the lot's, in page order ({ id, serial, row, seat, filePath, fileGoneAt,
 * receivedAt, delivery }). One page to one ticket, by
 *   serial  the same ticket number (even one that has its PDF: replaced)
 *   seat    the same row and seat, a ticket with no PDF
 *   order   the next ticket with no PDF whose seat is not known (or any,
 *           when the page's seat was not read)
 *   new     none left: a ticket more for the lot
 * -> [{ ticketId: id | null, how: 'serial' | 'seat' | 'order' | 'new' }] */
export function matchPages(pages, tickets) {
  const list = tickets || [];
  const taken = new Set();
  const out = (pages || []).map(() => null);
  const ser = s => String(s || '').toUpperCase().replace(/\s+/g, '');
  const noFile = t => !t.filePath && !t.fileGoneAt;
  const give = (i, t, how) => { taken.add(t.id); out[i] = { ticketId: t.id, how }; };
  (pages || []).forEach((pg, i) => {
    const s = ser(pg.serial);
    const t = s && list.find(x => !taken.has(x.id) && ser(x.serial) === s);
    if (t) give(i, t, 'serial');
  });
  (pages || []).forEach((pg, i) => {
    if (out[i] || !seatKey(pg.seat)) return;
    const t = list.find(x => !taken.has(x.id) && noFile(x) && seatKey(x.seat) === seatKey(pg.seat) && seatKey(x.row) === seatKey(pg.row));
    if (t) give(i, t, 'seat');
  });
  (pages || []).forEach((pg, i) => {
    if (out[i]) return;
    const known = !!seatKey(pg.seat);
    const t = list.find(x => !taken.has(x.id) && noFile(x) && !ser(x.serial) && (!known || !seatKey(x.seat)));
    out[i] = t ? (give(i, t, 'order'), out[i]) : { ticketId: null, how: 'new' };
  });
  return out;
}

/* The sales a reservation may have become, as schema.sql reservation_sales
 * has it: on its listing, of as many tickets, sold no earlier than the day
 * before it was made (UTC), and none of their tickets picked yet.
 * r: a reservation; sales, tickets: yours. -> [sale] */
export function reservationSales(r, sales, tickets) {
  if (!r) return [];
  const since = r.createdAt ? new Date(r.createdAt - 86400000).toISOString().slice(0, 10) : '';
  const taken = new Set((tickets || []).filter(t => t.saleId).map(t => String(t.saleId)));
  return (sales || []).filter(s => String(s.listingId || '') === String(r.listingId) && Number(s.tickets) === Number(r.tickets)
    && (!s.soldOn || !since || s.soldOn >= since) && !taken.has(String(s.id)))
    .sort((a, b) => String(a.id).localeCompare(String(b.id)));
}
