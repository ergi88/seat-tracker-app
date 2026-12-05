/* ------------------------------------------------------------------
 * Transfer: a lot of yours, or some of its tickets, handed to a teammate
 * for good (selling for others, phase 2: the extension's
 * docs/plans/selling-for-others.md, section 5). They accept it with one of
 * their own buying accounts; from then on it is their lot, with its PDFs
 * and its cost, in their totals, and it leaves yours.
 *
 * The database decides (schema.sql: transfer_check, accept_transfer, which
 * check again when the teammate accepts). This is the same rule on the
 * mirror, so the sheet offers only what it would take:
 *
 *   free      a ticket not sold, reserved, shared, on a listing still up,
 *             nor sold outside viagogo; a lot with no tickets: its count
 *             less what active listings, sales and sales elsewhere took
 *   never     a frozen lot, a shared lot, a teammate's lot
 *   cost      part of a lot takes its share of what the bank charged:
 *             Spent x n / the lot's size (the bigger of its count and its
 *             tickets), rounded to the cent; the rest stays on yours
 *
 * Pure: no DOM, no network.
 * ------------------------------------------------------------------ */

import { SK } from './sk.js';

/* a status set by hand that says the ticket is sold (core/stages.js) */
export const SOLD_PINS = ['sold', 'awaiting_payout', 'paid_out', 'to_pass_on', 'done', 'sold_elsewhere'];

/* a listing still up: active or pending (draft, paused, on hold), as the database reads it */
export const isUp = l => !!l && ['active', 'pending'].includes(SK.viagogo.listingStatus(l.status));

const sum = o => Object.values(o || {}).reduce((s, q) => s + (Number(q) > 0 ? Number(q) : 0), 0);
const byPage = (a, b) => (Number(a.page) || 0) - (Number(b.page) || 0) || String(a.id).localeCompare(String(b.id));

/* why a ticket cannot go ('' = it can) */
function busyOf(t, listed, elsewhere) {
  if (t.saleId || SOLD_PINS.includes(t.statusPin)) return 'sold';
  if (t.reservationId) return 'reserved';
  if (t.shareId) return 'shared';
  if (elsewhere.has(t.id)) return 'sold elsewhere';
  if (listed.has(t.id)) return 'listed';
  return '';
}

/* What of a lot can be handed over.
 * -> { ok, why, lot, counted, size, free, rows: [{ ticket, busy }] }
 *    ok: something can go; why: what stops it (ok false); counted: a lot
 *    with no tickets (handed over by number); size: its tickets (or its
 *    count); free: how many can go */
export function transferable(m, lotId, userId) {
  m = m || {};
  const lot = (m.purchases || {})[lotId];
  const no = (why, more = {}) => ({ ok: false, why, lot: lot || null, counted: false, size: 0, free: 0, rows: [], ...more });
  if (!lot) return no('That lot is gone.');
  if (lot.userId !== userId) return no('Only its owner hands a lot over.');
  if (lot.frozen) return no('A frozen lot stays counted: it cannot be handed over.');
  if (Object.values(m.shares || {}).some(sh => sh.purchaseId === lot.id)) return no('A shared lot cannot be handed over: the share splits it its own way.');
  const a = lot.assigned || {};
  const tickets = Object.values(m.tickets || {}).filter(t => t.purchaseId === lot.id).sort(byPage);
  if (!tickets.length) {
    const listings = m.listings || {};
    const used = Object.entries(a.listings || {}).reduce((s, [id, q]) => s + (isUp(listings[id]) ? Math.max(0, Number(q) || 0) : 0), 0)
      + sum(a.sales) + (a.other || []).reduce((s, o) => s + Math.max(0, Number(o.qty) || 0), 0);
    const size = Math.max(0, Number(lot.qty) || 0);
    const free = Math.max(0, size - Math.ceil(used));
    return { ok: free > 0, why: free > 0 ? '' : 'All of its tickets are listed or sold.', lot, counted: true, size, free, rows: [] };
  }
  const listings = m.listings || {};
  const listed = new Set((m.ticketLinks || []).filter(k => isUp(listings[k.listingId])).map(k => k.ticketId));
  const elsewhere = new Set((a.other || []).flatMap(o => o.tickets || []).map(String));
  const rows = tickets.map(t => ({ ticket: t, busy: busyOf(t, listed, elsewhere) }));
  const free = rows.filter(r => !r.busy).length;
  return { ok: free > 0, why: free > 0 ? '' : 'None of its tickets is free: they are sold, reserved, shared or listed.', lot, counted: false, size: tickets.length, free, rows };
}

/* is this pick the whole lot? (then the lot itself moves; else a new lot is
 * made for the part, and this one keeps the rest) - as accept_transfer */
export function wholeLot(lot, ticketCount, n) {
  const qty = Math.max(0, Number(lot && lot.qty) || 0);
  return ticketCount > 0 ? n >= ticketCount && qty <= ticketCount : n >= qty;
}

/* what n tickets of the lot take of its Spent (lek; null: not known yet) */
export function costShare(lot, ticketCount, n) {
  const spent = lot && lot.spentAll;
  if (spent === null || spent === undefined || !Number.isFinite(Number(spent))) return null;
  if (wholeLot(lot, ticketCount, n)) return Math.round(Number(spent) * 100) / 100;
  const size = Math.max(Number(lot.qty) || 0, ticketCount, 1);
  return Math.round(Number(spent) * n / size * 100) / 100;
}

/* your tickets whose PDF is still in someone else's folder (handed to you):
 * your app moves each into your own */
export const strayFiles = (tickets, userId) =>
  (tickets || []).filter(t => t && t.userId === userId && t.filePath && !String(t.filePath).startsWith(`${userId}/`));

/* the offers: made to you (in) and yours waiting (out), newest first, each
 * with the other one's name and the event's */
export function offersOf(m, userId) {
  m = m || {};
  const nameOf = id => ((m.profiles || {})[id] || {}).displayName || 'a teammate';
  const eventOf = o => {
    const ev = o.eventKey ? (m.events || {})[o.eventKey] : null;
    return (ev && (SK.util.eventInfo(ev).name || ev.title)) || o.eventTitle || 'an event';
  };
  const all = Object.values(m.transfers || {}).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    .map(o => ({ ...o, fromName: nameOf(o.userId), toName: nameOf(o.toUser), eventName: eventOf(o) }));
  return { in: all.filter(o => o.toUser === userId), out: all.filter(o => o.userId === userId) };
}

/* the offer waiting on one of your lots (one at most) */
export const offerOn = (m, lotId) => Object.values((m && m.transfers) || {}).find(o => o.purchaseId === lotId) || null;

/* the orphan sweep's files (in your folder) less the ones a ticket still
 * points at: a ticket you handed over, whose new owner's app has not moved
 * its PDF yet (used: the database's file_in_use, full names) */
export function inUseKept(files, used, userId) {
  const keep = new Set((used || []).map(String));
  return (files || []).filter(f => f && !keep.has(`${userId}/${f.name}`));
}
