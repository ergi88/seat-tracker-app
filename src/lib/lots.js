/* ------------------------------------------------------------------
 * Inventory: the tickets you bought, lot by lot, and where they went.
 *
 * A lot is a purchase (the purchases table): so many tickets, for one event,
 * at one price. Only lots are inventory. A listing or a sale with no lot
 * behind it is not stock you hold; it is a ticket you still have to buy
 * (you often sell first and buy after), so it goes on the "To buy" list.
 *
 * Two kinds of lot:
 *
 * A lot of tickets (made from its PDF) holds one row per ticket (the
 * tickets table), so every ticket is known: listings link to the ones they
 * hold (listing_tickets) and a sale marks the ones it took (tickets.sale_id).
 *   sold    a sale took it, or it was sold outside viagogo (assigned.other,
 *           with the ticket ids)
 *   listed  unsold, on an active listing: no more of them than the listing
 *           holds, so a listing that shrank lets the rest go free
 *   free    the rest: in your hands, on no listing
 * A sale of a listing that holds tickets, before it says which ones, takes
 * the listing's unsold ones in page order: a guess, until they are picked
 * (toPick).
 *   reserved  held for a buyer viagogo is still checking (a reservation,
 *           marked by hand on the listing): the tickets picked for it, else
 *           (a guess) the listing's unsold ones in page order, then its
 *           counted lots oldest first. Not listed any more (viagogo took them
 *           off), not sold yet; confirmed, they count as sold. A confirmed one
 *           whose sale is read already IS that sale (it holds the tickets):
 *           until it is joined to it, the reservation holds none itself.
 * A ticket sold (or maybe sold) while it is still on another active listing
 * is to be taken off there: the double-sale alarm. It is not worked out
 * here but given (takeOff): lib/model.js vitalOf, by the very rule a PC
 * sends it (core/ticketalerts.js), so phone and PC list the same tickets.
 *
 * A counted lot (no PDF yet, or frozen: one from before tickets) has only
 * a number of tickets, put on viagogo listings by hand: purchase.assigned
 * = { listings: { [listingId]: qty }, sales: { [saleId]: qty } }. A lot of
 * 10 can sit on one listing or be split over several. A listing sells in
 * pieces (3 now, 2 later); the tickets its sales took come off its lots,
 * oldest lot first. A sale with no listing (or none the app knows) is put on
 * a lot by hand, in `sales`.
 *
 * The rest of `assigned` is typed in the lot's sheet too:
 *   seats  the lot's seats, as a note ("row 5, 10-20")
 *   notes  { [saleId]: "16-20" }: which of the lot's seats a sale took
 *   other  [{ id, qty, price, currency, on, where, seats, tickets }]: tickets
 *          sold outside viagogo (cash, a friend, another site); they count as sold
 *
 * Per lot:  bought = qty, sold, listed (still on an active listing),
 *           free = in your hands and on no listing; a lot of tickets also
 *           has tickets: [{ ticket, lotId, state, listings, links, sale, guess, other, eachL, status }].
 * Once the event is over (core/stages.js: 3 hours after it starts, or the
 * end of its day when only the day is known), what is left is unsold: no
 * longer in hand, listed or free, and its cost is lost.
 *
 * Statuses (core/stages.js): each ticket of a lot of tickets gets one,
 * worked out from the above plus its PDF, viagogo's status for its sale and
 * the deposit that paid it, with badges (no PDF yet, take it off) and any
 * status set by hand. A counted lot knows only how many went where, so it
 * gets counts: its free tickets are awaiting tickets (no PDF yet), but a
 * frozen lot's are ready to list. lot.statuses / group.statuses = { [stage]: n }.
 *
 * Sold for someone else (2026-12-05, SK.whose): a lot can be a teammate's
 * or someone's outside the team (its mark), and so can each ticket ("mine"
 * on a ticket beats its lot's mark). Each entry gets who (null: the
 * seller's own), each lot who (its mark) and forOthers ([{ who, key, qty,
 * sold }]). Money that is someone else's reads To pass on once it is in the
 * bank, until a handover covers it (handed: SK.whose.coverOf). The totals
 * count the seller's own part only (lot.own: a lot's figures for its own
 * tickets, when some are someone else's; ownKey: whose count as own, '' =
 * the seller's, a teammate's id for the lots they hold for you, p.held).
 *
 * Back the other way, for the listing and sale sheets and their money:
 *   cover[listingId] = { lots: [{ lot, qty, sold, listed, tickets?, listedTickets? }], sold, listed, tickets }
 *                      (sold / listed: tickets of it no lot covers)
 *   saleLots[saleId] = [{ lot, qty, tickets? }]: which lots a sale's tickets came from
 *   buyOfLots(parts)  what those tickets cost: a ticket's own price, else its lot's
 * All money in lek.
 *
 * What a lot cost in lek is its Spent (purchase.spentAll): what the bank
 * charged, kept as it was, whatever the rate does since. Its tickets share
 * it evenly (one face value for the lot, its fees shared over its tickets).
 * A lot with no Spent yet is what the order came to (face value × tickets
 * + fees, SK.profit.paidOf) at the rate of the day it was bought (an estimate).
 * A sale outside viagogo brought its own lek (other.lek), else its price at
 * the rate of its day.
 * ------------------------------------------------------------------ */
import { SK } from './sk.js';
import { isReceived, reservationSales } from './tickets.js';

const ACTIVE = new Set(['active', 'pending']);
const norm = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const digits = v => String(v || '').replace(/\D/g, '');
const fin = n => Number.isFinite(n);

/* oldest lot first: they sell in the order they were bought */
const byAge = (a, b) => String(a.p.boughtOn).localeCompare(String(b.p.boughtOn)) || (a.p.createdAt || 0) - (b.p.createdAt || 0) || String(a.p.id).localeCompare(String(b.p.id));
/* a lot's tickets in the order of their PDF */
export const byPage = (a, b) => (a.page ?? 1e9) - (b.page ?? 1e9) || (a.createdAt || 0) - (b.createdAt || 0) || String(a.id).localeCompare(String(b.id));

/* Expected payout (the extension's docs/plans/lot-review.md LR4): locked
 * once a ticket of the lot is sold (on viagogo, StubHub or elsewhere), so
 * the review stays honest. A lot you hold for nobody: yours to type. */
export const expectLocked = lot => !!lot && (Number(lot.sold) || 0) > 0;

export const assignedOf = p => {
  const a = (p && p.assigned) || {};
  return {
    listings: Object.assign({}, a.listings), sales: Object.assign({}, a.sales),
    seats: String(a.seats || ''), notes: Object.assign({}, a.notes),
    other: (Array.isArray(a.other) ? a.other : []).map(x => Object.assign({}, x, { tickets: Array.isArray(x.tickets) ? x.tickets.slice() : [] })),
    ...(a.quick === true ? { quick: true } : {})
  };
};

/* A quick lot (routes/QuickLotSheet.svelte): only how many, the event,
 * sector, buy price and payout; its tickets stay a count, by choice, so it
 * is no lot "still counted" waiting to make its tickets. */
export const isQuick = p => !!(p && p.assigned && p.assigned.quick === true);

/* tickets of a lot put anywhere: on listings, on sales by hand, sold outside viagogo */
export const placedOf = p => {
  const a = assignedOf(p);
  return [...Object.values(a.listings), ...Object.values(a.sales), ...a.other.map(x => x.qty)].reduce((n, q) => n + (Number(q) || 0), 0);
};

/* Which event something belongs to: a tracked event, else viagogo's event
 * (vg:<id>), else its title and date. A viagogo event an event links (every
 * one of its links, phase 2) counts as that event; so does the one an event
 * with no link is sold on (the team's vote, lib/model.js). */
export function groupKeyer(events) {
  const byVg = {};
  for (const ev of events || []) if (ev.vgEventId && !(ev.vgEventIds || []).length) byVg[ev.vgEventId] = ev.key;
  for (const ev of events || []) for (const id of ev.vgEventIds || []) byVg[id] = ev.key;
  return x => {
    if (x.eventKey) return x.eventKey;
    const id = digits(x.vgEventId);
    if (id) return byVg[id] || 'vg:' + id;
    return 't:' + norm(`${x.title || x.eventTitle || ''} ${x.when || ''}`);
  };
}

/* -> { groups: [group], byKey: { [key]: group }, total, toBuy: [entry], uploaded: [entry],
 *      cover, saleLots, toPick, takeOff, lotById, ticketById }
 * group = { key, eventKey, vgEventId, name, num, time, past, archived, tracked,
 *           lots, listings, sales, toBuy, total }
 * tickets: your ticket rows; links: [{ listingId, ticketId }]
 * Shared tickets come in with them: a teammate's lot whose tickets they share
 * with you (purchase.partner: lot.mine false, out of the money totals), and
 * their listings, links, sales and reservations of the shared tickets
 * (listing.partner / sale.partner: where those tickets went, never on your
 * own lists or to buy). lib/shares.js splits a shared lot's money.
 * lekOf(amount, currency, at) -> lek or null when there's no rate
 * isDeposited(sale): its payout reached the bank (lib/model.js gives sales their deposit)
 * takeOff: the double-sale alarm's items (lib/model.js vitalOf), handed back as is
 * handed: which items handovers cover (SK.whose.coverOf); ownKey: whose tickets
 *   count in the totals ('' = the seller's own)
 * useNamed: the rows are what you see of a teammate's (the held_* views): a
 *   sale's `named` counts the tickets it named, the ones you cannot see too,
 *   so none of yours is guessed for those (as SK.whose.allocate) */
export function lotsOf({ events, purchases, listings, sales, tickets = [], links = [], reservations = [], lekOf, rateNow, isPaid = s => /^complete/i.test(String(s.status || '')),
  isDeposited = s => !!(s && s.money && s.money.depositId), now = Date.now(), takeOff = [], handed = {}, ownKey = '', useNamed = false }) {
  const keyOf = groupKeyer(events);
  const W = SK.whose;
  const evByKey = Object.fromEntries((events || []).map(e => [e.key, e]));
  const groups = new Map();
  const group = (key, x) => {
    if (!groups.has(key)) {
      const ev = evByKey[key] || null;
      groups.set(key, {
        key, eventKey: ev ? ev.key : null, vgEventId: ev ? ev.vgEventId || '' : key.startsWith('vg:') ? key.slice(3) : '',
        name: ev ? (ev.info && ev.info.name) || ev.title || '' : '', num: ev ? ev.num : null,
        time: ev ? ev.time ?? null : null, archived: !!(ev && ev.archived), tracked: !!ev,
        lots: [], listings: [], sales: [], toBuy: []
      });
    }
    const g = groups.get(key);
    if (x) {
      if (!g.name) g.name = x.title || x.eventTitle || '';
      if (g.time === null && x.time != null) g.time = x.time;
    }
    return g;
  };

  /* a teammate's listing or sale (partner: shared tickets) only says where
   * the shared tickets went: it is not on your lists, nor to buy */
  for (const l of listings || []) { const g = group(keyOf(l), l); if (!l.partner) g.listings.push(l); }
  for (const s of sales || []) { const g = group(keyOf(s), s); if (!s.partner) g.sales.push(s); }

  /* each lot's tickets, in the order of its PDF */
  const ticketsOf = {};
  for (const t of tickets || []) (ticketsOf[t.purchaseId] = ticketsOf[t.purchaseId] || []).push(t);
  for (const list of Object.values(ticketsOf)) list.sort(byPage);

  /* the lots, with what one ticket of each cost: its share of the lot's
   * Spent, else its price at the rate of the day it was bought */
  const lots = (purchases || []).map(p => {
    const key = keyOf(p);
    const g = group(key, { title: p.eventTitle });
    const ev = evByKey[key];
    const sec = ev && p.sectorId ? (ev.sectors || []).find(s => s.id === String(p.sectorId)) : null;
    const own = ticketsOf[p.id] || [];
    const qty = own.length || Number(p.qty) || 0;
    /* a lot a teammate holds for you (p.held): only your tickets of it are
     * seen, and its Spent is the whole lot's, so each costs its even share */
    const whole = p.held && own.length ? Math.max(Number(p.qty) || 0, own.length) : qty;
    const at = Date.parse(p.boughtOn) || 0;
    const kept = Number(p.spentAll) > 0;
    let each = null;
    let priceFrom = null;
    /* what one ticket cost in its currency, fees in (null: no face value;
     * a lot with none takes its tickets' prices' average, model.js lotFaceOf) */
    const pricedT = own.filter(t => Number(t.price) > 0);
    const face = Number(p.price) > 0 ? Number(p.price)
      : pricedT.length ? Math.round(pricedT.reduce((n, t) => n + Number(t.price), 0) / pricedT.length * 100) / 100 : null;
    const money = { price: face, fees: p.fees, qty: whole };
    const paidEach = qty ? SK.profit.eachOf(money) : null;
    if (kept && qty) { each = Number(p.spentAll) / whole; priceFrom = 'paid'; }
    else if (paidEach !== null) { each = lekOf(SK.profit.paidOf(money) / whole, p.currency, at); priceFrom = 'paid'; }
    else if (sec && sec.price) { each = lekOf(sec.price.amount, sec.price.currency, 0); priceFrom = 'list'; }
    const a = assignedOf(p);
    const lot = {
      id: p.id, p, key, qty, each, priceFrom, paidEach,
      /* yours, or a teammate's whose tickets they share with you (partner): only those are in it */
      mine: !p.partner,
      /* spentL: the Spent kept (null: none yet, so worked out, an estimate unless in lek) */
      spentL: kept ? Number(p.spentAll) : null, spentAuto: p.spentAuto !== false,
      estimate: !kept && priceFrom === 'paid' && (p.currency || 'ALL') !== 'ALL',
      kind: own.length ? 'tickets' : 'count', frozen: !!p.frozen,
      /* whose it is (its mark: null, the owner's), and held for you by a teammate (heldBy: their name) */
      who: W.whoOf(p), held: !!p.held, heldBy: p.heldBy || '',
      code: sec ? sec.code : p.section || '', seats: a.seats.trim(), notes: a.notes,
      on: [], hand: [], sales: [], other: [], res: [], sold: 0, listed: 0, reserved: 0, payoutL: 0, listedL: 0, unpaidL: 0,
      elsewhere: 0, noPrice: 0, unsold: 0,
      /* payL: what it brought (a sale's payout a ticket, or a sale outside
       * viagogo's), unpaid: viagogo has not paid it, listL: what its listing pays a ticket */
      tickets: own.map((t, i) => ({
        ticket: t, lotId: p.id, state: 'free', listings: [], links: [], sale: null, guess: false, other: null,
        who: W.whoOfTicket(t, p), payL: null, unpaid: false, listL: null,
        eachL: each
      }))
    };
    g.lots.push(lot);
    return lot;
  }).sort(byAge);
  const lotById = Object.fromEntries(lots.map(l => [l.id, l]));
  const lotRank = Object.fromEntries(lots.map((l, i) => [l.id, i]));
  const counted = lots.filter(l => l.kind === 'count');
  const ticketById = {};
  for (const lot of lots) for (const e of lot.tickets) ticketById[e.ticket.id] = e;

  const payEach = s => {
    const p = s.money && s.money.payoutL;
    return fin(p) && Number(s.tickets) > 0 ? p / Number(s.tickets) : null;
  };
  const credit = (lot, s, n) => {
    const each = payEach(s);
    if (each !== null) { lot.payoutL += n * each; if (!isPaid(s)) lot.unpaidL += n * each; }
  };
  /* one ticket of a lot of tickets sold on a sale: what it brought */
  const creditTicket = (e, s) => { e.payL = payEach(s); e.unpaid = !isPaid(s); credit(lotById[e.lotId], s, 1); };

  const saleById = Object.fromEntries((sales || []).map(s => [s.id, s]));

  /* tickets a sale took (tickets.sale_id): sold, at what that sale paid a ticket */
  const matched = {};                        // saleId -> [entry]
  for (const lot of lots) {
    for (const e of lot.tickets) {
      if (!e.ticket.saleId) continue;
      const s = saleById[e.ticket.saleId] || null;
      e.state = 'sold';
      e.sale = s;
      lot.sold += 1;
      if (s) { creditTicket(e, s); (matched[s.id] = matched[s.id] || []).push(e); }
    }
  }
  const matchedN = sid => (matched[sid] || []).length;
  /* the tickets a sale named, the ones not seen too (useNamed) */
  const namedN = s => Math.max(matchedN(s.id), useNamed && Number(s.named) > 0 ? Number(s.named) : 0);

  /* sales put on counted lots by hand: those tickets are theirs, whatever listing they came from */
  const handLeft = {};                       // saleId -> tickets no lot took
  const saleLots = {};                       // saleId -> [{ lot, qty, tickets? }]
  const byHand = new Set();
  for (const lot of counted) {
    for (const [sid, q] of Object.entries(assignedOf(lot.p).sales)) {
      const s = saleById[sid];
      if (!s || !(Number(q) > 0)) continue;
      byHand.add(sid);
      if (handLeft[sid] === undefined) handLeft[sid] = Math.max(0, (Number(s.tickets) || 0) - namedN(s));
      const take = Math.min(Number(q), handLeft[sid]);
      handLeft[sid] -= take;
      lot.sold += take;
      credit(lot, s, take);
      lot.hand.push({ sale: s, qty: Number(q), took: take });
      if (take) { lot.sales.push({ sale: s, qty: take, via: 'hand', note: String(lot.notes[sid] || '') }); (saleLots[sid] = saleLots[sid] || []).push({ lot, qty: take }); }
    }
  }

  /* tickets sold outside viagogo, typed on the lot; a lot of tickets says which.
   * What one brought: its own lek (all its tickets), else its price at the rate of its day */
  for (const lot of lots) {
    for (const x of assignedOf(lot.p).other) {
      let q = Math.round(Number(x.qty)) || 0;
      if (q <= 0) continue;
      const keptEach = Number(x.lek) > 0 ? Number(x.lek) / q : null;
      let took = [];
      if (lot.kind === 'tickets') {
        took = x.tickets.map(id => ticketById[id]).filter(e => e && e.lotId === lot.id && e.state === 'free');
        if (!x.tickets.length) took = lot.tickets.filter(e => e.state === 'free').slice(0, q);
        for (const e of took) { e.state = 'sold'; e.other = x; }
        q = took.length;
        if (!q) continue;
      }
      const each = keptEach !== null ? keptEach : Number(x.price) > 0 ? lekOf(Number(x.price), x.currency || 'ALL', Date.parse(x.on) || 0) : null;
      for (const e of took) e.payL = each !== null && fin(each) ? each : null;
      lot.sold += q;
      lot.elsewhere += q;
      if (each !== null && fin(each)) lot.payoutL += q * each; else lot.noPrice += q;
      lot.other.push(Object.assign({}, x, { qty: q, eachL: each }));
    }
  }

  /* buyers viagogo is checking (reservations, marked by hand): first the
   * tickets picked for them, wherever they are */
  const resById = Object.fromEntries((reservations || []).map(r => [r.id, r]));
  const resOf = {};                          // listingId -> [reservation], oldest first
  for (const r of reservations || []) (resOf[r.listingId] = resOf[r.listingId] || []).push(r);
  for (const list of Object.values(resOf)) list.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0) || String(a.id).localeCompare(String(b.id)));
  /* confirmed, with its sale read already: that sale holds its tickets */
  const resSales = Object.fromEntries((reservations || []).map(r => [r.id, r.confirmedAt ? reservationSales(r, sales, tickets) : []]));
  const holds = r => !resSales[r.id].length;
  const resPicked = {};                      // reservationId -> [entry]
  for (const lot of lots) {
    for (const e of lot.tickets) {
      const r = e.ticket.reservationId ? resById[e.ticket.reservationId] : null;
      if (!r || !holds(r) || e.state !== 'free') continue;
      e.state = 'reserved';
      e.reservation = r;
      lot.reserved += 1;
      (resPicked[r.id] = resPicked[r.id] || []).push(e);
    }
  }
  const allRes = [];

  /* the tickets each listing holds, oldest lot first, then page order */
  const listingById = Object.fromEntries((listings || []).map(l => [l.id, l]));
  const linksOf = {};
  const goneLinks = {};                      // lotId -> { listingId: n }: links to listings no longer read
  for (const k of links || []) {
    const e = ticketById[k.ticketId];
    if (!e) continue;
    const l = listingById[k.listingId];
    if (!l) { const x = (goneLinks[e.lotId] = goneLinks[e.lotId] || {}); x[k.listingId] = (x[k.listingId] || 0) + 1; continue; }
    (linksOf[l.id] = linksOf[l.id] || []).push(e);
    e.links.push(l);
  }
  for (const list of Object.values(linksOf)) list.sort((a, b) => lotRank[a.lotId] - lotRank[b.lotId] || byPage(a.ticket, b.ticket));

  /* each listing: its sales take the tickets they named, then (a guess)
   * its own unsold tickets, then its counted lots oldest first; then what
   * is still listed; what no lot covers is still to buy */
  const soldOf = {};
  for (const s of sales || []) {
    if (!s.listingId || byHand.has(s.id) || !listingById[s.listingId]) continue;
    (soldOf[s.listingId] = soldOf[s.listingId] || []).push(s);
  }
  const cover = {};                          // listingId -> { sold, listed } no lot covers
  const toPick = [];                         // sales that did not say which tickets
  const bySold = (a, b) => String(a.soldOn || '').localeCompare(String(b.soldOn || '')) || String(a.id).localeCompare(String(b.id));
  for (const l of listings || []) {
    const linked = linksOf[l.id] || [];
    /* the counted lots on this listing, oldest first, and how many of theirs it sold */
    const on = counted.map(lot => ({ lot, a: Number(assignedOf(lot.p).listings[l.id]) || 0, s: 0, r: 0 })).filter(x => x.a > 0);
    let restSold = 0;
    for (const s of (soldOf[l.id] || []).slice().sort(bySold)) {
      let left = Math.max(0, (Number(s.tickets) || 0) - namedN(s));
      if (left > 0) {
        const took = linked.filter(e => e.state === 'free').slice(0, left);
        for (const e of took) {
          e.state = 'sold'; e.sale = s; e.guess = true;
          lotById[e.lotId].sold += 1;
          creditTicket(e, s);
        }
        if (took.length) {
          left -= took.length;
          toPick.push({ sale: s, listing: l, need: took.length, matched: matchedN(s.id), guessed: took,
            candidates: linked.filter(e => !e.ticket.saleId && !e.other) });
        }
      }
      for (const x of on) {
        const take = Math.min(left, x.a - x.s);
        if (take <= 0) continue;
        x.s += take;
        left -= take;
        x.lot.sold += take;
        credit(x.lot, s, take);
        x.lot.sales.push({ sale: s, qty: take, via: 'listing', listing: l, note: String(x.lot.notes[s.id] || '') });
        (saleLots[s.id] = saleLots[s.id] || []).push({ lot: x.lot, qty: take });
      }
      restSold += left;
    }

    /* its reservations: the tickets picked for them, then (a guess) its own
     * unsold tickets in page order, then its counted lots oldest first; what
     * no lot covers is still to buy */
    let restReserved = 0;
    const resHere = [];
    for (const r of resOf[l.id] || []) {
      if (!holds(r)) {
        const item = { r, listing: l, picked: [], guessed: [], fromLots: [], noLot: 0, candidates: [], sales: resSales[r.id] };
        resHere.push(item);
        allRes.push(item);
        continue;
      }
      const picked = resPicked[r.id] || [];
      let left = Math.max(0, (Number(r.tickets) || 0) - picked.length);
      const took = left > 0 ? linked.filter(e => e.state === 'free').slice(0, left) : [];
      for (const e of took) { e.state = 'reserved'; e.reservation = r; e.guess = true; lotById[e.lotId].reserved += 1; }
      left -= took.length;
      const fromLots = [];
      for (const x of on) {
        const take = Math.min(left, x.a - x.s - x.r);
        if (take <= 0) continue;
        x.r += take;
        left -= take;
        x.lot.reserved += take;
        x.lot.res.push({ r, qty: take });
        fromLots.push({ lot: x.lot, qty: take });
      }
      restReserved += left;
      const item = { r, listing: l, picked, guessed: took, fromLots, noLot: left,
        /* what it can be picked from: the listing's unsold tickets, and its own */
        candidates: linked.filter(e => !e.ticket.saleId && !e.other && (e.state === 'free' || e.reservation === r)),
        sales: [] };
      resHere.push(item);
      allRes.push(item);
    }

    /* listed: the unsold tickets on it, then counted lots, up to what it lists */
    const active = ACTIVE.has(l.statusKind);
    const known = l.tickets !== null && l.tickets !== undefined;
    let cap = active ? (known ? Number(l.tickets) || 0 : Infinity) : 0;
    const listEach = l.money && fin(l.money.payoutL) ? l.money.payoutL : null;
    const byLot = {};
    for (const e of linked) {
      const x = (byLot[e.lotId] = byLot[e.lotId] || { lot: lotById[e.lotId], qty: 0, sold: 0, listed: 0, reserved: 0, tickets: [], listedTickets: [] });
      x.qty++;
      x.tickets.push(e);
      if (e.state === 'sold' && e.sale && e.sale.listingId === l.id) x.sold++;
      if (e.state === 'reserved' && e.reservation && e.reservation.listingId === l.id) x.reserved++;
    }
    for (const e of linked) {
      if (cap <= 0) break;
      if (e.state !== 'free' && e.state !== 'listed') continue;
      cap--;
      byLot[e.lotId].listed++;
      byLot[e.lotId].listedTickets.push(e);
      e.listings.push(l);
      if (e.state === 'free') {
        e.state = 'listed';
        e.listL = listEach;
        const lot = lotById[e.lotId];
        lot.listed++;
        if (listEach !== null) lot.listedL += listEach;
      }
    }
    let restListed = active && known ? cap : 0;
    const lotsHere = [];
    for (const x of on) {
      const k = Math.min(restListed, x.a - x.s - x.r);
      restListed -= k;
      x.lot.listed += k;
      if (listEach !== null) x.lot.listedL += k * listEach;
      x.lot.on.push({ listing: l, qty: x.a, sold: x.s, listed: k, reserved: x.r });
      lotsHere.push({ lot: x.lot, qty: x.a, sold: x.s, listed: k, reserved: x.r });
    }
    for (const x of Object.values(byLot).sort((a, b) => lotRank[a.lot.id] - lotRank[b.lot.id])) {
      x.lot.on.push({ listing: l, qty: x.qty, sold: x.sold, listed: x.listed, reserved: x.reserved });
      lotsHere.push(x);
    }
    cover[l.id] = { lots: lotsHere, sold: restSold, listed: restListed, reserved: restReserved, tickets: linked, reservations: resHere };
  }
  /* an assignment or a link to a listing the app no longer has: those tickets are back in hand */
  for (const lot of counted) {
    for (const [lid, q] of Object.entries(assignedOf(lot.p).listings)) {
      if (!listingById[lid] && Number(q) > 0) lot.on.push({ listing: null, listingId: lid, qty: Number(q), sold: 0, listed: 0 });
    }
  }
  for (const [lotId, by] of Object.entries(goneLinks)) {
    for (const [lid, q] of Object.entries(by)) lotById[lotId].on.push({ listing: null, listingId: lid, qty: q, sold: 0, listed: 0 });
  }

  /* which lots each sale's tickets came from: the tickets it named, and the guessed ones */
  for (const lot of lots) {
    const bySale = {};
    for (const e of lot.tickets) if (e.state === 'sold' && e.sale) (bySale[e.sale.id] = bySale[e.sale.id] || []).push(e);
    for (const list of Object.values(bySale)) {
      const s = list[0].sale;
      const guess = list.some(e => e.guess);
      const seats = list.map(e => e.ticket.seat).filter(Boolean).join(', ');
      lot.sales.push({ sale: s, qty: list.length, via: guess ? 'guess' : 'ticket', listing: s.listingId ? listingById[s.listingId] || null : null, note: seats, tickets: list });
      (saleLots[s.id] = saleLots[s.id] || []).push({ lot, qty: list.length, tickets: list });
    }
  }

  for (const g of groups.values()) g.past = g.time !== null && SK.stages.isOver(g.time, now);
  for (const lot of lots) {
    lot.sales.sort((a, b) => bySold(a.sale, b.sale));
    lot.inHand = Math.max(0, lot.qty - lot.sold);
    lot.free = Math.max(0, lot.qty - lot.sold - lot.listed - lot.reserved);
    /* the event is over: what did not sell is lost (a reservation still open stays one) */
    if (groups.get(lot.key).past) {
      lot.unsold = Math.max(0, lot.inHand - lot.reserved); lot.inHand = 0; lot.free = 0; lot.listed = 0; lot.listedL = 0;
      for (const e of lot.tickets) if (e.state === 'free' || e.state === 'listed') { e.state = 'unsold'; e.listings = []; }
    }
    if (lot.kind === 'tickets') {
      /* each ticket at its own price (else the lot's) */
      const priced = lot.tickets.filter(e => e.eachL !== null && fin(e.eachL));
      lot.costL = priced.length ? priced.reduce((n, e) => n + e.eachL, 0) : null;
      lot.each = priced.length ? lot.costL / priced.length : null;
      if (priced.length && !lot.priceFrom) lot.priceFrom = 'paid';
      lot.unpricedN = lot.qty - priced.length;
      lot.leftCostL = priced.filter(e => e.state === 'free' || e.state === 'listed' || e.state === 'reserved').reduce((n, e) => n + e.eachL, 0);
      lot.placed = lot.qty - lot.free;
    } else {
      lot.costL = lot.each !== null ? lot.each * lot.qty : null;
      lot.unpricedN = lot.each === null ? lot.qty : 0;
      lot.leftCostL = lot.each !== null ? lot.each * lot.inHand : 0;
      lot.placed = placedOf(lot.p);
    }
  }

  /* what you sold or listed with no lot behind it, until the event is over */
  const toBuy = [];
  const uploaded = [];
  for (const g of groups.values()) {
    if (g.past) continue;
    for (const l of g.listings) {
      const c = cover[l.id];
      if (!c || !(c.sold + c.listed + c.reserved)) continue;
      const e = { kind: 'listing', key: 'l:' + l.id, group: g, listing: l, sold: c.sold, listed: c.listed, reserved: c.reserved, qty: c.sold + c.listed + c.reserved };
      g.toBuy.push(e);
      toBuy.push(e);
      if (l.uploaded === true && ACTIVE.has(l.statusKind)) uploaded.push(e);
    }
    for (const s of g.sales) {
      const known = s.listingId && listingById[s.listingId];
      const left = byHand.has(s.id) ? handLeft[s.id] || 0 : known ? 0 : Math.max(0, (Number(s.tickets) || 0) - namedN(s));
      if (!left) continue;
      const e = { kind: 'sale', key: 's:' + s.id, group: g, sale: s, sold: left, listed: 0, qty: left };
      g.toBuy.push(e);
      toBuy.push(e);
    }
  }

  /* each ticket's status, and how many of each lot's are at each stage;
   * take_off: the double-sale alarm has it (takeOff, given) */
  const S = SK.stages;
  const offIds = new Set((takeOff || []).map(x => String(x.ticket.id)));
  /* someone else's money: To pass on once in the bank, until a handover covers it (ref: the item) */
  const heldFor = (who, ref) => (who ? { forOther: true, handed: !!ref && W.isHanded(handed, ref, W.keyOf(who)) } : null);
  const refOf = (lot, e) => (e.sale ? 's:' + e.sale.id : e.other ? `o:${lot.id}:${e.other.id}` : '');
  for (const lot of lots) {
    const g = groups.get(lot.key);
    if (lot.kind === 'tickets') {
      for (const e of lot.tickets) {
        const t = e.ticket;
        e.status = S.ticketStatus({
          received: isReceived(t), delivery: t.delivery, listed: e.state === 'listed', unsold: e.state === 'unsold',
          reserved: e.state === 'reserved' ? (e.reservation && e.reservation.confirmedAt ? 'confirmed' : 'open') : null,
          sold: e.state === 'sold' && !e.other, sale: e.state === 'sold' ? e.sale : null, deposited: !!(e.sale && isDeposited(e.sale)),
          elsewhere: e.other, eventAt: t.eventAt || g.time, takeOff: offIds.has(t.id), pin: t.statusPin, pinnedOver: t.pinnedOver, now,
          held: heldFor(e.who, refOf(lot, e))
        });
      }
      lot.statuses = S.addCounts(lot.tickets.map(e => ({ [e.status.key]: 1 })));
      lot.badges = S.addCounts(lot.tickets.flatMap(e => e.status.badges.map(b => ({ [b]: 1 }))));
      continue;
    }
    /* a counted lot: no PDF yet (a frozen one is from before PDFs were kept) */
    const st = {};
    const add = (k, n) => { if (n > 0) st[k] = (st[k] || 0) + n; };
    let noPdf = lot.frozen ? 0 : lot.listed;
    for (const x of lot.sales) {
      const k = S.saleStage(x.sale, { eventAt: g.time, deposited: isDeposited(x.sale), now, held: heldFor(lot.who, 's:' + x.sale.id) });
      add(k, x.qty);
      if (!lot.frozen && k === 'sold') noPdf += x.qty;
    }
    for (const x of lot.other) {
      const h = heldFor(lot.who, `o:${lot.id}:${x.id}`);
      add(Number(x.lek) > 0 ? (h && !h.handed ? 'to_pass_on' : 'done') : 'sold_elsewhere', x.qty);
    }
    for (const x of lot.res) {
      const k = x.r.confirmedAt ? S.saleStage({}, { eventAt: g.time, now }) : 'reserved';
      add(k, x.qty);
      if (!lot.frozen && (k === 'reserved' || k === 'sold')) noPdf += x.qty;
    }
    add('listed', lot.listed);
    add(lot.frozen ? 'ready' : 'awaiting_tickets', lot.free);
    add('unsold', lot.unsold);
    lot.statuses = st;
    lot.badges = noPdf > 0 ? { no_pdf: noPdf } : {};
  }
  for (const g of groups.values()) {
    g.statuses = S.addCounts(g.lots.map(l => l.statuses));
    g.badges = S.addCounts(g.lots.map(l => l.badges));
  }

  /* whose each lot's tickets are: the people it holds tickets for, and the
   * figures of its own ones when some are someone else's (lot.own) */
  for (const lot of lots) {
    const by = new Map();
    const add = (w, qty, sold) => {
      const k = W.keyOf(w);
      if (!by.has(k)) by.set(k, { who: w, key: k, qty: 0, sold: 0 });
      const r = by.get(k);
      r.qty += qty;
      r.sold += sold;
    };
    if (lot.kind === 'tickets') {
      for (const e of lot.tickets) { e.own = W.keyOf(e.who) === ownKey; add(e.who, 1, e.state === 'sold' ? 1 : 0); }
    } else add(lot.who, lot.qty, lot.sold);
    lot.forOthers = [...by.values()].filter(r => r.key);
    const mixed = [...by.keys()].some(k => k !== ownKey);
    lot.own = mixed ? ownFigures(lot, groups.get(lot.key).past, ownKey) : null;
  }

  /* the money is your own lots' (a lot shared with you is its buyer's spend: lib/shares.js splits it),
   * and of a lot holding tickets for someone else, your own tickets' (lot.own) */
  for (const g of groups.values()) g.total = totalOf(g.lots.filter(l => l.mine), g, listings, rateNow);
  const held = [...groups.values()].filter(g => g.lots.length);
  /* nearest first, the past after what is coming, no date last */
  const rank = g => (g.time === null ? 2 : g.past ? 1 : 0);
  held.sort((a, b) => rank(a) - rank(b) || (rank(a) === 1 ? b.time - a.time : (a.time || 0) - (b.time || 0)) || a.name.localeCompare(b.name));
  return {
    groups: held,
    byKey: Object.fromEntries([...groups.values()].map(g => [g.key, g])),
    total: sumOf(held.map(g => g.total)),
    statuses: S.addCounts(held.map(g => g.statuses)), badges: S.addCounts(held.map(g => g.badges)),
    toBuy, uploaded, keyOf, cover, saleLots, toPick, takeOff, lotById, ticketById,
    /* every reservation, with what it holds; and the confirmed ones that could be
     * more than one sale: which, you say */
    reservations: allRes, toJoin: allRes.filter(x => x.sales.length > 1)
  };
}

/* Lots that still count their tickets rather than keep them one by one
 * (bought without their PDF before tickets came that way): not frozen,
 * their event not over. Make tickets turns them into tickets. */
export const stillCounted = inv => ((inv && inv.groups) || []).filter(g => !g.past)
  .flatMap(g => g.lots.filter(l => l.kind === 'count' && !l.frozen && !isQuick(l.p)));

/* Every ticket you bought, for the Tickets list, events nearest first:
 * one row per ticket of a lot of tickets (entry: its lotsOf entry), and one
 * row per stage of a counted lot, with how many (n).
 * -> [{ key, group, lot, entry, status, badges, n }] */
export function ticketRows(inv) {
  const out = [];
  for (const g of (inv && inv.groups) || []) {
    for (const lot of g.lots) {
      if (lot.kind === 'tickets') {
        for (const e of lot.tickets) out.push({ key: e.ticket.id, group: g, lot, entry: e, status: e.status.key, badges: e.status.badges, n: 1 });
        continue;
      }
      for (const k of SK.stages.KEYS) {
        if (!lot.statuses[k]) continue;
        const noPdf = !lot.frozen && (k === 'listed' || k === 'sold' || k === 'reserved');
        out.push({ key: lot.id + ':' + k, group: g, lot, entry: null, status: k, badges: noPdf ? ['no_pdf'] : [], n: lot.statuses[k] });
      }
    }
  }
  return out;
}

/* What tickets taken from lots cost a ticket: parts = [{ lot, qty, tickets? }].
 * Each at what a ticket of its lot cost, fees in (lot.paidEach: its face
 * value and its share of the fees). In the one currency they share, else
 * in lek. Tickets of a lot with no price are left out (counted in `unpriced`). lek: what one cost in lek, as their lots
 * cost it (their Spent, else the rate of the day they were bought), so a
 * sale costs exactly what its lots did; null when a part has no lek.
 * -> { amount, currency, qty, unpriced, lek } or null when no part has a price */
export function buyOfLots(parts) {
  const units = [];                          // { amount, currency, eachL, n }
  let unpriced = 0;
  for (const x of parts || []) {
    if (!(x.qty > 0) || !x.lot) continue;
    const lotPaid = x.lot.priceFrom === 'paid' && Number(x.lot.paidEach) > 0;
    const lotUnit = n => ({ amount: Number(x.lot.paidEach), currency: x.lot.p.currency || 'ALL', eachL: x.lot.each, n });
    if (Array.isArray(x.tickets)) {
      for (const e of x.tickets.slice(0, x.qty)) {
        if (lotPaid) units.push(Object.assign(lotUnit(1), { eachL: e.eachL }));
        else unpriced++;
      }
      continue;
    }
    if (lotPaid) units.push(lotUnit(x.qty));
    /* a lot of tickets handed in whole: their average, in lek */
    else if (x.lot.kind === 'tickets' && x.lot.each !== null) units.push({ amount: Math.round(x.lot.each), currency: 'ALL', eachL: x.lot.each, n: x.qty });
    else unpriced += x.qty;
  }
  const qty = units.reduce((n, u) => n + u.n, 0);
  if (!qty) return null;
  const lek = units.every(u => u.eachL !== null && fin(u.eachL)) ? units.reduce((n, u) => n + u.n * u.eachL, 0) / qty : null;
  const curs = new Set(units.map(u => u.currency));
  if (curs.size === 1) {
    const amount = units.reduce((n, u) => n + u.n * u.amount, 0) / qty;
    return { amount: Math.round(amount * 100) / 100, currency: [...curs][0], qty, unpriced, lek };
  }
  return { amount: Math.round(units.reduce((n, u) => n + u.n * u.eachL, 0) / qty), currency: 'ALL', qty, unpriced, lek };
}

/* A lot's figures for its own tickets only (ownKey's: '' = the seller's),
 * for a lot holding tickets for someone else: the same names as the lot's.
 * A counted lot is one person's whole: none of it, when that is someone else. */
function ownFigures(lot, past, ownKey) {
  const zero = { kind: lot.kind, qty: 0, sold: 0, listed: 0, reserved: 0, free: 0, inHand: 0, unsold: 0, elsewhere: 0, noPrice: 0,
    costL: null, unpricedN: 0, payoutL: 0, unpaidL: 0, listedL: 0, leftCostL: 0 };
  if (lot.kind !== 'tickets') return SK.whose.keyOf(lot.who) === ownKey ? null : zero;
  const mine = lot.tickets.filter(e => e.own);
  const n = st => mine.filter(e => e.state === st).length;
  const sum = (list, f) => list.reduce((k, e) => k + (fin(e[f]) ? e[f] : 0), 0);
  const priced = mine.filter(e => e.eachL !== null && fin(e.eachL));
  const sold = mine.filter(e => e.state === 'sold');
  return Object.assign(zero, {
    qty: mine.length, sold: sold.length, listed: n('listed'), reserved: n('reserved'), free: n('free'), unsold: n('unsold'),
    inHand: past ? 0 : mine.length - sold.length,
    elsewhere: mine.filter(e => e.other).length, noPrice: mine.filter(e => e.other && !fin(e.payL)).length,
    costL: priced.length ? sum(priced, 'eachL') : null, unpricedN: mine.length - priced.length,
    payoutL: sum(sold, 'payL'), unpaidL: sum(sold.filter(e => e.unpaid), 'payL'),
    listedL: sum(mine.filter(e => e.state === 'listed'), 'listL'),
    leftCostL: sum(priced.filter(e => e.state === 'free' || e.state === 'listed' || e.state === 'reserved'), 'eachL')
  });
}

/* one event's lots added up, and what the tickets left must bring
 * (a lot holding tickets for someone else: its own ones, lot.own) */
function totalOf(lots, g, listings, rateNow) {
  const fig = lots.map(x => x.own || x);
  const sum = f => fig.reduce((n, x) => n + (x[f] || 0), 0);
  const t = {
    lots: fig.filter(x => x.qty > 0).length, bought: sum('qty'), sold: sum('sold'), listed: sum('listed'), reserved: sum('reserved'), free: sum('free'), inHand: sum('inHand'),
    unsold: sum('unsold'), elsewhere: sum('elsewhere'), noPrice: sum('noPrice'),
    spentL: fig.reduce((n, x) => n + (x.costL || 0), 0),
    unpriced: sum('unpricedN'),
    payoutL: sum('payoutL'), unpaidL: sum('unpaidL'), listedL: sum('listedL'),
    leftCostL: sum('leftCostL'),
    /* tickets known one by one (from their PDF) */
    ticketed: fig.filter(x => x.kind === 'tickets').reduce((n, x) => n + x.qty, 0),
    toBuy: g ? g.toBuy.reduce((n, e) => n + e.qty, 0) : 0
  };
  finish(t);
  /* the viagogo price each ticket left must be listed at to break even:
   * the payout it needs, over the share viagogo pays out (from a listing of yours) */
  t.ask = null;
  const ref = g && g.listings.find(l => ACTIVE.has(l.statusKind) && l.money && l.money.ratio && l.money.sellRate);
  if (ref && t.toGoEachL) t.ask = { amount: t.toGoEachL / ref.money.sellRate / ref.money.ratio, currency: ref.currency || ref.money.currency };
  else if (t.toGoEachL && rateNow) {
    const r = rateNow('USD');
    if (r) t.ask = { amount: t.toGoEachL / r, currency: 'USD', payoutOnly: true };
  }
  return t;
}

function finish(t) {
  t.netL = t.payoutL - t.spentL;                 // < 0: still that much to win back
  t.toGoL = Math.max(0, -t.netL);
  t.toGoEachL = t.toGoL && t.inHand ? t.toGoL / t.inHand : 0;
  /* still to win back with tickets in hand, or lost for good (nothing left to sell) */
  t.riskL = t.inHand ? t.toGoL : 0;
  t.lostL = t.inHand ? 0 : t.toGoL;
  /* if every listed ticket sells at its price today */
  t.ifListedL = t.listed ? t.netL + t.listedL : null;
  return t;
}

/* several events' totals added up */
export function sumOf(totals) {
  const keys = ['lots', 'bought', 'sold', 'listed', 'reserved', 'free', 'inHand', 'unsold', 'elsewhere', 'noPrice', 'spentL', 'unpriced', 'payoutL', 'unpaidL', 'listedL', 'leftCostL', 'ticketed', 'toBuy'];
  const t = Object.fromEntries(keys.map(k => [k, totals.reduce((n, x) => n + (x[k] || 0), 0)]));
  finish(t);
  /* an event's loss stays its own: a finished event's is not spread over another's tickets */
  t.riskL = totals.reduce((n, x) => n + (x.riskL || 0), 0);
  t.lostL = totals.reduce((n, x) => n + (x.lostL || 0), 0);
  t.toGoEachL = t.riskL && t.inHand ? t.riskL / t.inHand : 0;
  return t;
}
