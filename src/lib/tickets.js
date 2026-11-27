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
 * ------------------------------------------------------------------ */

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
