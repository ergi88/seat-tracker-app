/* ------------------------------------------------------------------
 * What the screens show, worked out from the mirror.
 *
 * The same rules as the extension's buildState() and bg/events.js
 * helpers: a request's status is the shared state written by the last
 * evaluation, unless the app holds a newer scan of that sector; buy
 * price, profit and rates go through core/profit.js. Pure: no network,
 * no DOM.
 * ------------------------------------------------------------------ */
import { SK } from './sk.js';
import appChangelog from '../changelog.json' with { type: 'json' };
import { mineCount } from './notes.js';
import { lotsOf, buyOfLots } from './lots.js';
import { splitOf } from './shares.js';
import { sharedOf } from './shapes.js';
import { offersOf } from './transfers.js';

export const ONLINE_MS = 2 * 60000;
/* a platform's event among the stored scans: viagogo's by its number (the
 * address the app always had), StubHub's "sh-<number>" */
export const scanKey = (market, id) => (market === 'stubhub' ? 'sh-' : '') + String(id || '');
const ACTIVE_LISTING = /^(active|pending|live)/i;

export function settingsFor(m, uid, deviceSettings) {
  const profile = m.profiles[uid] || {};
  return SK.settings.normalize(Object.assign({},
    SK.settings.userPart(profile.settings || {}),
    SK.settings.teamPart(m.team || {}),
    SK.settings.devicePart(deviceSettings || {})));
}

export const sectorOf = (ev, secId) => ((ev && ev.sectors) || []).find(s => String(s.id) === String(secId)) || null;

export function currencyOf(ev) {
  const site = ev && SK.site(ev.site);
  return site && site.currency ? site.currency(ev) : '';
}

export function eventUrlOf(ev) {
  const site = ev && SK.site(ev.site);
  try { return site ? site.eventUrl(ev) : ''; } catch (e) { return ''; }
}

function sectorUrlOf(ev, sector) {
  const site = ev && SK.site(ev.site);
  try { return sector && site && site.sectorUrl ? site.sectorUrl(ev, sector) : null; } catch (e) { return null; }
}

export function codeOf(m, r) {
  const sec = sectorOf(m.events[r.eventKey], r.sec);
  return sec ? sec.code : String(r.sec);
}

export function priceTagOf(m, r) {
  const ev = m.events[r.eventKey];
  const site = ev && SK.site(ev.site);
  return site && site.can.prices ? SK.rules.priceTag(r, ev.cats, currencyOf(ev)) : '';
}

export function autoMinutesOf(ev, team) {
  const dflt = team && team.autoMin !== undefined && team.autoMin !== null ? Number(team.autoMin) : 5;
  const mins = ev && ev.autoMin !== null && ev.autoMin !== undefined ? Number(ev.autoMin) : dflt;
  return mins > 0 ? Math.max(1, mins) : 0;
}

/* scans: full scans this app fetched, { [eventKey]: { [sectorId]: scan } } */
export function evalOf(m, r, scans) {
  const scan = ((scans || {})[r.eventKey] || {})[r.sec];
  const st = m.state[r.id];
  if (scan && (!st || scan.at > (st.scanAt || 0))) {
    const e = SK.rules.evaluate(r, scan);
    return { status: e.status, options: e.options, free: e.view ? e.view.available : null, note: scan.unmapped ? scan.note : '', preview: !st };
  }
  if (st) return { status: st.status, options: st.options, free: st.free, note: '' };
  const meta = (m.scanMeta[r.eventKey] || {})[r.sec];
  const note = meta && meta.summary && meta.summary.unmapped ? meta.summary.note || 'no seat map' : '';
  return { status: SK.rules.STATUS.NONE, options: 0, free: null, note };
}

/* bought, or its listing switched off by an older build: shown, never acted on */
export function muffled(m, r) {
  if (r.bought) return true;
  const l = r.listing ? m.listings[r.listing] : null;
  return !!l && l.userId === r.userId && l.track === 'off';
}

/* When an event is, as a time, from text: the way the viagogo listings page
 * writes it ("2026-11-14 20:45", "Sat 14 Nov", "22.10.2026"...) or month
 * first ("November 12, 2026"); with no year, the coming one. Shared with the
 * extension (core/stages.js), so a PC's alerts and sale stages time an event
 * as this app does. -> ms, or null when the text holds no date */
export const eventTime = (text, now = Date.now()) => SK.stages.eventTime(text, now);

/* What a listing you just edited by hand asks of the requests linked to it
 * (your own, with its listing ID), as the extension does when a PC reads the
 * change on viagogo (bg/events.js saveListings: the quantity follows the
 * tickets). The extension will not do it after your edit, because the next
 * read finds viagogo already agreeing, so the app offers it here.
 * -> [{ id, num, changes: { qty?, done? }, items: [{ key, text, on }] }] */
export function listingSyncPlan(m, me, before, after) {
  const kind = st => SK.viagogo.listingStatus(st);
  const was = kind(before.status), now = kind(after.status);
  const out = [];
  for (const r of Object.values(m.requests || {})) {
    if (r.userId !== me || !r.listing || String(r.listing) !== String(after.id)) continue;
    const items = [];
    const t = Number(after.tickets);
    if (!r.done && t >= 1 && t !== Number(before.tickets) && t !== Number(r.qty)) {
      items.push({ key: 'qty', value: t, text: `Tickets ${r.qty} → ${t}`, on: true });
    }
    if (!r.done && now !== was && (now === 'sold' || now === 'deactivated')) {
      /* sold: nothing left to find. Deactivated may be a pause, so it is offered, not ticked */
      items.push({ key: 'done', value: true, text: now === 'sold' ? 'Mark done: the tickets are sold' : 'Mark done: the listing is off', on: now === 'sold' });
    }
    if (r.done && now !== was && (now === 'active' || now === 'pending') && (was === 'sold' || was === 'deactivated')) {
      items.push({ key: 'done', value: false, text: 'Reopen: the listing is on sale again', on: true });
    }
    if (items.length) out.push({ id: r.id, num: r.num, items });
  }
  return out.sort((a, b) => a.num - b.num);
}


/* Nearest first: what is coming (today included), soonest first; then
 * what is over, most recent first; then whatever has no date. */
export function byNearest(now = Date.now()) {
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const start = today.getTime();
  const rank = t => (t === null || t === undefined ? 2 : t >= start ? 0 : 1);
  return (a, b) => {
    const ra = rank(a.time), rb = rank(b.time);
    if (ra !== rb) return ra - rb;
    if (ra === 0) return a.time - b.time;
    if (ra === 1) return b.time - a.time;
    return 0;
  };
}

/* The extension's request order (ui/components.js sortRequests): done last,
 * bought just before them, then the ones a scan has judged before the ones
 * it has not, then 'options' = fewest options first (the tightest needs you
 * first), or 'number' = by request number. */
export function requestOrder(mode) {
  const unscanned = r => (r.status === SK.rules.STATUS.NONE ? 1 : 0);
  const held = r => (r.bought && !r.done ? 1 : 0);
  if (mode === 'number') return (a, b) => (a.done - b.done) || (held(a) - held(b)) || (a.num - b.num);
  return (a, b) => (a.done - b.done) || (held(a) - held(b)) || (unscanned(a) - unscanned(b)) || ((a.options || 0) - (b.options || 0)) || (a.num - b.num);
}

/* OK / LOW / SPLIT / SHORT / NOT SCANNED / BOUGHT -> the class the UI colours by */
export function tone(status) {
  if (status === 'OK') return 'ok';
  if (status === 'LOW') return 'low';
  if (status === 'SPLIT' || status === 'SHORT') return 'bad';
  if (status === 'BOUGHT') return 'bought';
  return 'none';
}

/* ---------------- buy tracker ----------------
 * Tickets one account may buy for an event: the event's own limit, else the
 * site's default (both team settings), else none. */
export function buyLimitOf(ev, settings) {
  if (!ev || !settings) return null;
  return (settings.eventBuyLimits || {})[ev.key] || (settings.buyLimits || {})[ev.site] || null;
}

/* Every account of yours against one event: how many it bought, how many it
 * has left, and which to use next. Order = the suggestion order: room left
 * first (most first), full ones last, then by email.
 * -> { limit, rows: [{ account, qty, left, full, over, purchases }], total, used, next } */
export function buysOf(accounts, purchases, eventKey, limit) {
  const here = purchases.filter(p => p.eventKey === eventKey);
  const rows = accounts.map(a => {
    const mine = here.filter(p => p.accountId === a.id).sort((x, y) => String(y.boughtOn).localeCompare(String(x.boughtOn)));
    const qty = mine.reduce((n, p) => n + p.qty, 0);
    const left = limit ? limit - qty : null;
    return { account: a, qty, left, full: !!limit && qty >= limit, over: !!limit && qty > limit, purchases: mine };
  });
  const room = r => (r.left === null ? Infinity : r.left);
  rows.sort((a, b) => (a.full - b.full) || (room(b) - room(a)) || (limit ? 0 : a.qty - b.qty) || a.account.email.localeCompare(b.account.email));
  const total = here.reduce((n, p) => n + p.qty, 0);
  return { limit, rows, total, used: rows.filter(r => r.qty > 0).length, next: rows.find(r => !r.full) || null };
}

/* the rates of the day `at`; the team's manual rates count only for today (`now`) */
function ratesAt(m, at, now) {
  return SK.profit.pickRates(m.fx, SK.settings.normalize(m.team || {}).fxOverride, at, now);
}

/* An amount in lek at the rate of a day ('YYYY-MM-DD'; none: today), as
 * a lot's Spent, a deposit or a sale outside viagogo is filled before you
 * type what the bank really said. null: no price, or no rate. */
export function lekOn(m, amount, currency, day, now = Date.now()) {
  const at = /^\d{4}-\d{2}-\d{2}$/.test(day || '') ? Date.parse(day + 'T12:00:00Z') : now;
  const r = SK.profit.lekAt(amount, currency || SK.profit.BASE, m.fx, SK.settings.normalize(m.team || {}).fxOverride, at, now);
  return r === null ? null : Math.round(r * 100) / 100;
}

/* A lot's Spent while it is auto: its tickets at their own prices (else the
 * lot's), or the lot's price × tickets, at the rate of the day it was bought
 * (as schema.sql filled the lots there were). p = { price, currency, qty,
 * boughtOn }; tickets = [{ price, currency }]. null: no price, or no rate. */
export function autoSpentOf(m, p, tickets, now = Date.now()) {
  const own = tickets || [];
  if (own.length) {
    let sum = 0, priced = 0;
    for (const t of own) {
      const mine = Number(t.price) > 0;
      const price = mine ? Number(t.price) : Number(p.price);
      if (!(price > 0)) continue;
      const lek = lekOn(m, price, mine ? t.currency || 'ALL' : p.currency, p.boughtOn, now);
      if (lek === null) return null;
      sum += lek;
      priced++;
    }
    return priced ? Math.round(sum * 100) / 100 : null;
  }
  return Number(p.price) > 0 && Number(p.qty) > 0 ? lekOn(m, Number(p.price) * Number(p.qty), p.currency, p.boughtOn, now) : null;
}

function buyOf(m, r, ev, sectorId, listing) {
  if (!ev) return null;
  const summary = ((m.scanMeta[ev.key] || {})[String(sectorId)] || {}).summary;
  const priceList = ((m.sectorPrices || {})[ev.key] || {})[String(sectorId)] || null;
  return SK.profit.buyPriceOf({ site: ev.site, request: r || {}, listing: listing || {}, event: ev, sector: sectorOf(ev, sectorId), summary, priceList });
}

/* Money → Spent by seller (plan 2.6): what your lots cost in lek, per
 * seller (Bought on), over the lots bought on or after `from` ('YYYY-MM-DD';
 * '' = all). A lot's Spent, else its price × tickets at the rate of its day.
 * Sold for someone else (SK.whose): only your share of a lot counts (its
 * tickets that are not marked as someone else's); a lot a teammate holds
 * for you (p.held, buildView's held.purchases) counts your tickets of it.
 * -> [{ seller, label, lek, lots, tickets, noLek }], most spent first */
export function spentBySeller(m, purchases, from = '', me = '') {
  const W = SK.whose;
  const ticketsOf = {};
  for (const t of [...Object.values((m && m.tickets) || {}), ...Object.values((m && m.heldTickets) || {})]) (ticketsOf[t.purchaseId] = ticketsOf[t.purchaseId] || []).push(t);
  /* your share of a lot: its tickets that are yours (for a held lot: the ones held for you) */
  const shareOf = p => {
    const key = p.held ? String(me) : '';
    const ts = ticketsOf[p.id] || [];
    if (!ts.length) return W.keyOf(W.whoOf(p)) === key ? 1 : 0;
    const whole = p.held ? Math.max(Number(p.qty) || 0, ts.length) : ts.length;
    return ts.filter(t => W.keyOf(W.whoOfTicket(t, p)) === key).length / whole;
  };
  const out = {};
  for (const p of purchases || []) {
    if (from && String(p.boughtOn || '') < from) continue;
    const f = shareOf(p);
    if (!(f > 0)) continue;
    const k = p.boughtFrom || '';
    const row = out[k] = out[k] || { seller: k, label: SK.events.sellerLabel(k) || 'Not said', lek: 0, lots: 0, tickets: 0, noLek: 0 };
    const spent = Number(p.spentAll) > 0 ? Number(p.spentAll)
      : Number(p.price) > 0 ? lekOn(m, Number(p.price) * (Number(p.qty) || 0), p.currency, p.boughtOn) : null;
    row.lots++;
    row.tickets += Math.round((Number(p.qty) || 0) * f);
    if (spent === null) row.noLek++; else row.lek = Math.round((row.lek + spent * f) * 100) / 100;
  }
  return Object.values(out).sort((a, b) => b.lek - a.lek || (a.seller ? 0 : 1) - (b.seller ? 0 : 1) || a.label.localeCompare(b.label));
}

/* the currency a site sells in, for a price typed with nothing else to go by */
const SITE_CURRENCY = { ebileta: 'ALL', 'ebileta-ks': 'EUR', efinity: 'RSD', posttick: 'EUR' };
export const siteCurrencyOf = site => SITE_CURRENCY[site] || 'ALL';

/* the currency one event sells in: Posttick's each say their own (the sign the
 * extension read off the event page: € in Tirana, $ in Istanbul), the other
 * sites one for all their events */
export function eventCurrencyOf(ev) {
  /* the face-value currency typed on the event (New event, Edit event): a new
   * lot's currency, when lots can be in it; one with no ticket site, else lek */
  if (ev && SK.profit.CURRENCIES.includes(ev.faceCurrency)) return ev.faceCurrency;
  if (ev && !ev.site) return 'ALL';
  if (ev && ev.site === 'posttick') return SK.profit.currencyOf(ev.extra && ev.extra.currency) || SITE_CURRENCY.posttick;
  return siteCurrencyOf(ev && ev.site);
}

/* A sector's ticket price, for the price list and a new purchase: the one the
 * team typed, else the site's (Posttick's categories, eFinity's sector price,
 * the range an eBileta scan read), else what you last paid there.
 * 'learned': a price-list row filled from what a lot cost (afterPurchase), not a face value.
 * -> { amount, currency, source: 'list' | 'learned' | 'site' | 'paid', range, site (learned only:
 *    the site's own price, or null) } or null */
export function sectorPriceOf(m, ev, sec, purchases) {
  const typed = ((m.sectorPrices || {})[ev.key] || {})[String(sec.id)];
  const summary = (((m.scanMeta || {})[ev.key] || {})[String(sec.id)] || {}).summary;
  const read = SK.profit.buyPriceOf({ site: ev.site, event: ev, sector: sec, summary });
  const site = read ? { amount: read.amount, currency: read.currency, source: 'site', range: read.range || null } : null;
  /* a learned row is what a lot cost: the site's own price rides beside it, the face value (SK.score.faceOfPrice) */
  if (typed && typed.amount > 0) {
    return typed.source === 'learned'
      ? { amount: typed.amount, currency: typed.currency, source: 'learned', range: null, site }
      : { amount: typed.amount, currency: typed.currency, source: 'list', range: null };
  }
  if (site) return site;
  const paid = (purchases || []).filter(p => p.eventKey === ev.key && String(p.sectorId) === String(sec.id) && p.price > 0)
    .sort((a, b) => String(b.boughtOn).localeCompare(String(a.boughtOn)))[0];
  return paid ? { amount: paid.price, currency: paid.currency, source: 'paid', range: null } : null;
}

/* a listing's profit at today's rate: nothing of it is settled yet (live).
 * A buy price from lots carries what a ticket of them cost in lek (lek):
 * that is its cost, whatever today's rate. */
function moneyOf(m, listing, buy, now) {
  const at = ratesAt(m, now, now);
  const cost = buy && Number(buy.lek) > 0 ? { amount: Number(buy.lek), currency: SK.profit.BASE } : buy;
  return Object.assign(SK.profit.profitOf(listing, cost, at.rates), {
    rateDay: at.day, manualRates: at.manual,
    listing: {
      id: listing.id, price: listing.price, payout: listing.payout, tickets: listing.tickets, currency: listing.currency,
      status: listing.status, performance: listing.performance, seenAt: listing.seenAt
    }
  });
}

/* One request's or listing's minimum profit (SK.profit.minState), as the
 * extension's background.js minStateOf works it out. x = { l, r, buy, money, sales, ev } */
export function minStateOf(m, x, now = Date.now()) {
  const P = SK.profit;
  const mins = m.minProfits || {};
  const { l, r, buy, money } = x;
  const at = ratesAt(m, now, now);
  const has = (o, k) => (o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null);
  let costL = money && Number.isFinite(money.costL) ? money.costL : null;
  if (costL === null && buy && Number(buy.lek) > 0) costL = Number(buy.lek);
  if (costL === null && buy && Number(buy.amount) > 0) {
    const rate = P.rateOf(at.rates, buy.currency || P.BASE);
    if (rate) costL = Number(buy.amount) * rate;
  }
  const sold = (x.sales || []).filter(s => Number(s.tickets) > 0 && s.money && Number.isFinite(s.money.payoutL))
    .map(s => ({ tickets: Number(s.tickets), payoutL: s.money.payoutL }));
  return P.minState({
    listing: l ? has(mins.listing, String(l.id)) : null,
    request: r ? has(mins.request, String(r.id)) : null,
    costL,
    price: l ? l.price : null, currency: l ? l.currency : '', market: l ? l.market : 'viagogo',
    left: l ? l.tickets : (r ? r.qty : 0), sold,
    ratio: money && money.ratio, sellRate: l ? P.rateOf(at.rates, l.currency) : null,
    status: l ? l.status : '',
    over: SK.stages.eventOver(x.ev, l ? l.when : '', now)
  });
}

function listingState(l, request, event) {
  if (request && request.bought && !request.done) return 'bought';
  if (l.track === 'off') return 'ignored';
  if (request && !request.done) return 'tracked';
  if (request) return 'done';
  return event ? 'linkable' : 'untracked';
}

/* Sales by where their money stands: sold -> awaiting payout -> paid out ->
 * (to pass on) -> done (core/stages.js MONEY), each with its sales, tickets
 * and payout in lek (settled once done, else at today's rate; noLek: sales
 * with none). sales: buildView's, with their stage. A sale sold for someone
 * else (s.part, SK.whose) counts your share; theirs goes in others. */
export function pipelineOf(sales) {
  const out = Object.fromEntries(SK.stages.MONEY.map(k => [k, { key: k, sales: 0, tickets: 0, lek: 0, noLek: 0, others: { sales: 0, tickets: 0, lek: 0 } }]));
  for (const s of sales || []) {
    const p = out[s.stage];
    if (!p) continue;
    const part = s.part && s.part.parts && s.part.parts.length ? s.part : null;
    const f = part ? part.own : 1;
    const pay = s.money && Number.isFinite(s.money.payoutL) ? s.money.payoutL : null;
    if (part) {
      p.others.sales++;
      p.others.tickets += part.total - part.ownUnits;
      if (pay !== null) p.others.lek += pay * (1 - f);
    }
    if (!(f > 0)) continue;
    p.sales++;
    p.tickets += part ? part.ownUnits : Number(s.tickets) || 0;
    if (pay !== null) p.lek += pay * f; else p.noLek++;
  }
  return out;
}

/* THE DOUBLE-SALE ALARM, the highest there is: a ticket sold (or maybe
 * sold) still on another active listing. The very rule a PC sends it by
 * every minute (the extension's core/ticketalerts.js takeOff, copied here),
 * worked out from the same rows, so phone and PC list the same tickets.
 * -> { items: [one per ticket and listing], groups: [one per listing to fix,
 *      with its message], tickets: how many tickets are at risk } */
export function vitalOf(m, me, now = Date.now()) {
  const T = SK.ticketAlerts;
  const items = T.takeOff(ticketsX(m, me, now));
  const groups = T.toFix(items).map(g => Object.assign(g, { message: T.message('takeOff', g.items) }));
  return { items, groups, tickets: new Set(items.map(a => a.ticket.id)).size };
}

/* everyone's name, by user id */
export const namesOf = m => Object.fromEntries(Object.entries((m && m.profiles) || {}).map(([u, p]) => [u, (p && p.displayName) || 'someone']));
/* the team's names now, for "for Ana" (someone no longer on it: a former
 * teammate, SK.whose.labelOf), as the extension's background.js teamNames */
export function teamNamesOf(m) {
  const ids = ((m && m.members) || []).length ? m.members.map(x => x.userId) : Object.keys((m && m.profiles) || {});
  return Object.fromEntries(ids.map(u => [u, ((m.profiles || {})[u] || {}).displayName || 'someone']));
}
/* the money passed on, each handover with the items it covers */
export function handoversOf(m) {
  const items = {};
  for (const i of (m && m.handoverItems) || []) (items[i.handoverId] = items[i.handoverId] || []).push(i);
  return Object.values((m && m.handovers) || {}).map(h => Object.assign({}, h, { items: items[h.id] || [] }));
}

/* Your tickets and what holds or sold them, with what teammates share with
 * you put in (SK.ticketAlerts.withShared), as core/ticketalerts.js takes
 * them: the very rows a PC works its alarm out from */
export function ticketsX(m, me, now = Date.now()) {
  return SK.ticketAlerts.withShared({
    purchases: m.purchases || {}, tickets: m.tickets || {}, links: m.ticketLinks || [], listings: m.listings || {},
    sales: m.sales || {}, reservations: m.reservations || {}, events: m.events || {}, shares: m.shares || {},
    names: namesOf(m), me, now, shared: sharedOf(m)
  });
}

/* -> everything the screens need, for the signed-in person `me` */
/* What's new (the extension's docs/plans/whats-new-and-notes.md §5): the
 * team's versions of both products and this app's own changelog, with the
 * shared notes fixed in each */
export function whatsNewOf(m, bundled) {
  const name = uid => ((m.profiles || {})[uid] || {}).displayName || '';
  const notes = Object.values(m.notes || {}).map(n => ({ kind: n.kind, text: n.text, status: n.status, fixedIn: n.fixedIn, by: name(n.userId) }));
  return SK.whatsnew.listOf({ rows: Object.values(m.changelog || {}), bundled: [bundled || appChangelog], notes });
}

/* ---------------- Price watch (the extension's docs/plans/price-watch.md) --
 * Yours only: your price watch PC, your listings' latest comparisons
 * (m.priceCmp, by listing) and your price updates (m.priceJobs). The app
 * reads them; a press goes through request_price_update (lib/actions.js). */

/* your active viagogo listings on an event, with tickets and a price (as bg/pricewatch.js listingsOn) */
export function pwListingsOn(m, ev, me) {
  if (!ev) return [];
  const ids = new Set(SK.events.vgIdsOf(ev));
  return Object.values(m.listings || {}).filter(l => l && l.userId === me && (l.market || 'viagogo') === 'viagogo'
    && SK.viagogo.listingStatus(l.status) === 'active' && Number(l.tickets) > 0 && Number(l.price) > 0
    && (l.eventKey === ev.key || (l.vgEventId && ids.has(String(l.vgEventId)))));
}
function pwTeamListingsOn(m, ev, uid) {
  if (!ev) return 0;
  const ids = new Set(SK.events.vgIdsOf(ev));
  return Object.values(m.teamPrices || {}).filter(t => t && t.userId === uid && (t.market || 'viagogo') === 'viagogo'
    && SK.viagogo.listingStatus(t.status) === 'active' && Number(t.tickets) > 0
    && (t.eventKey === ev.key || (t.vgEventId && ids.has(String(t.vgEventId))))).length;
}

/* -> { settings, device: { id, name, online, since } | null, pcs: your PCs, jobs: newest first } */
function priceWatchView(m, me, settings, now) {
  const pw = SK.pricewatch.settingsOf(settings);
  const mine = (m.devices || []).filter(d => d && d.userId === me);
  const d = pw.device ? (m.devices || []).find(x => x && x.id === pw.device) : null;
  return {
    settings: pw,
    device: pw.device ? { id: pw.device, name: d ? d.name || 'unnamed PC' : 'a PC no longer listed', online: !!d && now - d.lastSeen < ONLINE_MS, since: d ? d.lastSeen : 0 } : null,
    pcs: mine.map(x => ({ id: x.id, name: x.name || 'unnamed PC', online: now - x.lastSeen < ONLINE_MS, lastSeen: x.lastSeen }))
      .sort((a, b) => b.lastSeen - a.lastSeen),
    jobs: Object.values(m.priceJobs || {}).filter(j => j && j.user_id === me).sort((a, b) => b.id - a.id)
  };
}

/* ---------------- Sync listings (the extension's core/listingsync.js) --
 * Yours only: the PC the Inventory tab's Sync listings asks (your Listings
 * sync PC, else your Price watch PC), your PCs to pick from, and where the
 * button stands. The app reads the jobs (m.listSyncs); a press goes through
 * request_listing_sync (lib/actions.js).
 * -> { settings, pc, pcs, open, last, can, why, waitMs, button, lastLine } */
export function listingSyncView(m, me, settings, now) {
  const LS = SK.listingSync;
  const s = LS.stateOf({ cfg: settings, devices: m.devices || [], jobs: m.listSyncs || {}, me, now });
  const pcs = (m.devices || []).filter(d => d && d.userId === me)
    .map(x => ({ id: x.id, name: x.name || 'unnamed PC', online: now - x.lastSeen < ONLINE_MS, lastSeen: x.lastSeen }))
    .sort((a, b) => b.lastSeen - a.lastSeen);
  return {
    settings: LS.settingsOf(settings.listingSync), pc: s.pc, pcs, open: s.open, last: s.last,
    can: s.can, why: s.why, waitMs: s.waitMs, button: LS.buttonText(s, now), lastLine: LS.lastLine(s.last)
  };
}

/* one event's Price watch: the box, its line, your listings and their comparisons, its jobs */
function pwEventOf(m, ev, me, settings, all, now) {
  if (!ev.vgEventIds || !ev.vgEventIds.length) return null;
  const PW = SK.pricewatch;
  const box = (ev.features && ev.features.mine && ev.features.mine.priceWatch) || { ticked: false, state: 'cannot', text: '' };
  const numbers = (ev.features && ev.features.numbers) || {};
  const every = PW.everyOf(numbers, settings);
  const listings = pwListingsOn(m, m.events[ev.key], me).map(l => {
    const cmp = (m.priceCmp || {})[l.id] || null;
    const job = all.jobs.find(j => String(j.listing_id) === String(l.id)) || null;
    return {
      id: l.id, section: l.section, price: l.price, currency: l.currency, tickets: l.tickets, cmp, job,
      button: cmp && PW.canUpdate(cmp, all.settings.maxDrop) && !(job && (job.status === 'queued' || job.status === 'running') && String(job.comparison_id) === String(cmp.id))
        ? PW.buttonLabel(cmp) : ''
    };
  });
  const last = Math.max(0, ...listings.map(l => (l.cmp ? Date.parse(l.cmp.at) || 0 : 0)));
  const running = box.ticked && box.state === 'running';
  const line = !box.ticked ? '' : running || box.state === 'waiting'
    ? PW.statusLine({ listings, device: all.device, next: running && last ? last + every * 60000 : null })
    : `Price watch · ${box.text}`;
  return {
    ticked: !!box.ticked, state: box.state, text: box.text || '', every, own: !!numbers.priceWatchMin, line, listings,
    jobs: all.jobs.filter(j => j.event_key === ev.key), lastAt: last
  };
}

/* A Competitor ahead alert's Update button (the extension's T8, T9): the
 * comparison it was sent for, while it is the listing's latest, within your
 * max drop and no update of it is under way.
 * -> { cmpId, state: 'ready' | 'stale' | 'over' | 'running' | 'done' | 'failed' | 'none', label, note } */
export function priceButtonOf(m, a, settings) {
  const PW = SK.pricewatch;
  const id = a && a.data ? a.data.comparisonId : null;
  if (!id) return { cmpId: null, state: 'none', label: '', note: '' };
  const listing = String((a.data && a.data.listingId) || '');
  const latest = listing ? (m.priceCmp || {})[listing] : Object.values(m.priceCmp || {}).find(c => String(c.id) === String(id));
  const job = Object.values(m.priceJobs || {}).filter(j => String(j.comparison_id) === String(id)).sort((x, y) => y.id - x.id)[0] || null;
  if (job && (job.status === 'queued' || job.status === 'running')) return { cmpId: id, state: 'running', label: 'Updating…', note: `${PW.cash(Number(job.from_price), job.currency)} → ${PW.cash(Number(job.to_price), job.currency)}` };
  if (job && job.status === 'done') return { cmpId: id, state: 'done', label: 'Updated', note: `now ${PW.cash(Number(job.to_price), job.currency)}` };
  if (job && job.status === 'failed') return { cmpId: id, state: 'failed', label: 'Update failed', note: PW.reasonText(job.reason) };
  if (!latest || String(latest.id) !== String(id)) return { cmpId: id, state: 'stale', label: 'Out of date', note: 'a newer comparison came since' };
  if (!(Number(latest.suggest) > 0)) return { cmpId: id, state: 'none', label: '', note: '' };
  if (!PW.canUpdate(latest, PW.settingsOf(settings).maxDrop)) return { cmpId: id, state: 'over', label: '', note: 'over your max drop: change it by hand' };
  return { cmpId: id, state: 'ready', label: PW.buttonLabel(latest), note: '' };
}

export function buildView(m, me, opts = {}) {
  const now = opts.now || Date.now();
  const scans = opts.scans || {};
  const hidden = opts.hidden || {};                   // request ids waiting for their delete (undo window)
  const hiddenListings = opts.hiddenListings || {};   // listing ids waiting for theirs
  const hiddenDeposits = opts.hiddenDeposits || {};   // deposit ids waiting for theirs
  const settings = settingsFor(m, me, opts.deviceSettings);
  const archived = new Set(settings.archivedEvents);
  const onTop = new Set(settings.pinnedEvents);
  const ownerName = uid => (m.profiles[uid] || {}).displayName || 'someone';
  const allRequests = Object.values(m.requests).filter(r => !hidden[r.id]);
  const accounts = Object.values(m.accounts || {}).filter(a => a.userId === me).sort((a, b) => a.email.localeCompare(b.email));
  const purchases = Object.values(m.purchases || {}).filter(p => p.userId === me);
  /* your tickets (one per PDF page) and the listings they are on */
  const tickets = Object.values(m.tickets || {}).filter(t => t.userId === me);
  const ticketLinks = (m.ticketLinks || []).filter(k => k.userId === me);

  /* When each event is (core/stages.js eventTimes, as a PC works it out):
   * its date and title together; else the date viagogo gives on the first
   * listing or sale of yours linked to it. */
  const dated = [...Object.values(m.listings), ...Object.values(m.sales || {})];
  const timeOf = SK.stages.eventTimes(Object.values(m.events), dated, me, now);
  /* that listing's time and venue, for the event's info */
  const vgWhen = {};
  for (const x of dated) {
    if (!x.eventKey || x.userId !== me || vgWhen[x.eventKey] || eventTime(x.when, now) === null) continue;
    vgWhen[x.eventKey] = { time: SK.util.splitEventTitle(x.when).time, venue: String(x.venue || '').trim() };
  }
  /* a title with no date (eFinity's "Senidah Cair") takes the listing's time and venue too */
  const infoOf = ev => {
    const info = SK.util.eventInfo(ev);
    const w = !info.date && vgWhen[ev.key];
    return w ? Object.assign({}, info, { time: info.time || w.time, venue: info.venue || w.venue }) : info;
  };
  const evTime = key => (timeOf[key] === undefined ? null : timeOf[key]);

  const teamPricesAt = (eventKey, sectorId) => Object.values(m.teamPrices)
    .filter(t => t.userId !== me && t.eventKey === eventKey && String(t.sectorId) === String(sectorId) && ACTIVE_LISTING.test(t.status || 'active'))
    .map(t => ({ userId: t.userId, owner: ownerName(t.userId), price: t.price, currency: t.currency, tickets: t.tickets, seenAt: t.seenAt,
      /* viagogo's, or a StubHub listing a PC read (docs/plans/stubhub.md phase 4, F8): the line says StubHub */
      market: t.market || 'viagogo', section: t.section, row: t.row }));

  const requests = allRequests.filter(r => r.userId === me).map(r => {
    const ev = m.events[r.eventKey];
    const e = evalOf(m, r, scans);
    /* BOUGHT stands over the scan's status; the scan itself is kept */
    const status = SK.rules.shownStatus(r, e.status);
    const sector = sectorOf(ev, r.sec);
    const listing = r.listing ? m.listings[r.listing] : null;
    const buy = buyOf(m, r, ev, r.sec, listing);
    return Object.assign({}, r, {
      buy,
      profit: listing ? moneyOf(m, listing, buy, now) : null,
      teamPrices: teamPricesAt(r.eventKey, r.sec),
      code: codeOf(m, r),
      sectorName: sector ? sector.name : String(r.sec),
      priceTag: priceTagOf(m, r),
      status, options: e.options, free: e.free, scanNote: e.note, preview: !!e.preview,
      tone: tone(status),
      scannedAt: ((m.scanMeta[r.eventKey] || {})[r.sec] || {}).at || 0,
      pendingGone: !!(m.state[r.id] || {}).pendingGone,
      muffled: muffled(m, r),
      /* tickets bought for it so far, over every account */
      purchased: purchases.filter(p => p.requestId === r.id).reduce((n, p) => n + p.qty, 0),
      eventNum: ev ? ev.num : 0,
      eventTitle: ev ? SK.util.eventInfo(ev).name || ev.key : r.eventKey,
      time: ev ? evTime(ev.key) : null,
      listingUrl: r.listing ? SK.util.viagogoUrl(r.listing) : '',
      sectorUrl: sectorUrlOf(ev, sector)
    });
  }).sort((a, b) => byNearest(now)(a, b) || a.eventNum - b.eventNum || requestOrder(settings.listSort)(a, b));

  /* every update shared in a PC's Updates section is required 10 minutes later:
   * a PC on an older version is refused by the database and does nothing
   * (core/update.js). Its version is the one it last said it runs. */
  const shared = (m.team || {}).update || null;
  const required = SK.update.requiredFrom(shared) ? { version: shared.version, url: shared.url, from: SK.update.requiredFrom(shared) } : null;
  /* scanWhy: why it can't run listing scans now ('' it can, SK.listScan.PC_WHY);
   * assigned: the events it is picked to scan (the extension's
   * docs/plans/scan-devices.md P22) */
  const pickedFor = SK.listScan.assignedCounts(m.events);
  const devices = m.devices.map(d => ({
    id: d.id, name: d.name || 'unnamed PC', owner: ownerName(d.userId), lastSeen: d.lastSeen,
    online: now - d.lastSeen < ONLINE_MS, version: d.version || '',
    blocked: SK.update.blocks(shared, d.version || '', now),
    scanWhy: SK.listScan.canScan(d, 'viagogo', now).why, assigned: pickedFor[d.id] || 0
  })).sort((a, b) => b.lastSeen - a.lastSeen);
  const deviceName = id => ((devices.find(d => d.id === id) || {}).name) || 'another PC';

  const E = SK.events;
  /* Features per event (core/features.js, as the extension's buildState):
   * the team's ticks, read once. Whose box runs goes by each person's own
   * settings (an archived event pauses theirs; In my summary needs Daily). */
  const F = SK.features;
  const ticks = m.eventFeatures || {};
  const settingsOf = {};
  const theirs = uid => (settingsOf[uid] = settingsOf[uid] || (uid === me ? settings : settingsFor(m, uid)));
  const fctx = {
    team: m.team || {}, now,
    requested: new Set(Object.values(m.requests).filter(r => !r.done && !muffled(m, r)).map(r => r.eventKey)),
    archivedOf: (uid, key) => theirs(uid).archivedEvents.includes(key),
    summaryDaily: uid => theirs(uid).summaryMode === 'daily',
    /* Price watch (the extension's docs/plans/price-watch.md T2): whose
     * price watch PC, and their active viagogo listings on the event (yours
     * from your listings, a teammate's from the team's prices) */
    pricePcOf: uid => SK.pricewatch.settingsOf(theirs(uid)).device,
    vgListingsOf: (uid, key) => (uid === me ? pwListingsOn(m, m.events[key], me).length : pwTeamListingsOn(m, m.events[key], uid))
  };
  const watched = new Set(F.sweptKeys(ticks, m.events, fctx));
  const events = Object.values(m.events).map(ev => {
    const site = SK.site(ev.site);
    const at = E.startsAt(ev);
    const all = allRequests.filter(r => r.eventKey === ev.key);
    const mine = requests.filter(r => r.eventKey === ev.key);
    const metas = Object.values(m.scanMeta[ev.key] || {});
    const newest = metas.reduce((a, b) => (!a || b.at > a.at ? b : a), null);
    const lease = m.leases['scan:' + ev.key];
    const wanted = {};
    /* bought tickets are held, not wanted: they compete for no seat */
    for (const r of all) if (!r.done && !r.bought) wanted[r.sec] = (wanted[r.sec] || 0) + Number(r.qty || 0);
    return {
      key: ev.key, num: ev.num || 0, site: ev.site, siteLabel: site ? site.label : (ev.site || E.kindLabel(ev.kind)),
      siteId: ev.siteId, title: ev.title || ev.key, date: ev.date || '', time: evTime(ev.key), url: eventUrlOf(ev),
      info: infoOf(ev),
      /* 2026-12-04 (core/events.js, as the popup's state): an event made with
       * New event has no site; both kinds carry type, venue, local day and
       * time, status and links */
      hasSite: !!ev.site, kind: ev.kind || 'other', kindLabel: E.kindLabel(ev.kind), details: ev.details || {}, titleAuto: !!ev.titleAuto,
      status: ev.status || 'scheduled', statusLabel: E.statusLabel(ev.status), venueId: ev.venueId || null, venue: ev.venue || null,
      startsOn: ev.startsOn || '', startsTime: ev.startsTime || '', startsAt: at ? at.at : 0, tba: !!(at && at.tba),
      whenText: ev.startsOn ? E.whenText(ev) : '', over: !!(ev.startsOn && E.isOver(ev, undefined, now)),
      links: E.linksOf(ev).map(l => Object.assign({}, l, { href: E.linkUrl(l) })),
      ticketUrl: ev.ticketUrl || '', faceCurrency: ev.faceCurrency || '', notes: ev.notes || '',
      /* the team's Passed pin (listing-score.md 7); lane and laneLabel come below */
      stagePin: ev.stagePin || null, pinnedOver: ev.pinnedOver || null,
      /* what the form would warn about (no viagogo link…), on hand-made events */
      warnings: ev.site ? [] : E.check(Object.assign(E.formOf(ev), { links: E.linksOf(ev) }), { events: m.events, venues: m.venues, key: ev.key, now }).warnings,
      search: E.searchText(ev),
      /* phase 3: the hand-made events someone said this site event is not (Keep apart) */
      apart: E.apartOf(ev),
      archived: archived.has(ev.key),
      /* pinned by you to the top of your Now list (not the team's stage pin, ev.pinned) */
      onTop: onTop.has(ev.key), currency: currencyOf(ev), cats: ev.cats || {},
      canPrices: !!(site && site.can.prices),
      autoEvery: autoMinutesOf(ev, m.team),
      sectors: (ev.sectors || []).map(sec => {
        const meta = (m.scanMeta[ev.key] || {})[sec.id];
        return {
          id: String(sec.id), code: sec.code, name: sec.name, meta: sec.meta || {},
          url: sectorUrlOf(ev, sec),
          summary: meta ? Object.assign({}, meta.summary, { at: meta.at }) : null,
          wanted: wanted[String(sec.id)] || 0,
          price: sectorPriceOf(m, ev, sec, purchases)
        };
      }),
      /* your boxes, who else has each on, and the event's "Features: …" line */
      features: F.viewOf(ticks, ev, me, fctx, ownerName),
      /* one of your events: an open request of yours, or any box of yours ticked */
      yours: mine.some(r => !r.done) || F.anyTicked(F.rowOf(ticks, me, ev.key)),
      /* someone's Watch seats sweeps it; how often every on-sale sector is read (0 = never) */
      watched: watched.has(ev.key),
      sweepEvery: F.sweepMinutes(ev, m.team, watched.has(ev.key)),
      open: mine.filter(r => !r.done).length,
      total: mine.length,
      teamOpen: all.filter(r => !r.done).length,
      otherOwners: [...new Set(all.filter(r => !r.done && r.userId !== me).map(r => ownerName(r.userId)))],
      worst: SK.rules.worst(mine.filter(r => !r.done).map(r => r.status)),
      lastScanAt: newest ? newest.at : 0,
      lastScanBy: newest ? newest.by : '',
      scanner: lease && lease.expiresAt > now ? deviceName(lease.deviceId) : '',
      health: m.health[ev.key] || null,
      buyLimit: (settings.eventBuyLimits || {})[ev.key] || null,
      siteBuyLimit: (settings.buyLimits || {})[ev.site] || null,
      buys: buysOf(accounts, purchases, ev.key, buyLimitOf(ev, settings)),
      /* what the team keeps for viagogo on the event (events.extra.viagogo):
         the sections it remembered, and its price per section (listing-score.md 15.3) */
      vgSectors: ((ev.extra || {}).viagogo || {}).sectors || null,
      vgFaces: ((ev.extra || {}).viagogo || {}).faces || null,
      priceCurrency: eventCurrencyOf(ev),
      /* the section names that apply to it (core/names.js): its venue's and
       * its own; filled in below, once its sectors are in */
      names: ev.names || []
    };
  }).sort((a, b) => byNearest(now)(a, b) || a.num - b.num);
  for (const ev of events) ev.tone = tone(ev.worst);
  /* "3 viagogo names not mapped" (the Sectors tab maps them): from the list
   * alone, which holds every name a stored scan saw; none on an event that is over */
  for (const ev of events) {
    ev.namesToMap = ev.names.length && !ev.over ? SK.names.checkOf(ev, null).counts : { viagogo: 0, stubhub: 0 };
    ev.namesWarning = SK.names.warningOf(ev.namesToMap);
  }

  /* the team's last sales from viagogo's "just sold" toast, newest first. An
   * event's are the ones matched to it when saved, or sold from the viagogo
   * event one of your listings for it is on. */
  const vgIdsOf = {};
  for (const l of Object.values(m.listings)) if (l.eventKey && l.vgEventId) (vgIdsOf[l.eventKey] = vgIdsOf[l.eventKey] || new Set()).add(l.vgEventId);
  const lastSales = Object.values(m.lastSales || {}).map(s => {
    const ev = s.eventKey ? m.events[s.eventKey] : null;
    const sec = ev && s.sectorId ? sectorOf(ev, s.sectorId) : null;
    /* its event's name and day (the lists show "Max Amini · Sat 26 Sep") */
    const info = ev ? SK.util.eventInfo(ev) : null;
    return Object.assign({}, s, {
      eventNum: ev ? ev.num : null, eventTitle: info ? info.name : '', eventDate: info ? info.date || '' : '', code: sec ? sec.code : ''
    });
  }).sort((a, b) => b.firstSeen - a.firstSeen);
  /* the viagogo event each tracked one is sold on, for its Sell button: its
   * first viagogo link (phase 2, plan 2.7: a link pairs exactly); an event
   * with no link, the one most of the team's listings, sales and last sales
   * for it point at */
  const vgVotes = {};
  const vote = (eventKey, id) => {
    const v = String(id || '').replace(/\D/g, '');
    if (!eventKey || !v) return;
    const t = (vgVotes[eventKey] = vgVotes[eventKey] || {});
    t[v] = (t[v] || 0) + 1;
  };
  for (const l of Object.values(m.listings)) vote(l.eventKey, l.vgEventId);
  for (const l of Object.values(m.teamPrices || {})) vote(l.eventKey, l.vgEventId);
  for (const s of Object.values(m.sales || {})) vote(s.eventKey, s.vgEventId);
  for (const s of Object.values(m.lastSales || {})) vote(s.eventKey, s.vgEventId);

  for (const ev of events) {
    ev.vgEventIds = SK.events.vgIdsOf(ev);
    const ids = new Set([...(vgIdsOf[ev.key] || []), ...ev.vgEventIds]);
    ev.lastSales = lastSales.filter(s => s.eventKey === ev.key || (s.vgEventId && ids.has(s.vgEventId)));
    const votes = Object.entries(vgVotes[ev.key] || {}).sort((a, b) => b[1] - a[1]);
    ev.vgEventId = ev.vgEventIds.length ? ev.vgEventIds[0] : votes.length ? votes[0][0] : '';
    ev.sellUrl = ev.vgEventId ? SK.lastSales.sellUrl(ev.vgEventId) : '';
    /* the StubHub event it links (docs/plans/stubhub.md phase 2): StubHub's own Sell page */
    ev.shEventId = SK.events.shIdsOf(ev)[0] || '';
    ev.shSellUrl = ev.shEventId ? SK.stubhub.sellUrl(ev.shEventId) : '';
  }
  /* Price watch, yours: per event (its block on the Event page) and overall (Settings, Inbox) */
  const priceWatch = priceWatchView(m, me, settings, now);
  for (const ev of events) ev.priceWatch = pwEventOf(m, ev, me, settings, priceWatch, now);

  /* Features: "Not scanned lately": your running Scan reminders whose
   * viagogo or StubHub event has no stored scan in 3 hours (the newest of the
   * team's stored scans, m.vgScans: the last 7 days, keyed by
   * F.latestKey; the extension's docs/plans/stubhub.md phase 5), and what
   * the team's sweeps cost (the events with an open request, and the ones someone watches) */
  const vgLatest = {};
  for (const x of Object.values(m.vgScans || {})) {
    const id = String(x.eventId || '');
    if (!id) continue;
    const k = F.latestKey(x.market === 'stubhub' ? 'stubhub' : 'viagogo', id);
    if (!vgLatest[k] || x.at > vgLatest[k].at) vgLatest[k] = { at: x.at, by: x.by || '' };
  }
  const stale = [];
  for (const ev of Object.values(m.events)) {
    if (!F.running(ticks, ev, 'vgStale', fctx).includes(me)) continue;
    for (const row of F.staleOf(ev, vgLatest, now)) {
      const link = E.linksOf(ev).find(l => l.market === row.market && String(l.id) === row.vgEventId);
      stale.push(Object.assign({ eventKey: ev.key, num: ev.num || 0, text: F.staleRowText(ev, row, now),
        url: E.linkUrl(link || { market: row.market, id: row.vgEventId }) }, row));
    }
  }
  stale.sort((a, b) => a.at - b.at || a.num - b.num);
  const sweeps = {};
  for (const r of Object.values(m.requests)) {
    const ev = m.events[r.eventKey];
    if (r.done || !ev || sweeps[ev.key]) continue;
    const mins = F.sweepMinutes(ev, m.team, watched.has(ev.key));
    if (mins > 0) sweeps[ev.key] = mins;
  }
  for (const key of watched) {
    if (sweeps[key] || !m.events[key]) continue;
    const mins = F.sweepMinutes(m.events[key], m.team, true);
    if (mins > 0) sweeps[key] = mins;
  }
  const sweepLoad = F.loadOf(m.events, sweeps);

  /* Sold for someone else (SK.whose; the extension's docs/plans/selling-for-others.md):
   * whose each sale's and listing's tickets are, by the very rule a PC
   * works it out (background.js partsOf: your rows, and what teammates share
   * with you), and the money passed on (handovers: yours, and to you) */
  const W = SK.whose;
  const tagNames = teamNamesOf(m);
  const handovers = handoversOf(m);
  const handed = W.coverOf(handovers);
  const ownListingRows = Object.values(m.listings).filter(l => l.userId === me && !hiddenListings[l.id]);
  const ownSaleRows = Object.values(m.sales || {}).filter(s => s.userId === me);
  const whoseX = {
    purchases: purchases.concat(Object.values(m.sharedLots || {})),
    tickets: tickets.concat(Object.values(m.sharedTickets || {})),
    links: ticketLinks.concat(m.sharedLinks || []),
    listings: ownListingRows.concat(Object.values(m.sharedListings || {})),
    sales: ownSaleRows.concat(Object.values(m.sharedSales || {})),
    reservations: Object.values(m.reservations || {}).filter(r => r.userId === me).concat(Object.values(m.sharedReservations || {}))
  };
  const alloc = W.allocate(whoseX);
  const parts = W.partsAll(whoseX);

  const listings = ownListingRows.map(l => {
    const r = allRequests.find(x => x.userId === me && x.listing === l.id) || null;
    const ev = m.events[r ? r.eventKey : l.eventKey] || null;
    const sectorId = r ? r.sec : l.sectorId;
    const buy = Number(l.buyPrice) > 0
      ? SK.profit.buyPriceOf({ listing: l })
      : (ev && sectorId ? buyOf(m, r, ev, sectorId, l) : null);
    const req = r ? requests.find(x => x.id === r.id) : null;
    return {
      id: l.id, title: l.title, when: l.when, section: l.section, row: l.row, status: l.status, vgEventId: l.vgEventId || '',
      uploaded: l.uploaded === true ? true : l.uploaded === false ? false : null,
      sectorId: sectorId || null, requestId: r ? r.id : null, num: r ? r.num : null, done: r ? r.done : false,
      code: r ? codeOf(m, r) : ((sectorOf(ev, sectorId) || {}).code || l.section),
      reqStatus: req ? req.status : null,
      eventKey: ev ? ev.key : null, eventNum: ev ? ev.num : null, eventTitle: ev ? SK.util.eventInfo(ev).name : '',
      time: ev ? evTime(ev.key) ?? eventTime(l.when, now) : eventTime(l.when, now),
      track: l.track, seenAt: l.seenAt, venue: l.venue,
      /* who read it last ('app': typed in the app), and StubHub's event once read there (phase 4) */
      seenBy: l.seenBy || '', shEventId: l.shEventId || '',
      currency: l.currency, price: l.price, tickets: l.tickets, payout: l.payout,
      buyPrice: l.buyPrice, buyCurrency: l.buyCurrency,
      sectorName: (sectorOf(ev, sectorId) || {}).name || l.section,
      sectorUrl: ev && sectorId ? sectorUrlOf(ev, sectorOf(ev, sectorId)) : '',
      teamPrices: ev && sectorId ? teamPricesAt(ev.key, sectorId) : [],
      state: listingState(l, r, ev),
      statusKind: SK.viagogo.listingStatus(l.status),
      market: l.market || 'viagogo',
      /* a StubHub listing: no link here (StubHub's seller pages are behind its login) */
      url: l.market === 'stubhub' ? '' : SK.util.viagogoUrl(l.id),
      buy, money: moneyOf(m, l, buy, now),
      /* its mark, and whose what it lists is (null: all yours): "for Ana" */
      forUser: l.forUser || null, forName: l.forName || '',
      part: parts.listings[l.id] || null, forTag: W.partTag(parts.listings[l.id], tagNames)
    };
  });

  /* Your sales, with their money in lek. What a sale paid: once it reached
   * the bank, its share of the deposit (settled); until then, at today's
   * rate (live). What it cost: its lots' Spent (below), else an estimated
   * buy price at today's rate. */
  const live = ratesAt(m, now, now);
  const mySales = Object.values(m.sales || {}).filter(s => s.userId === me);
  const deposits = Object.values(m.deposits || {}).filter(d => d.userId === me && !hiddenDeposits[d.id]);
  const depositSales = (m.depositSales || []).filter(k => deposits.some(d => d.id === k.depositId));
  const got = SK.sales.depositShares(deposits, depositSales, mySales);
  const saleMoneyOf = (s, buy) => {
    const g = got[s.id] || null;
    return Object.assign(SK.sales.saleMoney(s, buy, live.rates, g), { rateDay: g ? g.on : live.day, depositId: g ? g.depositId : null });
  };
  const sales = mySales.map(s => {
    const l = s.listingId ? m.listings[s.listingId] : null;
    const r = s.listingId ? allRequests.find(x => x.userId === me && x.listing === s.listingId) : null;
    const ev = m.events[r ? r.eventKey : (l && l.eventKey) || s.eventKey] || null;
    const sectorId = r ? r.sec : (l && l.sectorId) || s.sectorId;
    let buy = ev && sectorId ? buyOf(m, r, ev, sectorId, l) : l ? SK.profit.buyPriceOf({ listing: l }) : null;
    if (!buy && Number(s.buyPrice) > 0) buy = { amount: s.buyPrice, currency: s.buyCurrency || 'ALL', source: 'typed on the section' };
    return Object.assign({}, s, {
      eventKey: ev ? ev.key : s.eventKey || null, sectorId: sectorId || null,
      time: ev ? evTime(ev.key) ?? eventTime(s.when, now) : eventTime(s.when, now),
      eventNum: ev ? ev.num : null, eventTitle: ev ? SK.util.eventInfo(ev).name : '', requestNum: r ? r.num : null,
      buy, money: saleMoneyOf(s, buy),
      /* whose its tickets are (null: all yours): its totals count your share */
      part: parts.sales[s.id] || null, forTag: W.partTag(parts.sales[s.id], tagNames)
    });
  }).sort((a, b) => String(b.soldOn).localeCompare(String(a.soldOn)));

  /* the team's stored event scans (the last 7 days) and the daily records of
   * older days, one entry per platform's event (viagogo, StubHub: the
   * extension's docs/plans/stubhub.md phase 2), newest first; an event with
   * only daily records is listed too (latest: null); a tracked event's is on
   * it too (ev.vgScans viagogo's, ev.shScans StubHub's). key: the group's
   * address (scanKey) */
  const byVg = {};
  const vgOf = x => {
    const market = x.market === 'stubhub' ? 'stubhub' : 'viagogo';
    const k = scanKey(market, x.eventId);
    return (byVg[k] = byVg[k] || { market, vgEventId: String(x.eventId), scans: [], days: [] });
  };
  for (const x of Object.values(m.vgScans || {})) vgOf(x).scans.push(x);
  for (const d of Object.values(m.vgDays || {})) vgOf(d).days.push(d);
  const vgEvents = Object.entries(byVg).map(([key, { market, vgEventId, scans: list, days }]) => {
    list.sort((a, b) => b.at - a.at);
    days.sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
    const first = list[0] || days[0];
    const sh = market === 'stubhub';
    /* the event that links this platform's event first (exact), else as stored */
    const ev = events.find(e => (sh ? SK.events.shIdsOf(e) : e.vgEventIds || []).includes(vgEventId))
      || events.find(e => list.some(x => x.eventKey === e.key) || days.some(d => d.eventKey === e.key)) || (sh ? null : events.find(e => e.vgEventId === vgEventId)) || null;
    return {
      key, market, platform: SK.market.marketLabel(market), vgEventId, name: first.name || (ev ? ev.info.name : ''), start: first.start,
      eventKey: ev ? ev.key : null, eventNum: ev ? ev.num : null, time: ev ? ev.time : eventTime(first.start, now),
      scans: list, latest: list[0] || null, days, url: sh ? SK.stubhub.eventUrl(vgEventId) : 'https://www.viagogo.com/E-' + vgEventId,
      newestAt: list.length ? list[0].at : days.length ? Date.parse(days[0].day + 'T23:59:59Z') : 0
    };
  }).sort((a, b) => b.newestAt - a.newestAt);
  for (const ev of events) {
    ev.vgScans = vgEvents.find(g => g.market === 'viagogo' && g.eventKey === ev.key) || null;
    ev.shScans = vgEvents.find(g => g.market === 'stubhub' && g.eventKey === ev.key) || null;
  }

  /* Scheduled listing scans (the extension's docs/plans/listing-scans.md
   * D4, D5, D27): each event's own setting, how often (its own, else the
   * team's), what a scan of each of its pages reads now (the team's live
   * listings, its venue's stands: SK.listScan.resolve) and its newest
   * stored scan on either platform */
  const LS = SK.listScan;
  const teamRows = Object.values(m.teamPrices || {});
  for (const ev of events) {
    const raw = m.events[ev.key];
    const setting = LS.settingOf(raw);
    const every = LS.minutesOf(raw, m.team);
    const pages = [];
    for (const market of ['viagogo', 'stubhub']) {
      const ids = market === 'stubhub' ? E.shIdsOf(raw) : E.vgIdsOf(raw);
      if (!ids.length) continue;
      const r = LS.resolve({ ev: raw, venue: raw.venue || null, teamPrices: teamRows, market });
      pages.push({ market, ids, text: LS.scopeText(r), why: r.why ? LS.WHY[r.why] || r.why : '' });
    }
    const last = [ev.vgScans, ev.shScans].filter(g => g && g.latest).map(g => g.latest).sort((a, b) => b.at - a.at)[0] || null;
    /* the PC picked to run them (docs/plans/scan-devices.md P3, P22): who
     * scans each page now, a takeover on any page winning; and the PCs that
     * can be picked, with what they can do (P5, P6) */
    const device = LS.deviceOf(raw);
    let pc = null;
    if (device) {
      const runners = (pages.length ? pages.map(p => p.market) : ['viagogo']).map(market => Object.assign({ market }, LS.runnerOf(raw, market, m.devices, now)));
      const r = runners.find(x => x.mode === 'takeover') || runners[0];
      pc = { deviceId: device, name: r.device ? LS.pcName(r.device) : '', mode: r.mode, why: r.why, since: r.since, market: r.market, text: LS.runnerText(r) };
    }
    const pcs = LS.pickable(m.devices, now, device).map(d => ({ id: d.id, label: LS.pickLabel(d, ownerName(d.userId), now), can: !LS.canScan(d, 'viagogo', now).why }));
    ev.listScan = {
      setting, every, own: setting.every !== null, device, pc, pcs,
      everyText: LS.everyText(every, setting.every === null),
      scopeLabel: setting.scope === 'picked' ? `${LS.SCOPE_LABELS.picked} (${setting.codes.length})` : LS.SCOPE_LABELS[setting.scope],
      stands: Object.keys(LS.standsOf(raw, raw.venue || null)).length,
      pages, off: !every || ev.status === 'cancelled',
      lastAt: last ? last.at : 0, lastBy: last ? last.by || '' : ''
    };
  }

  /* the stage of each event (docs/plans/listing-score.md 7), as you see it,
   * from the facts the drawer uses too (SK.events.stageFactsOf): Tracked (a
   * ticket site), Listed (a live team viagogo listing on it — team_prices,
   * yours in it too — or one of your own on any market, StubHub's
   * included, which only you see), Holding (a lot of yours on it, by its key,
   * or kept only by one of its viagogo events), Under review; Passed, pinned
   * by hand for the team, while the team still sees what it was pinned over */
  const stageTeam = Object.values(m.teamPrices || {});
  const stageOwn = Object.values(m.listings || {}).filter(l => l.userId === me).map(l => ({ market: l.market, eventKey: l.eventKey, vgEventId: l.vgEventId, status: l.status }));
  for (const ev of events) {
    const facts = SK.events.stageFactsOf(ev, { teamPrices: stageTeam, listings: stageOwn, purchases });
    ev.lane = SK.events.laneOf(ev, facts);
    ev.laneLabel = SK.events.laneLabel(ev.lane);
    ev.pinned = SK.events.pinnedOf(ev, facts);
  }

  /* what you hold for each event, bought against listed and sold */
  /* a price in lek at the rate of its day (the manual rates only for today) */
  const lekOf = (amount, currency, at) => {
    const r = SK.profit.rateOf(ratesAt(m, at || now, now).rates, currency || SK.profit.BASE);
    return r && Number(amount) > 0 ? Number(amount) * r : null;
  };
  const rateNow = c => SK.profit.rateOf(live.rates, c);
  /* your reservations: buyers viagogo is checking, marked by hand on your listings */
  const reservations = Object.values(m.reservations || {}).filter(r => r.userId === me);
  /* the double-sale alarm, by the very rule a PC sends it */
  const vital = vitalOf(m, me, now);

  /* Shared tickets: a teammate's lot whose tickets they share with you, and
   * their listings, links, sales and reservations of the shared tickets
   * (yours of a lot of theirs are your own rows, above). They go into the
   * inventory only, so the shared tickets' states are whole; your own
   * listings, sales, money and bank never take them in. A teammate's sale
   * is worth what the bank credited for it once its payout came (final),
   * else today's rate. */
  const evTimeOf = x => { const ev = x.eventKey ? m.events[x.eventKey] : null; return ev ? evTime(ev.key) ?? eventTime(x.when, now) : eventTime(x.when, now); };
  const partnerLots = Object.values(m.sharedLots || {}).map(p => Object.assign({}, p, { partner: true, owner: ownerName(p.userId) }));
  const partnerListings = Object.values(m.sharedListings || {}).map(l => Object.assign({}, l, {
    partner: true, owner: ownerName(l.userId), statusKind: SK.viagogo.listingStatus(l.status), market: l.market || 'viagogo', url: '',
    time: evTimeOf(l), money: moneyOf(m, l, null, now)
  }));
  const partnerSales = Object.values(m.sharedSales || {}).map(s => {
    const banked = Number(s.bankedAll) > 0 ? { lek: s.bankedAll, on: s.bankedOn } : null;
    return Object.assign({}, s, {
      partner: true, owner: ownerName(s.userId), time: evTimeOf(s),
      money: Object.assign(SK.sales.saleMoney(s, null, live.rates, banked), { rateDay: banked ? banked.on : live.day, depositId: banked ? 'bank' : null })
    });
  });
  const inventory = lotsOf({
    events, purchases: purchases.concat(partnerLots), listings: listings.concat(partnerListings), sales: sales.concat(partnerSales),
    tickets: tickets.concat(Object.values(m.sharedTickets || {})), links: ticketLinks.concat(m.sharedLinks || []),
    reservations: reservations.concat(Object.values(m.sharedReservations || {})),
    lekOf, rateNow, isPaid: SK.sales.isPaid, now, takeOff: vital.items, handed
  });
  for (const ev of events) ev.stock = inventory.byKey[ev.key] || null;

  /* Tickets that came from a lot cost what the lot paid: that price wins
   * for them, over one typed on the listing or the site's, and what one cost
   * in lek (lek: its lot's Spent) goes with it. Tickets no lot covers keep the
   * old buy price, an estimate at today's rate; with none, the lots' price
   * stands for them too (and the source says so). */
  const withLots = (lb, total, old) => {
    if (!lb) return null;
    const all = lb.qty >= total;
    if (all || !old || !(Number(old.amount) > 0)) {
      return { amount: lb.amount, currency: lb.currency, lek: lb.lek, source: all ? 'your lot' : `your lot (${lb.qty} of ${total})`, fromLots: lb.qty };
    }
    const lotL = Number(lb.lek) > 0 ? lb.lek : (SK.profit.rateOf(live.rates, lb.currency) || NaN) * lb.amount;
    const ro = SK.profit.rateOf(live.rates, old.currency || SK.profit.BASE);
    if (!Number.isFinite(lotL) || !ro) return { amount: lb.amount, currency: lb.currency, lek: lb.lek, source: `your lot (${lb.qty} of ${total})`, fromLots: lb.qty };
    const amount = (lb.qty * lotL + (total - lb.qty) * Number(old.amount) * ro) / total;
    return { amount: Math.round(amount), currency: SK.profit.BASE, lek: amount, source: `your lot for ${lb.qty}, ${old.source} for ${total - lb.qty}`, fromLots: lb.qty };
  };
  for (const s of sales) {
    const buy = withLots(buyOfLots(inventory.saleLots[s.id]), Number(s.tickets) || 0, s.buy);
    if (!buy) continue;
    s.buy = buy;
    s.money = saleMoneyOf(s, buy);
  }
  for (const l of listings) {
    const c = inventory.cover[l.id];
    if (!c || !c.lots.length) continue;
    const listed = c.lots.reduce((n, x) => n + x.listed, 0);
    /* a lot of tickets counts the very tickets on the listing, each at its own price */
    const lb = buyOfLots(c.lots.map(x => ({ lot: x.lot, qty: listed ? x.listed : x.qty, tickets: x.tickets ? (listed ? x.listedTickets : x.tickets) : undefined })));
    const total = listed ? Math.max(listed, Number(l.tickets) || 0) : Math.max(lb ? lb.qty : 0, Number(l.tickets) || 0);
    const buy = withLots(lb, total, l.buy);
    if (!buy || !m.listings[l.id]) continue;
    l.buy = buy;
    l.money = moneyOf(m, m.listings[l.id], buy, now);
    /* the request on this listing shows the same money */
    const r = l.requestId ? requests.find(x => x.id === l.requestId) : null;
    if (r) { r.buy = buy; r.profit = l.money; }
  }

  /* a listing's money that is yours: per ticket the same, its tickets and total your share */
  for (const l of listings) l.ownMoney = W.listingShare(l.money, l.part);

  /* Minimum profit (the extension's docs/plans/min-profit.md): what you typed
   * (yours alone, m.minProfits), the cost the deal uses, and for a listing its
   * price, the tickets left and what its sales brought (C2); locked once all
   * of it sold or its event is over. A listing's request shows the same one;
   * a request alone has no price. The extension's background.js minStateOf
   * builds it the same way. */
  for (const l of listings) {
    const r = l.requestId ? requests.find(x => x.id === l.requestId) : null;
    l.minProfit = minStateOf(m, { l, r, buy: l.buy, money: l.money, sales: sales.filter(s => s.listingId === l.id), ev: m.events[l.eventKey] || null }, now);
  }
  for (const r of requests) {
    const l = r.listing ? listings.find(x => x.id === r.listing) : null;
    r.minProfit = l ? l.minProfit : minStateOf(m, { r, buy: r.buy, ev: m.events[r.eventKey] || null }, now);
  }

  /* where each sale's money stands (core/stages.js); one all someone else's
   * is To pass on once in your bank, until a handover covers it */
  for (const s of sales) {
    const held = s.part && !(s.part.own > 0) ? { forOther: true, handed: s.part.parts.every(x => W.isHanded(handed, 's:' + s.id, x.key)) } : null;
    s.stage = SK.stages.saleStage(s, { eventAt: s.time, deposited: !!(s.money && s.money.depositId), now, held });
  }

  /* Money → Selling for others, one row per person: the money that is
   * theirs, item by item (final once in the bank, else at today's rate; a
   * sale outside viagogo at what it brought), what you handed over and what
   * is still owed (SK.whose.owedOf); with the tickets you hold, list and sold for them */
  const myHandovers = handovers.filter(h => h.userId === me);
  const otherLek = e => (Number(e.price) > 0 ? lekOn(m, Number(e.price), e.currency || 'ALL', e.on, now) : null);
  const forItems = W.itemsOf({ sales, lots: purchases, otherTickets: alloc.other, lekOf: otherLek });
  const forRows = new Map(W.owedOf({ items: forItems, handovers: myHandovers }).map(r => [r.key, r]));
  const heldN = {};
  const count = (key, f, n) => { if (!key || !(n > 0)) return; const c = (heldN[key] = heldN[key] || { lots: 0, listed: 0, sold: 0 }); c[f] += n; };
  for (const lot of Object.values(inventory.lotById)) if (lot.mine) for (const x of lot.forOthers || []) { count(x.key, 'lots', x.qty); count(x.key, 'sold', x.sold); }
  for (const l of listings) for (const x of (l.part && l.part.parts) || []) count(x.key, 'listed', x.units);
  const whoByKey = {};
  for (const lot of Object.values(inventory.lotById)) for (const x of lot.forOthers || []) whoByKey[x.key] = whoByKey[x.key] || x.who;
  for (const l of listings) for (const x of (l.part && l.part.parts) || []) whoByKey[x.key] = whoByKey[x.key] || x.who;
  for (const key of Object.keys(heldN)) {
    if (forRows.has(key)) continue;
    forRows.set(key, { key, who: whoByKey[key], items: [], handovers: [], itemsL: 0, finalL: 0, estimateL: 0, unknown: 0, estimates: 0,
      handedL: 0, feeL: 0, owedL: 0, final: true, open: [], status: 'settled' });
  }
  const forOthers = [...forRows.values()].map(r => Object.assign(r, {
    label: W.labelOf(r.who, tagNames), outside: !!(r.who && !r.who.user),
    tickets: heldN[r.key] || { lots: 0, listed: 0, sold: r.items.reduce((n, i) => n + (i.units || 0), 0) }
  }));

  /* What teammates sell for you (the read-only held_* views): their lots
   * holding your tickets, those tickets, their listings and sales of them,
   * your share of each (useNamed: a ticket they named that you cannot see
   * is not yours). Counted in your totals (Listings, Sales, Spent), never in
   * your own lists, your deposits or your bank's sales. Read-only: heldBy. */
  const heldLots = Object.values(m.heldLots || {}).map(p => Object.assign({}, p, { held: true, heldBy: ownerName(p.userId) }));
  const hx = { purchases: heldLots, tickets: Object.values(m.heldTickets || {}), links: m.heldLinks || [],
    listings: Object.values(m.heldListings || {}), sales: Object.values(m.heldSales || {}), useNamed: true };
  const hparts = W.partsAll(hx);
  const hAlloc = W.allocate(hx);
  const mineOf = part => (part && part.parts.find(x => x.key === String(me))) || null;
  const evOf = x => m.events[x.eventKey] || null;
  const heldSalesAll = hx.sales.map(s => {
    const banked = Number(s.bankedAll) > 0 ? { lek: s.bankedAll, on: s.bankedOn } : null;
    return Object.assign({}, s, { heldBy: ownerName(s.userId), time: evTimeOf(s),
      money: Object.assign(SK.sales.saleMoney(s, null, live.rates, banked), { rateDay: banked ? banked.on : live.day, depositId: banked ? 'bank' : null }) });
  });
  const heldListingsAll = hx.listings.map(l => Object.assign({}, l, {
    heldBy: ownerName(l.userId), statusKind: SK.viagogo.listingStatus(l.status), market: l.market || 'viagogo', url: '',
    time: evTimeOf(l), money: moneyOf(m, l, null, now)
  }));
  const heldInv = lotsOf({
    events, purchases: heldLots, listings: heldListingsAll, sales: heldSalesAll, tickets: hx.tickets, links: hx.links,
    lekOf, rateNow, isPaid: SK.sales.isPaid, now, handed, ownKey: String(me), useNamed: true
  });
  const heldSales = heldSalesAll.map(s => {
    const mine = mineOf(hparts.sales[s.id]);
    if (!mine) return null;
    const ev = evOf(s);
    const lb = buyOfLots(heldInv.saleLots[s.id]);
    const buy = lb ? { amount: lb.amount, currency: lb.currency, lek: lb.lek, source: 'their lot' } : null;
    const banked = Number(s.bankedAll) > 0 ? { lek: s.bankedAll, on: s.bankedOn } : null;
    const money = Object.assign(SK.sales.saleMoney(s, buy, live.rates, banked), { rateDay: banked ? banked.on : live.day, depositId: banked ? 'bank' : null });
    const stage = SK.stages.saleStage(s, { eventAt: s.time, deposited: !!banked, now, held: { forOther: true, handed: W.isHanded(handed, 's:' + s.id, String(me)) } });
    return Object.assign({}, s, {
      readOnly: true, tickets: mine.units, wholeTickets: s.tickets, amount: Number(s.amount) > 0 ? Math.round(Number(s.amount) * mine.frac * 100) / 100 : s.amount,
      buy, money: W.saleShare(money, mine.frac), share: mine.frac, part: null, forTag: '', stage, stageLabel: W.stageLabel(stage, s.heldBy),
      eventKey: ev ? ev.key : s.eventKey || null, eventNum: ev ? ev.num : null, eventTitle: ev ? SK.util.eventInfo(ev).name : ''
    });
  }).filter(Boolean).sort((a, b) => String(b.soldOn).localeCompare(String(a.soldOn)));
  const heldListings = heldListingsAll.map(l => {
    const mine = mineOf(hparts.listings[l.id]);
    if (!mine) return null;
    const ev = evOf(l);
    const c = heldInv.cover[l.id];
    const lb = c && c.lots.length ? buyOfLots(c.lots.map(x => ({ lot: x.lot, qty: x.listed || x.qty, tickets: x.tickets ? (x.listed ? x.listedTickets : x.tickets) : undefined }))) : null;
    const money = lb ? moneyOf(m, m.heldListings[l.id], { amount: lb.amount, currency: lb.currency, lek: lb.lek }, now) : l.money;
    return Object.assign({}, l, {
      readOnly: true, tickets: mine.units, wholeTickets: l.tickets, money, ownMoney: W.listingShare(money, { own: mine.frac }), share: mine.frac,
      code: l.section, eventKey: ev ? ev.key : l.eventKey || null, eventNum: ev ? ev.num : null, eventTitle: ev ? SK.util.eventInfo(ev).name : ''
    });
  }).filter(Boolean);
  /* Money → Others selling for you: per seller, your money they hold and what they handed you */
  const toMe = handovers.filter(h => h.toUser === me);
  const heldItems = W.itemsOf({ sales: heldSalesAll.map(s => Object.assign({}, s, { part: hparts.sales[s.id] || null })), lots: heldLots, otherTickets: hAlloc.other, lekOf: otherLek })
    .filter(i => i.key === String(me));
  const sellerOf = i => String((i.sale && i.sale.userId) || (i.lot && i.lot.userId) || '');
  const sellers = [...new Set([...heldItems.map(sellerOf), ...toMe.map(h => String(h.userId)), ...heldLots.map(p => String(p.userId))])].filter(Boolean);
  const forMe = sellers.map(u => {
    const [row] = W.owedOf({ items: heldItems.filter(i => sellerOf(i) === u), handovers: toMe.filter(h => String(h.userId) === u) });
    const lots = heldInv.groups.flatMap(g => g.lots).filter(l => String(l.p.userId) === u);
    return Object.assign(row || { key: String(me), who: { user: String(me) }, items: [], handovers: [], itemsL: 0, finalL: 0, estimateL: 0, unknown: 0, estimates: 0,
      handedL: 0, feeL: 0, owedL: 0, final: true, open: [], status: 'settled' }, {
      seller: u, sellerName: ownerName(u),
      tickets: { lots: lots.reduce((n, l) => n + l.qty, 0), listed: heldListings.filter(l => String(l.userId) === u).reduce((n, l) => n + l.tickets, 0),
        sold: heldSales.filter(s => String(s.userId) === u).reduce((n, s) => n + s.tickets, 0) }
    });
  }).sort((a, b) => b.owedL - a.owedL || a.sellerName.localeCompare(b.sellerName));
  const held = { purchases: heldLots, inventory: heldInv, listings: heldListings, sales: heldSales, forMe };

  const pipeline = pipelineOf(sales.concat(heldSales));

  /* each share you are in, worked out (lib/shares.js): whose each sold
   * ticket is, and who owes whom; on its lot too (lot.shares), and on each
   * sold ticket (entry.splitTo). Nearest event first. */
  const names = namesOf(m);
  const shares = Object.values(m.shares || {}).map(sh => {
    const lot = inventory.lotById[sh.purchaseId];
    if (!lot) return null;
    const split = splitOf({ share: sh, lot, names, me });
    for (const x of split.sold) x.entry.splitTo = x.user;
    const g = inventory.byKey[lot.key] || null;
    return Object.assign(split, { id: sh.id, key: lot.key, group: g, eventName: g ? g.name : '', time: g ? g.time : null, past: !!(g && g.past),
      buyer: sh.userId, buyerName: names[sh.userId] || 'someone', mine: sh.userId === me });
  }).filter(Boolean).sort((a, b) => (a.past - b.past) || (a.time ?? Infinity) - (b.time ?? Infinity) || String(a.id).localeCompare(String(b.id)));
  for (const s of shares) (s.lot.shares = s.lot.shares || []).push(s);

  const team = [...new Set(m.members.map(x => x.userId).concat(Object.keys(m.profiles)))]
    .map(uid => ({ userId: uid, name: ownerName(uid), me: uid === me }))
    .sort((a, b) => Number(b.me) - Number(a.me) || a.name.localeCompare(b.name));

  /* the toolbar badge's rule: open, not muffled, and LOW / SPLIT / SHORT */
  const open = requests.filter(r => !r.done && !r.muffled);
  /* what needs you, across every event, in the same order */
  const attention = open.filter(r => r.tone === 'low' || r.tone === 'bad').sort(requestOrder(settings.listSort));
  const today = live;

  /* The bank: your deposits, newest first, each with the sales it paid, its
   * fee (what those sales paid out, less what came) and the bank's rate; and
   * viagogo's paid sales in no deposit yet, by currency, worth what they are
   * at today's rate until they come. */
  const saleById = Object.fromEntries(sales.map(s => [s.id, s]));
  /* each sale's money that is someone else's, by person ('s:<id>' -> [item]) */
  const itemsBySale = {};
  for (const i of forItems) if (i.kind === 'sale') (itemsBySale[i.ref] = itemsBySale[i.ref] || []).push(i);
  const bankDeposits = deposits.map(d => {
    const paid = depositSales.filter(k => k.depositId === d.id).map(k => saleById[k.saleId]).filter(Boolean)
      .sort((a, b) => String(a.soldOn).localeCompare(String(b.soldOn)));
    const salesAmount = Math.round(paid.reduce((n, s) => n + (Number(s.amount) || 0), 0) * 100) / 100;
    /* of which is someone else's (sold for them): to pass on, until a handover covers it */
    const by = new Map();
    for (const s of paid) {
      for (const i of itemsBySale['s:' + s.id] || []) {
        if (!by.has(i.key)) by.set(i.key, { key: i.key, who: i.who, label: W.labelOf(i.who, tagNames), lek: 0, items: 0, handed: 0, handedOn: '' });
        const o = by.get(i.key);
        const h = handed[`${i.ref}|${i.key}`];
        o.lek += Number(i.lek) || 0;
        o.items++;
        if (h) { o.handed++; if (String(h.givenOn) > o.handedOn) o.handedOn = String(h.givenOn); }
      }
    }
    const others = [...by.values()].map(o => Object.assign(o, { lek: Math.round(o.lek * 100) / 100, done: o.handed === o.items }));
    return Object.assign({}, d, {
      sales: paid, salesAmount, fee: paid.length ? Math.round((salesAmount - (Number(d.amount) || 0)) * 100) / 100 : 0,
      rate: Number(d.rate) > 0 ? Number(d.rate) : Number(d.amount) > 0 ? d.amountAll / d.amount : null,
      others, othersL: others.reduce((n, o) => n + o.lek, 0)
    });
  }).sort((a, b) => String(b.receivedOn).localeCompare(String(a.receivedOn)) || (b.createdAt || 0) - (a.createdAt || 0));
  const waitingBy = {};
  for (const s of sales) {
    if (got[s.id] || !SK.sales.isPaid(s) || !(Number(s.amount) > 0)) continue;
    const c = s.currency || 'USD';
    const w = (waitingBy[c] = waitingBy[c] || { currency: c, sales: [], amount: 0, liveL: 0 });
    w.sales.push(s);
    w.amount = Math.round((w.amount + Number(s.amount)) * 100) / 100;
    if (s.money && Number.isFinite(s.money.payoutL)) w.liveL += s.money.payoutL;
  }
  const bank = {
    deposits: bankDeposits,
    waiting: Object.values(waitingBy).sort((a, b) => b.amount - a.amount),
    /* the bank account the last deposit went to, offered for the next */
    lastBank: (bankDeposits.find(d => d.bank) || {}).bank || '',
    /* the money you passed on to others, and what teammates passed on to you (newest first) */
    handedOut: myHandovers.map(h => Object.assign({}, h, { label: W.labelOf(W.whoOfHandover(h), tagNames), byOther: !!h.createdBy && h.createdBy !== me }))
      .sort((a, b) => String(b.givenOn).localeCompare(String(a.givenOn)) || (b.createdAt || 0) - (a.createdAt || 0)),
    received: toMe.map(h => Object.assign({}, h, { fromName: ownerName(h.userId), byMe: h.createdBy === me }))
      .sort((a, b) => String(b.givenOn).localeCompare(String(a.givenOn)) || (b.createdAt || 0) - (a.createdAt || 0))
  };
  /* in the bank: your deposits less the part that is someone else's, and what teammates handed you */
  bank.othersL = bankDeposits.reduce((n, d) => n + d.othersL, 0);
  bank.receivedL = bank.received.reduce((n, h) => n + (Number(h.amountAll) || 0), 0);
  bank.bankedL = bankDeposits.reduce((n, d) => n + (Number(d.amountAll) || 0), 0) - bank.othersL + bank.receivedL;

  /* teammates' active listings: their price and tickets, never their payout */
  const teamListings = Object.values(m.teamPrices)
    .filter(t => t.userId !== me && ACTIVE_LISTING.test(t.status || 'active'))
    .map(t => Object.assign({}, t, { owner: ownerName(t.userId) }));

  /* the team's venues, by name, each with how many events are at it */
  const venues = Object.values(m.venues || {})
    .map(v => Object.assign({}, v, { events: Object.values(m.events).filter(ev => ev.venueId === v.id).length }))
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));
  /* Bought on, for a new lot: the seller of your newest lot that names one */
  const lastSeller = (purchases.filter(p => p.boughtFrom)
    .sort((a, b) => String(b.boughtOn).localeCompare(String(a.boughtOn)))[0] || {}).boughtFrom || '';

  return {
    me, settings, events, requests, listings, sales, lastSales, devices, team, teamListings, accounts, purchases, tickets, vgEvents, inventory, bank, pipeline,
    open, attention, vital, shares, venues, lastSeller,
    /* Features per event: Now's "Not scanned lately", and the load line of the checklist */
    stale, sweepLoad,
    /* selling for someone else (SK.whose): your rows' marks are on the rows
     * themselves; forOthers: Money's "Selling for others" rows; held: what
     * teammates hold and sell for you (read-only); names: the team's, for the
     * tags; namesUsed: the outside names typed before, offered again */
    forOthers, held, handovers, names: tagNames,
    /* lots handed over for good (lib/transfers.js): offers to you (in: the
     * Inbox's Accept / Decline) and yours waiting (out: Take back) */
    transfers: offersOf(m, me),
    namesUsed: W.namesUsed([...purchases, ...tickets, ...ownListingRows, ...ownSaleRows]),
    /* lots teammates share tickets of with you (theirs: purchase.partner) */
    sharedPurchases: partnerLots,
    pcsOnline: devices.filter(d => d.online),
    /* the Seat Tracker version every PC must run (shared in a PC's Updates section) */
    requiredUpdate: required,
    snoozeUntil: (m.profiles[me] || {}).snoozeUntil || 0,
    displayName: ownerName(me),
    alerts: (m.alerts || []).map(a => (a.type === 'priceAhead' ? Object.assign({}, a, { price: priceButtonOf(m, a, settings) }) : a)),
    priceWatch,
    /* Sync listings, yours: the Inventory tab's button and Settings */
    listingSync: listingSyncView(m, me, settings, now),
    fx: Object.assign({ day: today.day, rates: today.rates, manual: today.manual }, SK.profit.fxSource(today.day && (m.fxAt || {})[today.day])),
    /* a price in dollars at the team's rate of its day (docs/plans/stubhub.md phase 3: one list, both platforms) */
    toUsd: SK.lastSales.dollarsWith(m.fx, SK.settings.normalize(m.team || {}).fxOverride),
    pulledAt: m.pulledAt || 0,
    /* What's new and the Notes button (docs/plans/whats-new-and-notes.md §5, §6) */
    whatsNew: whatsNewOf(m),
    notes: Object.values(m.notes || {}).filter(n => n.kind !== 'personal' || n.userId === me)
      .map(n => Object.assign({}, n, { by: ownerName(n.userId), assigneeName: n.assignee ? ownerName(n.assignee) : '' })),
    notesMine: mineCount(Object.values(m.notes || {}), me)
  };
}
