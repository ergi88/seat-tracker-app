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
 *   matchPages(...)       a PDF arriving for a lot that has its tickets:
 *                         which ticket each page is
 *   isReceived(t)         the ticket itself has come
 * ------------------------------------------------------------------ */

import { SK } from './sk.js';

const DAY = 24 * 60 * 60 * 1000;
export const KEEP_PDF_DAYS = 7;

/* "07" and "7", "a1" and "A 1" are the same seat */
export const seatKey = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^0+(?=\d)/, '');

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
export function parseSeats(text) {
  const raw = String(text ?? '').replace(/^\s*seats?\s*:?\s*/i, '').trim();
  if (!raw) return [];
  const out = [];
  for (const part of raw.split(/\s*[,;/&+]\s*|\s+and\s+/i).filter(Boolean)) {
    const r = /^([A-Za-z]*)\s*0*(\d+)\s*(?:-|–|to)\s*([A-Za-z]*)\s*0*(\d+)$/i.exec(part.trim());
    if (r) {
      const [, p1, a, p2, b] = r;
      if (p2 && p1.toUpperCase() !== p2.toUpperCase()) return [];
      const from = Number(a), to = Number(b);
      if (to < from || to - from > 50) return [];
      for (let i = from; i <= to; i++) out.push(seatKey(p1 + i));
      continue;
    }
    const one = seatKey(part);
    if (!one) return [];
    out.push(one);
  }
  return [...new Set(out)];
}

/* picks: lib/lots.js inventory.toPick. A sale no ticket names yet (matched
 * 0) whose Seats name exactly its number of the listing's unsold tickets,
 * one each, in its row when it gives one -> [{ saleId, ticketIds }] */
export function autoSellPlan(picks) {
  const plan = [];
  for (const k of picks || []) {
    const s = k.sale;
    if (!s || k.matched > 0) continue;
    const want = parseSeats(s.seats);
    const n = Number(s.tickets) || 0;
    if (!n || want.length !== n) continue;
    const row = seatKey(s.row);
    const fits = (k.candidates || []).filter(e => want.includes(seatKey(e.ticket.seat)) && (!row || seatKey(e.ticket.row) === row));
    const keys = fits.map(e => seatKey(e.ticket.seat));
    if (fits.length !== n || new Set(keys).size !== n) continue;
    plan.push({ saleId: s.id, ticketIds: fits.map(e => e.ticket.id) });
  }
  return plan;
}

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

/* n tickets of a lot with no PDF yet: [{ row, seat }]. The lot's Seats note
 * ("row 5, 10-13", "R5 S10, R5 S11", "10-13") fills them when it names
 * exactly n seats; else they stay blank, to be filled one by one or by the PDF. */
export function blankTickets(n, note) {
  const out = Array.from({ length: Math.max(0, n) }, () => ({ row: '', seat: '' }));
  const text = String(note || '').trim();
  if (!text || !out.length) return out;
  /* the drawer's notes: "R5 S10, R5 S11" */
  const pairs = text.split(/\s*,\s*/).map(p => /^R\s*(\S+)\s+S\s*(\S+)$/i.exec(p));
  if (pairs.length === n && pairs.every(Boolean)) return pairs.map(m => ({ row: m[1], seat: m[2] }));
  /* "row 5, 10-13" or "10-13" */
  const r = /^\s*(?:row|rreshti|r)\s*([A-Z0-9]+)\s*[,;:]?\s*/i.exec(text);
  const seats = parseSeats(r ? text.slice(r[0].length) : text);
  if (seats.length !== n) return out;
  return seats.map(seat => ({ row: r ? r[1] : '', seat }));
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
