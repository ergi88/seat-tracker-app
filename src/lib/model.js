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
import { lotsOf, buyOfLots } from './lots.js';
import { splitOf } from './shares.js';
import { sharedOf } from './shapes.js';

export const ONLINE_MS = 2 * 60000;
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

/* the currency a site sells in, for a price typed with nothing else to go by */
const SITE_CURRENCY = { ebileta: 'ALL', 'ebileta-ks': 'EUR', efinity: 'RSD', posttick: 'EUR' };
export const siteCurrencyOf = site => SITE_CURRENCY[site] || 'ALL';

/* the currency one event sells in: Posttick's each say their own (the sign the
 * extension read off the event page: € in Tirana, $ in Istanbul), the other
 * sites one for all their events */
export function eventCurrencyOf(ev) {
  if (ev && ev.site === 'posttick') return SK.profit.currencyOf(ev.extra && ev.extra.currency) || SITE_CURRENCY.posttick;
  return siteCurrencyOf(ev && ev.site);
}

/* A sector's ticket price, for the price list and a new purchase: the one the
 * team typed, else the site's (Posttick's categories, eFinity's sector price,
 * the range an eBileta scan read), else what you last paid there.
 * -> { amount, currency, source: 'list' | 'site' | 'paid', range } or null */
export function sectorPriceOf(m, ev, sec, purchases) {
  const typed = ((m.sectorPrices || {})[ev.key] || {})[String(sec.id)];
  if (typed && typed.amount > 0) return { amount: typed.amount, currency: typed.currency, source: 'list', range: null };
  const summary = ((m.scanMeta[ev.key] || {})[String(sec.id)] || {}).summary;
  const site = SK.profit.buyPriceOf({ site: ev.site, event: ev, sector: sec, summary });
  if (site) return { amount: site.amount, currency: site.currency, source: 'site', range: site.range || null };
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

function listingState(l, request, event) {
  if (request && request.bought && !request.done) return 'bought';
  if (l.track === 'off') return 'ignored';
  if (request && !request.done) return 'tracked';
  if (request) return 'done';
  return event ? 'linkable' : 'untracked';
}

/* Sales by where their money stands: sold -> awaiting payout -> paid out ->
 * done (core/stages.js MONEY), each with its sales, tickets and payout in
 * lek (settled once done, else at today's rate; noLek: sales with none).
 * sales: buildView's, with their stage. */
export function pipelineOf(sales) {
  const out = Object.fromEntries(SK.stages.MONEY.map(k => [k, { key: k, sales: 0, tickets: 0, lek: 0, noLek: 0 }]));
  for (const s of sales || []) {
    const p = out[s.stage];
    if (!p) continue;
    p.sales++;
    p.tickets += Number(s.tickets) || 0;
    if (s.money && Number.isFinite(s.money.payoutL)) p.lek += s.money.payoutL; else p.noLek++;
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
export function buildView(m, me, opts = {}) {
  const now = opts.now || Date.now();
  const scans = opts.scans || {};
  const hidden = opts.hidden || {};                   // request ids waiting for their delete (undo window)
  const hiddenListings = opts.hiddenListings || {};   // listing ids waiting for theirs
  const hiddenDeposits = opts.hiddenDeposits || {};   // deposit ids waiting for theirs
  const settings = settingsFor(m, me, opts.deviceSettings);
  const archived = new Set(settings.archivedEvents);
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
    .map(t => ({ userId: t.userId, owner: ownerName(t.userId), price: t.price, currency: t.currency, tickets: t.tickets, seenAt: t.seenAt }));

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
  const devices = m.devices.map(d => ({
    id: d.id, name: d.name || 'unnamed PC', owner: ownerName(d.userId), lastSeen: d.lastSeen,
    online: now - d.lastSeen < ONLINE_MS, version: d.version || '',
    blocked: SK.update.blocks(shared, d.version || '', now)
  })).sort((a, b) => b.lastSeen - a.lastSeen);
  const deviceName = id => ((devices.find(d => d.id === id) || {}).name) || 'another PC';

  const events = Object.values(m.events).map(ev => {
    const site = SK.site(ev.site);
    const all = allRequests.filter(r => r.eventKey === ev.key);
    const mine = requests.filter(r => r.eventKey === ev.key);
    const metas = Object.values(m.scanMeta[ev.key] || {});
    const newest = metas.reduce((a, b) => (!a || b.at > a.at ? b : a), null);
    const lease = m.leases['scan:' + ev.key];
    const wanted = {};
    /* bought tickets are held, not wanted: they compete for no seat */
    for (const r of all) if (!r.done && !r.bought) wanted[r.sec] = (wanted[r.sec] || 0) + Number(r.qty || 0);
    return {
      key: ev.key, num: ev.num || 0, site: ev.site, siteLabel: site ? site.label : ev.site,
      siteId: ev.siteId, title: ev.title || ev.key, date: ev.date || '', time: evTime(ev.key), url: eventUrlOf(ev),
      info: infoOf(ev),
      archived: archived.has(ev.key), currency: currencyOf(ev), cats: ev.cats || {},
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
      vgSectors: (ev.viagogo && ev.viagogo.sectors) || null,
      priceCurrency: eventCurrencyOf(ev)
    };
  }).sort((a, b) => byNearest(now)(a, b) || a.num - b.num);
  for (const ev of events) ev.tone = tone(ev.worst);

  /* the team's last sales from viagogo's "just sold" toast, newest first. An
   * event's are the ones matched to it when saved, or sold from the viagogo
   * event one of your listings for it is on. */
  const vgIdsOf = {};
  for (const l of Object.values(m.listings)) if (l.eventKey && l.vgEventId) (vgIdsOf[l.eventKey] = vgIdsOf[l.eventKey] || new Set()).add(l.vgEventId);
  const lastSales = Object.values(m.lastSales || {}).map(s => {
    const ev = s.eventKey ? m.events[s.eventKey] : null;
    const sec = ev && s.sectorId ? sectorOf(ev, s.sectorId) : null;
    return Object.assign({}, s, {
      eventNum: ev ? ev.num : null, eventTitle: ev ? SK.util.eventInfo(ev).name : '', code: sec ? sec.code : ''
    });
  }).sort((a, b) => b.firstSeen - a.firstSeen);
  /* the viagogo event each tracked one is sold on, for its Sell button: the
   * one most of the team's listings, sales and last sales for it point at */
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
    const ids = vgIdsOf[ev.key];
    ev.lastSales = lastSales.filter(s => s.eventKey === ev.key || (ids && s.vgEventId && ids.has(s.vgEventId)));
    const votes = Object.entries(vgVotes[ev.key] || {}).sort((a, b) => b[1] - a[1]);
    ev.vgEventId = votes.length ? votes[0][0] : '';
    ev.sellUrl = ev.vgEventId ? SK.lastSales.sellUrl(ev.vgEventId) : '';
  }

  const listings = Object.values(m.listings).filter(l => l.userId === me && !hiddenListings[l.id]).map(l => {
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
      currency: l.currency, price: l.price, tickets: l.tickets, payout: l.payout,
      buyPrice: l.buyPrice, buyCurrency: l.buyCurrency,
      sectorName: (sectorOf(ev, sectorId) || {}).name || l.section,
      sectorUrl: ev && sectorId ? sectorUrlOf(ev, sectorOf(ev, sectorId)) : '',
      teamPrices: ev && sectorId ? teamPricesAt(ev.key, sectorId) : [],
      state: listingState(l, r, ev),
      statusKind: SK.viagogo.listingStatus(l.status),
      market: l.market || 'viagogo',
      /* a StubHub listing is typed by hand: no link (its seller pages are not known here) */
      url: l.market === 'stubhub' ? '' : SK.util.viagogoUrl(l.id),
      buy, money: moneyOf(m, l, buy, now)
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
      buy, money: saleMoneyOf(s, buy)
    });
  }).sort((a, b) => String(b.soldOn).localeCompare(String(a.soldOn)));

  /* the team's stored viagogo event scans (the last 7 days) and the daily
   * records of older days, one entry per viagogo event, newest first; an
   * event with only daily records is listed too (latest: null); a tracked
   * event's is on it too */
  const byVg = {};
  const vgOf = id => (byVg[id] = byVg[id] || { scans: [], days: [] });
  for (const x of Object.values(m.vgScans || {})) vgOf(x.eventId).scans.push(x);
  for (const d of Object.values(m.vgDays || {})) vgOf(d.eventId).days.push(d);
  const vgEvents = Object.entries(byVg).map(([vgEventId, { scans: list, days }]) => {
    list.sort((a, b) => b.at - a.at);
    days.sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
    const first = list[0] || days[0];
    const ev = events.find(e => list.some(x => x.eventKey === e.key) || days.some(d => d.eventKey === e.key)) || events.find(e => e.vgEventId === vgEventId) || null;
    return {
      vgEventId, name: first.name || (ev ? ev.info.name : ''), start: first.start,
      eventKey: ev ? ev.key : null, eventNum: ev ? ev.num : null, time: ev ? ev.time : eventTime(first.start, now),
      scans: list, latest: list[0] || null, days, url: 'https://www.viagogo.com/E-' + vgEventId,
      newestAt: list.length ? list[0].at : days.length ? Date.parse(days[0].day + 'T23:59:59Z') : 0
    };
  }).sort((a, b) => b.newestAt - a.newestAt);
  for (const ev of events) ev.vgScans = vgEvents.find(g => g.eventKey === ev.key) || null;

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
    lekOf, rateNow, isPaid: SK.sales.isPaid, now, takeOff: vital.items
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

  /* where each sale's money stands (core/stages.js) */
  for (const s of sales) s.stage = SK.stages.saleStage(s, { eventAt: s.time, deposited: !!(s.money && s.money.depositId), now });
  const pipeline = pipelineOf(sales);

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
  const bankDeposits = deposits.map(d => {
    const paid = depositSales.filter(k => k.depositId === d.id).map(k => saleById[k.saleId]).filter(Boolean)
      .sort((a, b) => String(a.soldOn).localeCompare(String(b.soldOn)));
    const salesAmount = Math.round(paid.reduce((n, s) => n + (Number(s.amount) || 0), 0) * 100) / 100;
    return Object.assign({}, d, {
      sales: paid, salesAmount, fee: paid.length ? Math.round((salesAmount - (Number(d.amount) || 0)) * 100) / 100 : 0,
      rate: Number(d.rate) > 0 ? Number(d.rate) : Number(d.amount) > 0 ? d.amountAll / d.amount : null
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
    bankedL: bankDeposits.reduce((n, d) => n + (Number(d.amountAll) || 0), 0)
  };

  /* teammates' active listings: their price and tickets, never their payout */
  const teamListings = Object.values(m.teamPrices)
    .filter(t => t.userId !== me && ACTIVE_LISTING.test(t.status || 'active'))
    .map(t => Object.assign({}, t, { owner: ownerName(t.userId) }));

  return {
    me, settings, events, requests, listings, sales, lastSales, devices, team, teamListings, accounts, purchases, tickets, vgEvents, inventory, bank, pipeline,
    open, attention, vital, shares,
    /* lots teammates share tickets of with you (theirs: purchase.partner) */
    sharedPurchases: partnerLots,
    pcsOnline: devices.filter(d => d.online),
    /* the Seat Tracker version every PC must run (shared in a PC's Updates section) */
    requiredUpdate: required,
    snoozeUntil: (m.profiles[me] || {}).snoozeUntil || 0,
    displayName: ownerName(me),
    alerts: m.alerts || [],
    fx: { day: today.day, rates: today.rates, manual: today.manual },
    pulledAt: m.pulledAt || 0
  };
}
