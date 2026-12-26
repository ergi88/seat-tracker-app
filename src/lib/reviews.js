/* ------------------------------------------------------------------
 * Lot review (the extension's docs/plans/lot-review.md): how each of your
 * lots turned out, for the lot sheet's "How it went" card and Money →
 * Review. The math is the extension's core/reviews.js (SK.reviews); this
 * file finds, for each lot, what it needs from the view (lib/model.js) and
 * the raw rows (store.mirror: the listings' price history):
 *
 *   money     its cost and payout in lek (the lot's own figures, as the lot
 *             sheet shows them; your own tickets only, LR8), the expected
 *             payout in lek at the rate of the day it was bought (LR3)
 *   state     'done' (every ticket sold, or the event over: LR5),
 *             'progress' (some sold), 'open' (none sold yet)
 *   timeline  its asking price per day, from the history of the listings
 *             that held its tickets
 *   market    its section on the event per day, from the team's daily
 *             records and stored scans, each day with viagogo's r
 *   analyses  tooDear (1), atOnce (2), style (5), days held
 *
 * Yours only: lots a teammate holds for you, or shares with you, are left
 * out (their expected payout is not yours to type).
 * ------------------------------------------------------------------ */
import { SK } from './sk.js';
import { lekOn } from './model.js';
import { expectLocked } from './lots.js';

const R = () => SK.reviews;
const fin = n => typeof n === 'number' && Number.isFinite(n);
const day10 = v => String(v || '').slice(0, 10);

/* the event of a lot's group: the view's tracked event, or nothing */
const eventOf = (v, g) => (g && g.eventKey ? (v.events || []).find(e => e.key === g.eventKey) || null : null);

/* where the event is: its venue's name, else what its info or a sale says */
function venueOf(v, ev, lot) {
  if (ev && ev.venueId) {
    const x = (v.venues || []).find(y => y.id === ev.venueId);
    if (x && x.name) return x.name;
  }
  if (ev && ev.venue && typeof ev.venue === 'object' && ev.venue.name) return ev.venue.name;
  if (ev && ev.info && ev.info.venue) return String(ev.info.venue);
  const s = (lot.sales || []).map(x => x.sale && x.sale.venue).find(Boolean);
  return s ? String(s) : '';
}

/* the platform event's daily records and stored scans (viagogo) */
function scansOf(v, ev, g) {
  const g2 = ev && ev.vgScans ? ev.vgScans
    : (v.vgEvents || []).find(x => x.market === 'viagogo' && g && g.vgEventId && String(x.vgEventId) === String(g.vgEventId)) || null;
  return { records: g2 ? g2.days || [] : [], scans: g2 ? g2.scans || [] : [] };
}

/* the listings that held a lot's tickets, as raw rows (with history) */
function listingsOf(lot, m) {
  const ids = new Set();
  for (const o of lot.on || []) { if (o.listing) ids.add(String(o.listing.id)); else if (o.listingId) ids.add(String(o.listingId)); }
  for (const x of lot.sales || []) { if (x.listing) ids.add(String(x.listing.id)); if (x.sale && x.sale.listingId) ids.add(String(x.sale.listingId)); }
  for (const e of lot.tickets || []) for (const l of e.listings || []) ids.add(String(l.id));
  return [...ids].map(id => (m.listings || {})[id]).filter(Boolean);
}

/* k (the sales view's price ÷ the listing's) for an event: your sales the
 * market's last sales name by listing */
function kOf(m, ev, lastSales) {
  if (!ev) return null;
  const byListing = {};
  for (const s of lastSales || []) if (s.listingId) byListing[String(s.listingId)] = s;
  const pairs = [];
  for (const s of Object.values(m.sales || {})) {
    if (s.eventKey !== ev.key || !s.listingId) continue;
    const ls = byListing[String(s.listingId)];
    const l = (m.listings || {})[String(s.listingId)];
    if (!ls || !l) continue;
    /* the listing's price on the day it sold: its history, else now */
    const when = Date.parse(day10(s.soldOn) + 'T23:59:59Z');
    let real = Number(l.price);
    for (const e of l.history || []) { const at = typeof e.at === 'number' ? e.at : Date.parse(e.at); if (at <= when && Number(e.price) > 0) real = Number(e.price); }
    if (real > 0 && Number(ls.price) > 0) pairs.push({ shown: Number(ls.price), real });
  }
  return R().lastSalesK(pairs);
}

/* -> one lot's review, or null (not yours, nothing to say) */
function reviewOf(v, m, lot, g, now) {
  const p = lot.p;
  if (!lot.mine || p.held || p.partner || (v.me && p.userId && p.userId !== v.me)) return null;
  const Rv = R();
  const fig = lot.own || lot;
  const qty = Number(fig.qty) || 0;
  if (!(qty > 0)) return null;
  const ev = eventOf(v, g);
  const past = !!(g && g.past);
  const sold = Number(fig.sold) || 0;
  const unsold = past ? Math.max(0, qty - sold) : 0;
  const state = past || sold >= qty ? 'done' : sold > 0 ? 'progress' : 'open';

  /* money: the lot's own figures (lek) */
  const costL = fin(fig.costL) ? fig.costL : fin(lot.each) ? lot.each * qty : null;
  const payoutL = fin(fig.payoutL) ? fig.payoutL : 0;
  const share = lot.qty > 0 ? qty / lot.qty : 1;
  const expectIn = Number(p.expectPayout) > 0 ? Number(p.expectPayout) : null;
  const expectL = expectIn === null ? null : (p.currency === 'ALL' ? expectIn : lekOn(m, expectIn, p.currency, p.boughtOn)) * share;

  /* the days it sold on: its sales, and what went elsewhere */
  const saleDays = [];
  for (const x of lot.sales || []) if (x.sale && x.sale.soldOn) saleDays.push({ day: day10(x.sale.soldOn), qty: x.qty, sale: x.sale });
  for (const x of lot.other || []) if (x.on) saleDays.push({ day: day10(x.on), qty: Number(x.qty) || 0, other: x });
  saleDays.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  const firstSale = saleDays.length ? saleDays[0].day : '';
  const lastSale = saleDays.length ? saleDays[saleDays.length - 1].day : '';
  /* typed after its first sale (another device, or before the lock): not
   * judged against (T1). A lot made after you sold (you often sell first and
   * buy after) has it from the start: typed with the lot, it counts. */
  const withLot = fin(p.createdAt) && p.createdAt > 0 && fin(p.expectAt) && p.expectAt - p.createdAt < 3600000;
  const late = expectIn !== null && !!firstSale && fin(p.expectAt) && !withLot && p.expectAt > Date.parse(firstSale + 'T23:59:59Z');
  const eventDay = g && fin(g.time) ? Rv.dayKey(g.time) : '';
  const doneOn = state !== 'done' ? '' : past && sold < qty ? eventDay : lastSale || eventDay;

  const outcome = state === 'done' && fin(costL)
    ? Rv.outcomeOf({ costL, payoutL, expectL: late ? null : expectL })
    : null;
  const sofar = state === 'progress' && fin(costL) ? { payoutL, profitL: payoutL - costL * (sold / qty), soldQty: sold } : null;

  /* its asking price per day, and its section's market */
  const raw = listingsOf(lot, m);
  const today = Rv.dayKey(now);
  const until = eventDay && eventDay < today ? eventDay : today;
  const tl = Rv.timelineOf(raw, { until });
  const currency = tl.currency || (raw[0] && raw[0].currency) || 'USD';
  const section = (raw.find(l => l.section) || {}).section || p.section || lot.code || '';
  const { records, scans } = scansOf(v, ev, g);
  const market = Rv.marketOf({ records, scans, section, currency });
  const cmpR = ev ? Object.values(m.priceCmp || {}).filter(c => c.event_key === ev.key && Number(c.r) > 0).map(c => Number(c.r)) : [];
  Rv.fillR(market, Rv.eventR(records, scans) || Rv.median(cmpR));
  const hasMarket = Object.keys(market).length > 0;

  /* its sales at their listing prices (the price that day) */
  const priceOn = day => { let x = null; for (const d of tl.days) { if (d.day <= day) x = d.price; else break; } return x; };
  const sales = saleDays.filter(s => s.sale).map(s => ({ day: s.day, price: priceOn(s.day) })).filter(s => s.price > 0);

  const tooDear = state === 'done' ? Rv.tooDear({ timeline: tl.days, market, outcome, unsold, sales }) : null;
  const style = state === 'done' ? Rv.styleOf({ timeline: tl.days, market, eventDay }) : null;

  /* would selling at once have paid more? (LR10) */
  const secK = Rv.secKey(section);
  const evSales = ev ? (ev.lastSales || []) : [];
  const k = kOf(m, ev, evSales);
  const lastSales = evSales.filter(s => Rv.secKey(s.section) === secK && fin(s.firstSeen)).map(s => ({ day: Rv.dayKey(s.firstSeen), price: Number(s.price), tickets: Number(s.tickets) || 1 }));
  const once = p.boughtOn ? Rv.sellAtOnce({ boughtOn: p.boughtOn, market, lastSales, k, qty, keep: SK.profit.keepOf('viagogo') }) : null;
  const atOnceL = once ? lekOn(m, once.payout, currency, p.boughtOn) : null;

  /* days held: bought to its last sale */
  const days = lastSale && p.boughtOn ? Rv.daysBetween(p.boughtOn, lastSale) : null;

  /* the market's sell-through over the days it was listed, and your price against the section's */
  let mkt = null, vsMarket = null;
  if (tl.days.length && hasMarket) {
    const listed = tl.days.map(d => market[d.day]).filter(Boolean);
    if (listed.length) {
      const offer = listed[0].offer + listed.slice(1).reduce((n2, d) => n2 + d.added, 0);
      mkt = { sold: listed.reduce((n2, d) => n2 + d.soldT, 0), offer };
    }
    const secSold = Rv.sectionSold(market, tl.days[0].day, tl.days[tl.days.length - 1].day);
    const mine = sales.length ? sales.reduce((n2, s) => n2 + s.price, 0) / sales.length : null;
    if (mine !== null && secSold.avg > 0) vsMarket = mine / secSold.avg;
  }

  return {
    id: lot.id, lot, p, ev, eventKey: g ? g.key : null, eventName: (g && g.name) || p.eventTitle || '', eventNum: g ? g.num : null,
    venue: venueOf(v, ev, lot), section, code: lot.code || p.section || '', currency,
    qty, sold, unsold, state, doneOn, boughtOn: day10(p.boughtOn), firstSale, lastSale, eventDay,
    costL, payoutL, costEach: fin(costL) ? costL / qty : null,
    expectIn, expectCurrency: p.currency, expectL, late, locked: expectLocked(lot),
    outcome, sofar, timeline: tl, market, hasMarket, tooDear, style, atOnce: once, atOnceL, days, mkt, vsMarket,
    bought: qty
  };
}

/* -> { lots: [review], byId } every lot of yours, with its review */
export function reviewsOf(v, m, { now = Date.now() } = {}) {
  const out = { lots: [], byId: {} };
  if (!v || !m || !v.inventory || !SK.reviews) return out;
  for (const g of v.inventory.groups || []) {
    for (const lot of g.lots || []) {
      const r = reviewOf(v, m, lot, g, now);
      if (!r) continue;
      out.lots.push(r);
      out.byId[r.id] = r;
    }
  }
  return out;
}

/* one lot's review (the lot sheet's card) */
export function lotReview(v, m, id, opts) {
  if (!v || !m || !v.inventory) return null;
  const lot = v.inventory.lotById[id];
  if (!lot) return null;
  const g = v.inventory.byKey[lot.key] || null;
  return reviewOf(v, m, lot, g, (opts && opts.now) || Date.now());
}

/* ---------------- Money → Review ---------------- */

export const PERIODS = [['30', '30 days'], ['90', '90 days'], ['all', 'All time']];
export const DEFAULT_PERIOD = '90';
export function periodFrom(period, now = Date.now()) {
  if (period === 'all') return '';
  const n = Number(period) || 90;
  return new Date(now - n * 86400000).toISOString().slice(0, 10);
}

/* The patterns over the period's finished lots.
 * -> { done: [review] (oldest first), progress, open, total, strip, advice,
 *      held, venues, bands, styles, events: [{ name, before }], bandsOf } */
export function reviewBook(all, { period = DEFAULT_PERIOD, now = Date.now(), filter = () => true } = {}) {
  const Rv = R();
  const from = periodFrom(period, now);
  const lots = (all || []).filter(filter);
  const done = lots.filter(r => r.state === 'done' && r.outcome && (!from || r.doneOn >= from))
    .sort((a, b) => (a.doneOn < b.doneOn ? -1 : a.doneOn > b.doneOn ? 1 : 0));
  const bands = Rv.bandsOf(done.map(r => r.costEach));
  for (const r of done) r.band = bands && fin(r.costEach) ? Rv.bandOf(r.costEach, bands) : null;

  const heldGroups = Rv.groupBy(done.filter(r => fin(r.days) && r.sold > 0), r => {
    const h = Rv.heldGroup(r.days);
    return h ? { key: h.key, label: h.label, order: Rv.HELD.indexOf(h) } : null;
  }).sort((a, b) => a.order - b.order);
  const venueGroups = Rv.groupBy(done, r => (r.venue ? { key: r.venue.toLowerCase(), label: r.venue } : null))
    .sort((a, b) => b.stats.n - a.stats.n || a.label.localeCompare(b.label));
  const bandGroups = Rv.groupBy(done, r => (r.band ? { key: r.band.key, label: r.band.label, order: r.band.index } : null))
    .sort((a, b) => a.order - b.order);
  const styleGroups = Rv.groupBy(done, r => (r.style ? { key: r.style.style, label: Rv.STYLE[r.style.style], order: Rv.STYLES.indexOf(r.style.style) } : null))
    .sort((a, b) => a.order - b.order);

  /* each event of the period's lots: its price by days before it */
  const seen = new Map();
  for (const r of done) {
    if (!r.ev || !r.eventDay || seen.has(r.ev.key)) continue;
    const recs = (r.ev.vgScans && r.ev.vgScans.days) || [];
    if (!recs.length) continue;
    seen.set(r.ev.key, { key: r.ev.key, name: r.eventName, num: r.eventNum, before: Rv.beforeBuckets(recs, r.eventDay) });
  }

  return {
    done, progress: lots.filter(r => r.state === 'progress'), open: lots.filter(r => r.state === 'open'),
    total: Rv.statsOf(done), strip: Rv.strip(done),
    advice: Rv.adviceOf({ lots: done, held: heldGroups, venues: venueGroups, bands: bandGroups }),
    held: heldGroups, venues: venueGroups, bands: bandGroups, styles: styleGroups, bandsOf: bands,
    events: [...seen.values()].filter(e => e.before.buckets.some(b => b.avg !== null)),
    enough: done.length >= Rv.MIN_LOTS
  };
}
