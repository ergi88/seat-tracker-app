/* ------------------------------------------------------------------
 * Database rows -> the shapes the app works with.
 *
 * The same mapping as the extension's bg/remote.js, so a request or a
 * listing looks the same on the phone as in the popup. When the job queue
 * lands (phase 3) this moves to the extension's core/shapes.js and both
 * sides import it from there.
 * ------------------------------------------------------------------ */
import { SK } from './sk.js';

export const time = v => (v ? Date.parse(v) : 0);
const numOr = v => (v === null || v === undefined || v === '' ? null : Number(v));
const first = rows => (Array.isArray(rows) ? rows[0] : rows) || null;
/* Sold for someone else (2026-12-05, SK.whose): a lot, a ticket, a listing
 * or a sale may be a teammate's (forUser) or someone's outside the team
 * (forName). On a ticket, forUser = its owner means "mine" over its lot's mark. */
const forOf = r => ({ forUser: r.for_user || null, forName: r.for_name || '' });

/* site null: an event made with New event (no ticket site, key 'ev:…'); its
 * type, venue, local day and time, status and links come with every event
 * (SK.events.eventFromRow, the extension's very mapping) */
export const toEvent = r => Object.assign({
  key: r.key, num: r.num, site: r.site || null, siteId: r.site_id || null, title: r.title || '', date: r.date || '',
  sectors: r.sectors || [], extra: r.extra || {}, cats: r.cats || {},
  autoMin: r.auto_min === undefined ? null : r.auto_min, createdBy: r.created_by, createdAt: time(r.created_at)
}, SK.events.eventFromRow(r));

/* the team's venue: time zone, other spellings, sections, the drawn map (mapId) */
export const toVenue = r => SK.events.venueFromRow(r);

/* A venue's sections as saved, each with its stand (the extension's
 * docs/plans/listing-scans.md D6, D22): stands (folded code -> stand) when
 * the form sends them, else its own, else the one it had at the venue
 * (was), so editing the lines never drops one. 40 letters at most. */
export function sectionsWithStands(sections, stands, was) {
  const N = SK.util.normKey;
  const had = new Map(((was && was.sections) || []).filter(s => s && s.stand).map(s => [N(s.code), s.stand]));
  const given = stands && typeof stands === 'object' ? stands : null;
  return (sections || []).map(s => {
    const k = N(s.code);
    const stand = String((given ? given[k] : s.stand || had.get(k)) || '').trim().slice(0, SK.layouts.LIMITS.stand);
    const out = { code: s.code, name: s.name || '' };
    return stand ? Object.assign(out, { stand }) : out;
  });
}

export const toRequest = r => ({
  id: r.id, userId: r.user_id, eventKey: r.event_key, num: r.num, sec: r.sec, qty: r.qty,
  cats: (r.cats || []).map(String), client: r.client || '', listing: r.listing || '',
  warn: r.warn, opts: r.opts, together: r.together !== false, done: !!r.done, bought: !!r.bought, createdAt: time(r.created_at),
  buyPrice: r.buy_price === null || r.buy_price === undefined ? null : Number(r.buy_price), buyCurrency: r.buy_currency || 'ALL'
});

export const toListing = r => ({
  id: r.listing_id, userId: r.user_id, eventKey: r.event_key || null, sectorId: r.sector_id || null, vgEventId: r.vg_event_id || '',
  title: r.title || '', when: r.event_when || '', section: r.section || '', row: r.row_label || '', status: r.status || '',
  currency: r.currency || '', price: numOr(r.price), payout: numOr(r.payout), tickets: numOr(r.tickets),
  performance: r.performance || '', history: r.history || [],
  seenAt: time(r.seen_at), seenBy: r.seen_by || '', venue: r.venue || '',
  track: r.track === 'off' ? 'off' : 'auto',
  lastSweepAt: time(r.last_sweep_at),
  buyPrice: numOr(r.buy_price), buyCurrency: r.buy_currency || 'ALL',
  /* viagogo's PreDelivered: the tickets are uploaded (null: not read yet) */
  uploaded: r.uploaded === true ? true : r.uploaded === false ? false : null,
  /* which market it is on: viagogo, or StubHub (its IDs start "sh:") */
  market: r.market === 'stubhub' ? 'stubhub' : 'viagogo',
  /* StubHub's event number, once a PC read the listing on StubHub's My
   * listings page (docs/plans/stubhub.md phase 4); '' when typed in the app */
  shEventId: r.sh_event_id || '',
  ...forOf(r)
});

export const toSale = r => ({
  id: r.sale_id, userId: r.user_id, eventKey: r.event_key || null, sectorId: r.sector_id || null,
  vgEventId: r.vg_event_id || '', listingId: r.listing_id || null, title: r.title || '', when: r.event_when || '',
  venue: r.venue || '', section: r.section || '', row: r.row_label || '', seats: r.seats || '', tickets: numOr(r.tickets),
  currency: r.currency || 'USD', amount: numOr(r.amount), status: r.status || '',
  soldOn: r.sold_on ? String(r.sold_on).slice(0, 10) : '',
  /* viagogo's SaleDate with its time ("2026-10-04T08:17:16"), as viagogo
   * wrote it; '' for StubHub orders and sales read before it was kept */
  soldAt: r.sold_at ? String(r.sold_at) : '',
  buyPrice: numOr(r.buy_price), buyCurrency: r.buy_currency || 'ALL', seenAt: time(r.seen_at),
  /* the PC that read it, or 'app' when typed with Sold on StubHub… */
  seenBy: r.seen_by || '',
  /* which market it sold on: viagogo, or StubHub (ID "sh:<order>"): read on
   * StubHub's My sales page by a PC, or typed with Sold on StubHub… */
  market: r.market === 'stubhub' ? 'stubhub' : 'viagogo',
  shEventId: r.sh_event_id || '',
  /* a teammate's sale of shared tickets (shared_sales): the lek the bank
   * credited for it once its payout came (null: not yet), and how many
   * tickets it names, theirs you do not see too */
  ...(r.banked_all !== undefined ? { bankedAll: numOr(r.banked_all), bankedOn: r.banked_on ? String(r.banked_on).slice(0, 10) : '', named: Number(r.named) || 0 } : {}),
  ...forOf(r)
});

/* Teammates who bought together: the buyer shares some of a lot's tickets
 * (tickets.shareId); members, in their order (the buyer first), each with
 * how many of them are theirs. Sold tickets go round them in that order. */
export const toShare = r => ({
  id: String(r.id), userId: r.user_id, purchaseId: String(r.purchase_id),
  members: (Array.isArray(r.members) ? r.members : []).filter(x => x && x.user).map(x => ({ user: String(x.user), qty: Math.max(0, Math.round(Number(x.qty)) || 0) })),
  createdAt: time(r.created_at)
});

export const toTeamPrice = r => ({
  id: r.listing_id, userId: r.user_id, eventKey: r.event_key || null, sectorId: r.sector_id || null, section: r.section || '',
  row: r.row_label || '', status: r.status || '', currency: r.currency || '', price: numOr(r.price), tickets: numOr(r.tickets),
  seenAt: time(r.seen_at),
  vgEventId: r.vg_event_id || '', title: r.title || '', when: r.event_when || '',
  /* viagogo's, or a StubHub listing a PC read (docs/plans/stubhub.md phase 4, F8) */
  market: r.market === 'stubhub' ? 'stubhub' : 'viagogo', shEventId: r.sh_event_id || ''
});

export const toState = r => ({
  status: r.status, options: r.options, free: r.free, pendingGone: !!r.pending_gone,
  alertLog: r.alert_log || {}, scanAt: time(r.scan_at), version: r.version
});

export const toScanMeta = r => ({ at: time(r.scanned_at), summary: r.summary || {}, by: r.scanned_by || '' });
export const toLease = r => ({ deviceId: r.device_id, userId: r.user_id, expiresAt: time(r.expires_at) });
/* a ticket-site login of yours, and one purchase made with it (buy tracker) */
export const toAccount = r => ({
  id: r.id, userId: r.user_id, email: r.email || '', firstName: r.first_name || '', lastName: r.last_name || '',
  birthday: r.birthday ? String(r.birthday).slice(0, 10) : '', notes: r.notes || '', createdAt: time(r.created_at)
});

/* a purchase is a lot of the inventory: for a tracked event (eventKey), or a
 * viagogo event nobody tracks (vgEventId, with its title and a typed section);
 * assigned = where its tickets went: { listings: { id: qty }, sales: { id: qty },
 *   seats, notes: { saleId: seats }, other: [sold outside viagogo] } (lib/lots.js).
 * frozen: a lot from before tickets were kept one by one: read-only, counted for good
 *   (but for its Spent).
 * price: its face value, one for all its tickets; fees: the order's fees, the
 *   whole lot (both in its currency: SK.profit.paidOf / eachOf add them up);
 * spentAll: what the bank charged for the whole lot, in lek (null: not known yet);
 * spentAuto: filled at the rate of the day it was bought, not typed (as charged) */
export const toPurchase = r => ({
  id: r.id, userId: r.user_id, accountId: r.account_id, eventKey: r.event_key || null, requestId: r.request_id || null,
  vgEventId: r.vg_event_id || '', eventTitle: r.event_title || '', section: r.section || '',
  sectorId: r.sector_id || null, qty: Number(r.qty) || 1, price: numOr(r.price), currency: r.currency || 'ALL',
  fees: Number(r.fees) || 0,
  boughtOn: r.bought_on ? String(r.bought_on).slice(0, 10) : '', orderRef: r.order_ref || '', notes: r.notes || '',
  spentAll: numOr(r.spent_all), spentAuto: r.spent_auto !== false,
  /* where it was bought: a seller code (SK.events.SELLERS) or a typed name; '' not said */
  boughtFrom: r.bought_from || '',
  /* what you expect the whole lot to pay out, in its currency, and when it
   * was typed (the extension's docs/plans/lot-review.md; locked at its
   * first sale: lib/lots.js expectLocked) */
  expectPayout: numOr(r.expect_payout), expectAt: r.expect_at ? time(r.expect_at) : null,
  assigned: assignedFrom(r.assigned),
  frozen: r.frozen === true,
  createdAt: time(r.created_at),
  ...forOf(r)
});

/* a payout that reached the bank, in both currencies: amount in currency,
 * amountAll the lek the bank credited (allAuto: filled at the day's rate, not
 * typed), rate = amountAll / amount (the database works it out) */
export const toDeposit = r => ({
  id: r.id, userId: r.user_id, receivedOn: r.received_on ? String(r.received_on).slice(0, 10) : '', currency: r.currency || 'USD',
  amount: numOr(r.amount), amountAll: numOr(r.amount_all), allAuto: r.all_auto === true, rate: numOr(r.rate),
  bank: r.bank || '', notes: r.notes || '', createdAt: time(r.created_at)
});
/* a sale a deposit paid (a sale is in one deposit at most) */
export const toDepositSale = r => ({ depositId: String(r.deposit_id), saleId: String(r.sale_id), userId: r.user_id });

/* one ticket: a page of a PDF, with its own file (private, its owner's alone),
 * or a ticket of a lot whose PDF has not come yet (no file).
 * saleId: the viagogo sale that took it; filePath: '' once its PDF is deleted.
 * delivery: 'pdf' | 'mobile' (a mobile transfer); receivedAt: when it came (0: not yet).
 * reservationId: the reservation it was picked for (a buyer viagogo is checking).
 * statusPin: a status set by hand (core/stages.js), over pinnedOver: the
 * worked-out one when it was set (null: none, or a database without them) */
export const toTicket = r => ({
  id: r.id, userId: r.user_id, purchaseId: r.purchase_id, page: numOr(r.page),
  sectorText: r.sector_text || '', sectorId: r.sector_id || null, row: r.row_label || '', seat: r.seat || '',
  serial: r.serial || '', price: numOr(r.price), currency: r.currency || 'ALL',
  eventAt: time(r.event_at), saleId: r.sale_id || null, filePath: r.file_path || '', fileGoneAt: time(r.file_gone_at),
  delivery: r.delivery === 'mobile' ? 'mobile' : 'pdf', receivedAt: time(r.received_at), reservationId: r.reservation_id || null,
  statusPin: r.status_pin || null, pinnedOver: r.pinned_over || null,
  /* shareId: the share it is in (teammates who bought it with you); soldAt:
   * when its sale was recorded, the order shared tickets sold in */
  shareId: r.share_id || null, soldAt: time(r.sold_at),
  createdAt: time(r.created_at),
  ...forOf(r)
});

/* a buyer viagogo is still checking, marked by hand on a listing of yours:
 * how many of its tickets, their seats when known, and when you confirmed
 * it (0: not yet; confirmed, it is sold until its sale is read and takes it) */
export const toReservation = r => ({
  id: String(r.id), userId: r.user_id, listingId: String(r.listing_id), tickets: Number(r.tickets) || 0,
  seats: r.seats || '', confirmedAt: time(r.confirmed_at), createdAt: time(r.created_at)
});

/* a ticket on a listing (kept once the listing ends, as history) */
export const toTicketLink = r => ({ listingId: String(r.listing_id), ticketId: String(r.ticket_id), userId: r.user_id, createdAt: time(r.created_at) });

/* money passed on (selling for someone, 2026-12-05): yours (userId = you,
 * the seller), and the ones to you (toUser = you); toName: someone outside
 * the team. Its items say what it covers: ref 's:<sale id>' or
 * 'o:<lot id>:<entry id>' (a sale outside viagogo), for the person toKey
 * (SK.whose.keyOf). Written through save_handover / drop_handover only. */
export const toHandover = r => ({
  id: String(r.id), userId: r.user_id, toUser: r.to_user || null, toName: r.to_name || '',
  givenOn: r.given_on ? String(r.given_on).slice(0, 10) : '', amountAll: Number(r.amount_all) || 0, feeAll: Number(r.fee_all) || 0,
  notes: r.notes || '', createdBy: r.created_by || null, createdAt: time(r.created_at)
});
export const toHandoverItem = r => ({ handoverId: String(r.handover_id), userId: r.user_id, ref: String(r.ref), toKey: String(r.to_key), lek: numOr(r.lek) });

/* a lot (or some of it) offered to a teammate for good (transfer, phase 2):
 * the ones you made (userId = you) and the ones to you (toUser = you), with
 * what the teammate needs to decide (the transfer_offers view): its event,
 * section, price, how many tickets and their seats. ticketIds: the tickets
 * offered (none: the whole lot); qty: a lot with no tickets, how many. */
export const toTransfer = r => ({
  id: String(r.id), userId: r.user_id, toUser: r.to_user, purchaseId: String(r.purchase_id),
  ticketIds: (Array.isArray(r.ticket_ids) ? r.ticket_ids : []).map(String), qty: numOr(r.qty), createdAt: time(r.created_at),
  eventKey: r.event_key || null, vgEventId: r.vg_event_id || '', eventTitle: r.event_title || '', section: r.section || '', sectorId: r.sector_id || null,
  price: numOr(r.price), currency: r.currency || 'ALL', boughtOn: r.bought_on ? String(r.bought_on).slice(0, 10) : '', boughtFrom: r.bought_from || '',
  tickets: Number(r.tickets) || 0, seats: r.seats || '',
  /* the lot's fees and its size: what a ticket of it cost, fees in (SK.profit.eachOf) */
  fees: Number(r.fees) || 0, lotQty: numOr(r.lot_qty)
});

function assignedFrom(a) {
  const obj = o => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
  const clean = o => Object.fromEntries(Object.entries(obj(o))
    .map(([k, q]) => [String(k), Math.round(Number(q))]).filter(([, q]) => q > 0));
  const str = x => (x === null || x === undefined ? '' : String(x));
  return {
    listings: clean(a && a.listings), sales: clean(a && a.sales),
    seats: str(a && a.seats),
    notes: Object.fromEntries(Object.entries(obj(a && a.notes)).map(([k, t]) => [String(k), str(t)]).filter(([, t]) => t)),
    /* sold outside viagogo; lek: what it brought in lek, all its tickets
     * (null: not known), lekAuto: filled at the rate of its day, not typed */
    other: (a && Array.isArray(a.other) ? a.other : []).map(x => ({
      id: str(x && x.id), qty: Math.round(Number(x && x.qty)) || 0, price: numOr(x && x.price), currency: str(x && x.currency) || 'ALL',
      lek: numOr(x && x.lek), lekAuto: !(x && x.lekAuto === false),
      on: str(x && x.on).slice(0, 10), where: str(x && x.where), seats: str(x && x.seats),
      /* a lot of tickets: which of them it took */
      tickets: (x && Array.isArray(x.tickets) ? x.tickets : []).map(String).filter(Boolean),
      /* shared tickets: who sold them (has the money; none: the buyer) and
       * when it was recorded (the order shared tickets sold in) */
      ...(x && x.by ? { by: str(x.by) } : {}), ...(x && Number(x.at) > 0 ? { at: Number(x.at) } : {})
    })).filter(x => x.qty > 0)
  };
}

export const toSectorPrice = r => ({
  amount: Number(r.amount), currency: r.currency || 'ALL', source: r.source || 'typed', updatedBy: r.updated_by || null, updatedAt: time(r.updated_at)
});

/* viagogo's "just sold" toast, as a sell page showed it (the team's) */
export const toLastSale = r => ({
  id: String(r.id), vgKey: r.vg_key || '', vgEventId: r.vg_event_id || '', eventKey: r.event_key || null, sectorId: r.sector_id || null,
  title: r.title || '', when: r.event_when || '', section: r.section || '', row: r.row_label || '',
  tickets: numOr(r.tickets), price: numOr(r.price), currency: r.currency || '',
  firstSeen: time(r.first_seen), lastSeen: time(r.last_seen), seenCount: Number(r.seen_count) || 1, seenBy: r.seen_by || '',
  /* the listing it sold from, when viagogo said (lot review: k, the sales view's price ÷ the listing's) */
  listingId: r.listing_id ? String(r.listing_id) : ''
});

/* scan: what the PC can scan now, from its heartbeat (the extension's
 * docs/plans/scan-devices.md P9); {} for a PC before 7.18.0 */
export const toDevice = r => ({ id: r.id, userId: r.user_id, name: r.name || '', lastSeen: time(r.last_seen), version: r.version || '', scan: r.scan && typeof r.scan === 'object' ? r.scan : {} });

/* one person's Features on one event (core/features.js): the 8 boxes and the two numbers */
export const toFeatureRow = r => {
  const x = SK.features.normalize(r);
  return x.userId && x.eventKey ? x : null;
};

/* one of the team's section names (core/names.js): a viagogo or StubHub name
 * and what it is on the map; keyed by its id */
export const toSectionName = r => SK.names.fromRow(r);
/* the app's notes (the extension's docs/plans/whats-new-and-notes.md §6) */
export const toNote = r => ({
  id: r.id, userId: r.user_id, kind: r.kind, text: r.body || '', assignee: r.assignee || null, status: r.status || 'open',
  fixedIn: r.fixed_in || null, doneBy: r.done_by || null, doneAt: time(r.done_at), page: r.page || '', appVersion: r.app_version || '',
  createdAt: time(r.created_at), updatedAt: time(r.updated_at)
});
/* a released version of the extension or the app (What's new, §4) */
export const toChangelog = r => ({ product: r.product, version: r.version, released: String(r.released || '').slice(0, 10), items: r.items || [] });

export const toAlert = r => ({
  id: Number(r.id), userId: r.user_id, eventKey: r.event_key || null, requestId: r.request_id || null,
  type: r.type, title: r.title || '', message: r.message || '', click: r.click || '', createdAt: time(r.created_at),
  /* what the alert is about, for its buttons (Price watch's comparisonId, 2026-12-17) */
  data: r.data && typeof r.data === 'object' ? r.data : {}
});

/* Every table the app mirrors, keyed by its name in sync_status(). Never the
 * full `scans` rows here: they are large and fetched per sector on demand. */
export const SPECS = [
  { name: 'team', table: 'team_settings', select: 'data', replace: (m, rows) => { m.team = (first(rows) || {}).data || {}; } },
  { name: 'profiles', table: 'profiles', ts: 'updated_at', clear: m => { m.profiles = {}; },
    put: (m, r) => { m.profiles[r.user_id] = { displayName: r.display_name || '', settings: r.settings || {}, snoozeUntil: time(r.snooze_until) }; } },
  /* the team's venues (a deleted one goes: idCol); optional: a database before
   * the 2026-12-04 schema has none and syncs the rest */
  { name: 'venues', table: 'venues', ts: 'updated_at', idCol: 'id', field: 'venues', optional: true, clear: m => { m.venues = {}; },
    put: (m, r) => { (m.venues = m.venues || {})[r.id] = toVenue(r); } },
  /* the venues' drawings (docs/plans/venue-maps.md), as stored: lib/venues.js
   * mapsOf revives them; one the app could not draw is never kept. Optional:
   * a database before the 2026-12-23 schema has none */
  { name: 'maps', table: 'venue_maps', select: 'id, drawing, updated_at', ts: 'updated_at', idCol: 'id', field: 'maps', optional: true, clear: m => { m.maps = {}; },
    put: (m, r) => {
      m.maps = m.maps || {};
      if (r.drawing && !SK.maps.check(r.drawing).length) m.maps[r.id] = r.drawing;
      else delete m.maps[r.id];
    } },
  { name: 'events', table: 'events', ts: 'updated_at', clear: m => { m.events = {}; },
    put: (m, r) => { m.events[r.key] = toEvent(r); }, idCol: 'key', field: 'events' },
  { name: 'requests', table: 'requests', ts: 'updated_at', clear: m => { m.requests = {}; },
    put: (m, r) => { m.requests[r.id] = toRequest(r); }, idCol: 'id', field: 'requests' },
  { name: 'state', table: 'request_state', ts: 'updated_at', clear: m => { m.state = {}; },
    put: (m, r) => { m.state[r.request_id] = toState(r); } },
  { name: 'scans', table: 'scans', select: 'event_key,sector_id,summary,scanned_at,scanned_by', ts: 'scanned_at', clear: m => { m.scanMeta = {}; },
    put: (m, r) => { (m.scanMeta[r.event_key] = m.scanMeta[r.event_key] || {})[r.sector_id] = toScanMeta(r); } },
  { name: 'health', table: 'event_health', ts: 'updated_at', clear: m => { m.health = {}; },
    put: (m, r) => { m.health[r.event_key] = r.data || {}; } },
  { name: 'leases', table: 'leases', ts: 'updated_at', clear: m => { m.leases = {}; },
    put: (m, r) => { m.leases[r.name] = toLease(r); } },
  { name: 'listings', table: 'listings', ts: 'updated_at', clear: m => { m.listings = {}; },
    put: (m, r) => { m.listings[r.listing_id] = toListing(r); }, idCol: 'listing_id', field: 'listings' },
  { name: 'sales', table: 'sales', ts: 'updated_at', optional: true, clear: m => { m.sales = {}; },
    put: (m, r) => { m.sales[r.sale_id] = toSale(r); } },
  { name: 'teamPrices', table: 'team_prices', ts: 'seen_at', clear: m => { m.teamPrices = {}; },
    put: (m, r) => { m.teamPrices[r.listing_id] = toTeamPrice(r); } },
  /* fxAt: where each day's rates came from, when the source last changed them and when the team read them
   * (iliria98.com every 12 hours since 2026-12-06; a day keeps its latest reading) */
  { name: 'fx', table: 'fx_rates', ts: 'updated_at', clear: m => { m.fx = {}; m.fxAt = {}; },
    put: (m, r) => {
      const day = String(r.day).slice(0, 10);
      m.fx[day] = r.lek_per || {};
      (m.fxAt = m.fxAt || {})[day] = { source: r.source || '', ratesAt: r.rates_at ? Date.parse(r.rates_at) : 0, fetchedAt: r.updated_at ? Date.parse(r.updated_at) : 0 };
    } },
  /* optional: a database without the buy tracker yet still syncs everything else */
  { name: 'accounts', table: 'buy_accounts', ts: 'updated_at', optional: true, clear: m => { m.accounts = {}; },
    put: (m, r) => { m.accounts[r.id] = toAccount(r); } },
  /* a lot handed to a teammate (transfer, 2026-12-05) stops being yours: it goes (idCol) */
  { name: 'purchases', table: 'purchases', ts: 'updated_at', idCol: 'id', field: 'purchases', optional: true, clear: m => { m.purchases = {}; },
    put: (m, r) => { m.purchases[r.id] = toPurchase(r); } },
  { name: 'prices', table: 'sector_prices', ts: 'updated_at', optional: true, clear: m => { m.sectorPrices = {}; },
    put: (m, r) => { (m.sectorPrices[r.event_key] = m.sectorPrices[r.event_key] || {})[r.sector_id] = toSectorPrice(r); } },
  /* optional too: a database without the last-sales table syncs everything else */
  { name: 'lastSales', table: 'vg_last_sales', ts: 'updated_at', optional: true, clear: m => { m.lastSales = {}; },
    put: (m, r) => { (m.lastSales = m.lastSales || {})[String(r.id)] = toLastSale(r); } },
  /* the team's stored scans of the last 7 days (older days are rolled up
   * into vgDays), without their rows (fetched when one is shown or picked);
   * a delete or a roll-up removes some (idCol, which needs its field:
   * without it, every pull after a scan was stored failed until a full one).
   * scope: what a scan covered (null: everything; the extension's
   * docs/plans/listing-scans.md T7), resets: whether it restarted its
   * event's scheduled-scan timer (D23) */
  { name: 'vgScans', table: 'vg_scans', ts: 'created_at', idCol: 'id', field: 'vgScans', optional: true,
    select: 'id,market,vg_event_id,event_key,name,start_text,scanned_at,signed_in,complete,shown,total,listings,currency,saved_by,user_id,created_at,summary,scope,resets',
    clear: m => { m.vgScans = {}; },
    put: (m, r) => { (m.vgScans = m.vgScans || {})[String(r.id)] = SK.market.scanFromRow(r); } },
  /* the daily records of viagogo and StubHub events: a day's scans, rolled up once the
   * day is 7 days old (compact_vg_day, on a PC); kept until further notice.
   * Optional: a database without the table syncs everything else */
  { name: 'vgDays', table: 'vg_scan_days', ts: 'created_at', optional: true, select: '*',
    clear: m => { m.vgDays = {}; },
    put: (m, r) => { (m.vgDays = m.vgDays || {})[`${r.market === 'stubhub' ? 'sh-' : ''}${r.vg_event_id}|${r.day}`] = SK.market.dayFromRow(r); } },
  /* your tickets (a ticket deleted from a lot goes: idCol), and which listings
   * they are on (small: fetched whole); optional, like the buy tracker */
  { name: 'tickets', table: 'tickets', ts: 'updated_at', idCol: 'id', field: 'tickets', optional: true, clear: m => { m.tickets = {}; },
    put: (m, r) => { (m.tickets = m.tickets || {})[r.id] = toTicket(r); } },
  { name: 'ticketLinks', table: 'listing_tickets', select: 'listing_id,ticket_id,user_id,created_at', optional: true,
    replace: (m, rows) => { m.ticketLinks = (rows || []).map(toTicketLink); } },
  /* your payouts that reached the bank (a deleted one goes: idCol), and the
   * sales each paid (small: fetched whole); optional, like the buy tracker */
  { name: 'deposits', table: 'deposits', ts: 'updated_at', idCol: 'id', field: 'deposits', optional: true, clear: m => { m.deposits = {}; },
    put: (m, r) => { (m.deposits = m.deposits || {})[r.id] = toDeposit(r); } },
  { name: 'depositSales', table: 'deposit_sales', select: 'deposit_id,sale_id,user_id', optional: true,
    replace: (m, rows) => { m.depositSales = (rows || []).map(toDepositSale); } },
  /* your reservations: a cancelled one is deleted (idCol); optional, like the buy tracker */
  { name: 'reservations', table: 'reservations', ts: 'updated_at', idCol: 'id', field: 'reservations', optional: true, clear: m => { m.reservations = {}; },
    put: (m, r) => { (m.reservations = m.reservations || {})[String(r.id)] = toReservation(r); } },
  /* Shared tickets: the shares you are in, and the teammates' part of them
   * (schema.sql's shared_* views: their lot, its shared tickets, their links
   * of them, their listings holding them, their sales of them, the
   * reservations on those listings). Small, so fetched whole when they
   * change; kept apart from your own, which every screen of yours reads, and
   * put together with them only where a shared lot is worked out
   * (SK.ticketAlerts.withShared). Optional: a database without them syncs the rest. */
  { name: 'shares', table: 'shares', optional: true, replace: (m, rows) => { m.shares = Object.fromEntries((rows || []).map(r => [String(r.id), toShare(r)])); } },
  { name: 'sharedLots', table: 'shared_lots', optional: true, replace: (m, rows) => { m.sharedLots = Object.fromEntries((rows || []).map(r => [String(r.id), toPurchase(r)])); } },
  { name: 'sharedTickets', table: 'shared_tickets', optional: true, replace: (m, rows) => { m.sharedTickets = Object.fromEntries((rows || []).map(r => [String(r.id), toTicket(r)])); } },
  { name: 'sharedLinks', table: 'shared_links', select: 'listing_id,ticket_id,user_id,created_at', optional: true, replace: (m, rows) => { m.sharedLinks = (rows || []).map(toTicketLink); } },
  { name: 'sharedListings', table: 'shared_listings', optional: true, replace: (m, rows) => { m.sharedListings = Object.fromEntries((rows || []).map(r => [String(r.listing_id), toListing(r)])); } },
  { name: 'sharedSales', table: 'shared_sales', optional: true, replace: (m, rows) => { m.sharedSales = Object.fromEntries((rows || []).map(r => [String(r.sale_id), toSale(r)])); } },
  { name: 'sharedReservations', table: 'shared_reservations', optional: true, replace: (m, rows) => { m.sharedReservations = Object.fromEntries((rows || []).map(r => [String(r.id), toReservation(r)])); } },
  /* Selling for someone (2026-12-05, SK.whose): the money passed on (yours,
   * and to you) and what each covers; and what a teammate holds or sells for
   * you (schema.sql's read-only held_* views: their lots holding your
   * tickets, those tickets, their links, listings and sales of them). Small:
   * fetched whole. Each in a map of its own, like shared*, never mixed into
   * your own rows. Optional: a database without them syncs the rest. */
  { name: 'handovers', table: 'handovers', optional: true, replace: (m, rows) => { m.handovers = Object.fromEntries((rows || []).map(r => [String(r.id), toHandover(r)])); } },
  { name: 'handoverItems', table: 'handover_items', optional: true, replace: (m, rows) => { m.handoverItems = (rows || []).map(toHandoverItem); } },
  { name: 'heldLots', table: 'held_lots', optional: true, replace: (m, rows) => { m.heldLots = Object.fromEntries((rows || []).map(r => [String(r.id), toPurchase(r)])); } },
  { name: 'heldTickets', table: 'held_tickets', optional: true, replace: (m, rows) => { m.heldTickets = Object.fromEntries((rows || []).map(r => [String(r.id), toTicket(r)])); } },
  { name: 'heldLinks', table: 'held_links', select: 'listing_id,ticket_id,user_id,created_at', optional: true, replace: (m, rows) => { m.heldLinks = (rows || []).map(toTicketLink); } },
  { name: 'heldListings', table: 'held_listings', optional: true, replace: (m, rows) => { m.heldListings = Object.fromEntries((rows || []).map(r => [String(r.listing_id), toListing(r)])); } },
  { name: 'heldSales', table: 'held_sales', optional: true, replace: (m, rows) => { m.heldSales = Object.fromEntries((rows || []).map(r => [String(r.sale_id), toSale(r)])); } },
  /* transfer offers (phase 2): yours and the ones to you. Few, and one goes
   * when it is accepted, declined or taken back: fetched whole. Optional. */
  { name: 'transfers', table: 'transfer_offers', optional: true, replace: (m, rows) => { m.transfers = Object.fromEntries((rows || []).map(r => [String(r.id), toTransfer(r)])); } },
  /* Features per event (2026-12-05, core/features.js): each person's own
   * checklist per event, read by the whole team (who else has a box on, and
   * whose alerts a PC sends). Fetched whole: a row goes with its event
   * (delete cascades) or into another one (Same as a tracked event…), and a
   * whole fetch drops it here too. Optional: a database before it syncs the rest. */
  { name: 'eventFeatures', table: 'event_features', optional: true,
    replace: (m, rows) => {
      m.eventFeatures = {};
      for (const r of rows || []) { const x = toFeatureRow(r); if (x) m.eventFeatures[SK.features.rowKey(x.userId, x.eventKey)] = x; }
    } },
  /* the team's section names (2026-12-05, the extension's docs/plans/stubhub.md
   * phase 1, core/names.js): per venue, or per event (an override, or an event
   * with no venue). A deleted one goes (idCol). Optional: a database before
   * it syncs the rest */
  { name: 'sectionNames', table: 'section_names', ts: 'updated_at', idCol: 'id', field: 'sectionNames', optional: true,
    clear: m => { m.sectionNames = {}; },
    put: (m, r) => { const x = toSectionName(r); if (x.id) (m.sectionNames = m.sectionNames || {})[x.id] = x; } },
  /* What's new (the extension's docs/plans/whats-new-and-notes.md §4): every
   * released version of the extension and the app; entries never change */
  { name: 'changelog', table: 'changelog', ts: 'added_at', field: 'changelog', optional: true,
    clear: m => { m.changelog = {}; },
    put: (m, r) => { const x = toChangelog(r); (m.changelog = m.changelog || {})[`${x.product} ${x.version}`] = x; } },
  /* Price watch (the extension's docs/plans/price-watch.md, 2026-12-17):
   * your latest comparison per listing (older ones are superseded) and your
   * last 40 price updates, kept as the database has them (snake_case: the
   * shared SK.pricewatch reads them so). Yours only (RLS), small: fetched
   * whole. The app never writes either: Update price goes through
   * request_price_update. Optional: a database before it syncs the rest */
  { name: 'priceComparisons', table: 'price_comparisons', optional: true, extra: { is: ['superseded_at', null] },
    replace: (m, rows) => { m.priceCmp = {}; for (const r of rows || []) m.priceCmp[String(r.listing_id)] = r; } },
  { name: 'priceUpdates', table: 'price_updates', optional: true, extra: { order: ['id', false], limit: 40 },
    replace: (m, rows) => { m.priceJobs = {}; for (const r of rows || []) m.priceJobs[String(r.id)] = r; } },
  /* Get last sale now (2026-12-22): the team's asks of the last day, kept as
   * the database has them (snake_case). A press goes through ask_last_sale;
   * a PC takes the ask and gives viagogo's answer. Small: fetched whole.
   * Optional: a database before it syncs the rest */
  { name: 'lastSaleAsks', table: 'last_sale_asks', optional: true, extra: { order: ['id', false], limit: 50 },
    replace: (m, rows) => { m.lastSaleAsks = {}; for (const r of rows || []) m.lastSaleAsks[String(r.id)] = r; } },
  /* Sync listings (2026-12-22, the extension's core/listingsync.js): your
   * own newest 20 jobs (RLS), kept as the database has them (snake_case). A
   * press goes through request_listing_sync; your Listings sync PC runs it.
   * Small: fetched whole. Optional: a database before it syncs the rest */
  { name: 'listingSyncs', table: 'listing_syncs', optional: true, extra: { order: ['id', false], limit: 20 },
    replace: (m, rows) => { m.listSyncs = {}; for (const r of rows || []) m.listSyncs[String(r.id)] = r; } },
  /* Minimum profit (the extension's docs/plans/min-profit.md, 2026-12-18):
   * yours alone (RLS), lek per ticket, per request and per listing. Small:
   * fetched whole, so a cleared one goes. Optional: a database before it
   * syncs the rest */
  { name: 'minProfits', table: 'min_profits', select: 'kind,ref,lek', optional: true,
    replace: (m, rows) => { m.minProfits = { request: {}, listing: {} }; for (const r of rows || []) putMinProfit(m, r); } },
  /* the Notes button (§6): what the database lets this member see (never a
   * teammate's personal note). A deleted one goes (idCol) */
  { name: 'notes', table: 'notes', ts: 'updated_at', idCol: 'id', field: 'notes', optional: true,
    clear: m => { m.notes = {}; },
    put: (m, r) => { const x = toNote(r); if (x.id) (m.notes = m.notes || {})[x.id] = x; } }
];

/* what teammates sell for you, as lib/model.js works it out (theirs: read-only) */
export const heldOf = m => ({
  lots: (m && m.heldLots) || {}, tickets: (m && m.heldTickets) || {}, links: (m && m.heldLinks) || [],
  listings: (m && m.heldListings) || {}, sales: (m && m.heldSales) || {}
});

/* what teammates share with you, as SK.ticketAlerts.withShared takes it (x.shared) */
export const sharedOf = m => ({
  lots: (m && m.sharedLots) || {}, tickets: (m && m.sharedTickets) || {}, links: (m && m.sharedLinks) || [],
  listings: (m && m.sharedListings) || {}, sales: (m && m.sharedSales) || {}, reservations: (m && m.sharedReservations) || {}
});

export const specOf = name => SPECS.find(s => s.name === name);

/* one minimum profit row into m.minProfits.request / .listing (by id: lek per ticket) */
export function putMinProfit(m, r) {
  if (!r || (r.kind !== 'request' && r.kind !== 'listing')) return;
  const all = m.minProfits = m.minProfits || { request: {}, listing: {} };
  (all[r.kind] = all[r.kind] || {})[String(r.ref)] = Number(r.lek);
}

export function emptyMirror() {
  return {
    team: {}, profiles: {}, venues: {}, maps: {}, events: {}, requests: {}, state: {}, scanMeta: {}, health: {}, leases: {},
    listings: {}, sales: {}, teamPrices: {}, fx: {}, fxAt: {}, accounts: {}, purchases: {}, sectorPrices: {}, lastSales: {}, vgScans: {}, vgDays: {},
    tickets: {}, ticketLinks: [], deposits: {}, depositSales: [], reservations: {}, members: [], devices: [], alerts: [],
    shares: {}, sharedLots: {}, sharedTickets: {}, sharedLinks: [], sharedListings: {}, sharedSales: {}, sharedReservations: {},
    handovers: {}, handoverItems: [], heldLots: {}, heldTickets: {}, heldLinks: [], heldListings: {}, heldSales: {}, transfers: {}, eventFeatures: {}, sectionNames: {}, changelog: {}, notes: {},
    priceCmp: {}, priceJobs: {}, minProfits: { request: {}, listing: {} }, lastSaleAsks: {}, listSyncs: {},
    fingerprints: {}, serverOffset: 0, pulledAt: 0
  };
}

/* drop what belongs to events or requests that no longer exist */
export function prune(m) {
  for (const [id, r] of Object.entries(m.requests)) if (!m.events[r.eventKey]) delete m.requests[id];
  for (const id of Object.keys(m.state)) if (!m.requests[id]) delete m.state[id];
  for (const key of Object.keys(m.scanMeta)) if (!m.events[key]) delete m.scanMeta[key];
  for (const key of Object.keys(m.health)) if (!m.events[key]) delete m.health[key];
  for (const key of Object.keys(m.sectorPrices || {})) if (!m.events[key]) delete m.sectorPrices[key];
  for (const [id, p] of Object.entries(m.purchases || {})) if ((p.eventKey && !m.events[p.eventKey]) || !(m.accounts || {})[p.accountId]) delete m.purchases[id];
  /* tickets go with their lot (a teammate's shared ticket with theirs, or yours) */
  for (const [id, t] of Object.entries(m.tickets || {})) if (!(m.purchases || {})[t.purchaseId]) delete m.tickets[id];
  for (const [id, t] of Object.entries(m.sharedTickets || {})) if (!(m.sharedLots || {})[t.purchaseId] && !(m.purchases || {})[t.purchaseId]) delete m.sharedTickets[id];
  /* links with their ticket: yours, or a teammate's shared with you (your listing may hold theirs) */
  const known = id => (m.tickets || {})[id] || (m.sharedTickets || {})[id];
  if (m.ticketLinks) m.ticketLinks = m.ticketLinks.filter(l => known(l.ticketId));
  if (m.sharedLinks) m.sharedLinks = m.sharedLinks.filter(k => known(k.ticketId));
  /* what a deposit paid goes with it */
  if (m.depositSales) m.depositSales = m.depositSales.filter(k => (m.deposits || {})[k.depositId]);
  /* a reservation goes with its listing */
  for (const [id, r] of Object.entries(m.reservations || {})) if (!m.listings[r.listingId]) delete m.reservations[id];
  /* what a teammate holds for you: a ticket with its lot, a link with its ticket
   * (their lots are not yours: never the account prune above) */
  for (const [id, t] of Object.entries(m.heldTickets || {})) if (!(m.heldLots || {})[t.purchaseId]) delete m.heldTickets[id];
  if (m.heldLinks) m.heldLinks = m.heldLinks.filter(k => (m.heldTickets || {})[k.ticketId]);
  /* a handover's items with it */
  if (m.handoverItems) m.handoverItems = m.handoverItems.filter(i => (m.handovers || {})[i.handoverId]);
  /* Features ticks go with their event */
  for (const [k, r] of Object.entries(m.eventFeatures || {})) if (!m.events[r.eventKey]) delete m.eventFeatures[k];
  /* section names go with their event or venue (delete cascades) */
  for (const [id, n] of Object.entries(m.sectionNames || {}))
    if ((n.eventKey && !m.events[n.eventKey]) || (n.venueId && !(m.venues || {})[n.venueId])) delete m.sectionNames[id];
  placeVenues(m);
}

/* Each event gets its venue (ev.venue), one made with New event its venue's
 * sections as its sectors (SK.events.withVenues, as the extension's model()
 * does), and the section names that apply to it (ev.names: its venue's and
 * its own, SK.names.attach). After every pull and every local edit (store.mutate), on
 * the fresh copy: a venue edited alone reaches its events too. */
export function placeVenues(m) {
  if (m && m.events) {
    SK.events.withVenues(m.events, m.venues || {});
    SK.names.attach(m.events, m.sectionNames || {});
  }
  return m;
}
