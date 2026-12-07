/* ------------------------------------------------------------------
 * A saved viagogo event scan, filtered the way the extension's event
 * drawer filters the live one: By section or By price, search, only my
 * listings, only instant download, sort, stands, tickets and sector price;
 * what changed between two saved scans; and three or more side by side.
 * The figures are the drawer's own (core/market.js).
 * ------------------------------------------------------------------ */
import { SK } from './sk.js';

const M = () => SK.market;

/* the ticket choices: any, exactly one, 1 to 10, more than 10 */
export const QTYS = [0, 'single', 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 'over10'];
export const qtyLabel = n => ({ 0: 'Any', single: 'Single', over10: '10+' })[n] || String(n);

export const SORTS = [['section', 'Section'], ['gap', 'Biggest gap'], ['cheapest', 'Cheapest'], ['listings', 'Most listings']];

export const DIFF_KINDS = [
  ['all', 'All changes', () => true],
  ['new', 'New', c => c.kind === 'new'],
  ['gone', 'Removed', c => c.kind === 'gone'],
  ['down', 'Cheaper', c => c.delta < 0],
  ['up', 'Dearer', c => c.delta > 0],
  ['qty', 'Tickets', c => !!c.qty]
];
export const kindTest = k => (DIFF_KINDS.find(x => x[0] === k) || DIFF_KINDS[0])[2];

/* ---------------- stands (eBileta at Air Albania) ----------------- */
export const STAND_LABEL = { N: 'N', E: 'E', S: 'S', V: 'V', W: 'W', corner: 'Corners', other: 'Other' };
export const standKey = label => (SK.ebileta && SK.ebileta.standOf(label)) || 'other';
export const inStands = (stands, label) => !(stands || []).length || stands.includes(standKey(label));

/* on a tracked eBileta event, or when most sections are named like its sectors */
export function standsHere(list, ev) {
  if (!SK.ebileta || !list.length) return false;
  const named = list.filter(s => standKey(s.label) !== 'other').length;
  if (ev && ev.site === 'ebileta') return named > 0;
  return list.length >= 4 && named >= list.length * 0.6;
}

/* the stand chips: every stand, how many sections each has here */
export function standChoices(list) {
  const keys = [...SK.ebileta.STANDS, 'corner'];
  if (list.some(s => standKey(s.label) === 'other')) keys.push('other');
  return keys.map(k => ({ key: k, label: STAND_LABEL[k], sections: list.filter(s => standKey(s.label) === k).map(s => s.label) }));
}

/* ---------------- the tracked event's sector for a section ---------- */
/* market: whose section name it is (viagogo's learned picks are viagogo's only) */
export function sectorOf(ev, label, market = 'viagogo') {
  if (!ev) return null;
  const r = SK.viagogo.sectorFor({ site: ev.site, sectors: ev.sectors, viagogo: { sectors: market === 'stubhub' ? {} : ev.vgSectors || {} } }, label, market);
  return ['matched', 'remembered'].includes(r.how) ? ev.sectors.find(x => x.code === r.code) || null : null;
}

/* the sector prices of the sections shown, cheapest first, and the
 * sections without one last: [{ amount, currency, sections }] */
export function sectorPrices(list, ev, market) {
  if (!ev) return [];
  const by = new Map(), none = [];
  for (const s of list) {
    const sec = sectorOf(ev, s.label, market);
    const p = sec && sec.price && sec.price.amount > 0 ? sec.price : null;
    if (!p) { none.push(s); continue; }
    const k = `${p.amount} ${p.currency}`;
    if (!by.has(k)) by.set(k, { amount: p.amount, currency: p.currency, sections: [] });
    by.get(k).sections.push(s);
  }
  const out = [...by.values()].sort((a, b) => a.amount - b.amount);
  if (none.length && out.length) out.push({ amount: -1, currency: '', sections: none });
  return out;
}

/* the sections whose name, or one of whose listing IDs, has what was typed */
export function search(list, query) {
  const q = String(query || '').trim();
  if (!q) return list;
  const k = SK.util.normKey(q);
  const id = q.replace(/\D/g, '');
  return list.filter(s => SK.util.normKey(s.label).includes(k) || (id.length >= 3 && s.rows.some(r => String(r.id).includes(id))));
}

/* One saved scan through the drawer's filters.
 * opts = { layout, q, onlyMine, instant, sort, qty, price, stands }
 * ctx  = { ev (the tracked event, or null), bought (listing ids whose request is Bought), market }
 * -> { totals, all, sections, standsOn, stands, groups, group, found } */
export function listingsOf(scan, opts, ctx = {}) {
  const store = M().storeOf(scan);
  const bought = ctx.bought || new Set();
  const shown = opts.instant ? M().onlyInstant(store, r => !!r.mine && bought.has(String(r.id))) : store;
  const totals = M().totals(shown);
  const all = opts.instant ? M().totals(store) : null;
  const list = M().sectionsView(shown, { onlyMine: !!opts.onlyMine, sort: opts.sort || 'section' });
  const matched = search(list, opts.q);
  const standsOn = standsHere(matched, ctx.ev);
  const sections = standsOn ? matched.filter(s => inStands(opts.stands, s.label)) : matched;
  const out = { totals, all, matched, sections, standsOn, stands: standsOn ? standChoices(matched) : [], groups: [], group: null, found: [] };
  if (opts.layout === 'price') {
    out.groups = sectorPrices(sections, ctx.ev, ctx.market);
    out.group = opts.price ? out.groups.find(g => g.amount === opts.price) || null : null;
    out.found = M().byPrice(out.group ? out.group.sections : sections, opts.qty || 0);
  }
  return out;
}

/* What changed from the older saved scan to the newer, filtered.
 * opts = { kind, onlyChanged, stands } -> diffScans' answer plus { sections, standsOn, stands, counts } */
export function changesOf(older, newer, opts, ctx = {}) {
  const d = M().diffScans(older, newer);
  const test = kindTest(opts.kind);
  const standsOn = standsHere(d.sections, ctx.ev);
  let sections = standsOn ? d.sections.filter(s => inStands(opts.stands, s.label)) : d.sections;
  const all = (opts.kind || 'all') === 'all';
  if (opts.onlyChanged !== false || !all) sections = sections.filter(s => d.changes.some(c => c.k === s.key && test(c)) || (all && s.status));
  const counts = Object.fromEntries(DIFF_KINDS.map(([k, , t]) => [k, d.changes.filter(t).length]));
  const order = { new: 0, gone: 1, changed: 2 };
  const changesIn = key => d.changes.filter(c => c.k === key && test(c))
    .sort((x, y) => order[x.kind] - order[y.kind] || (x.b || x.a).price - (y.b || y.a).price);
  return Object.assign({}, d, { shown: sections, standsOn, stands: standsOn ? standChoices(d.sections) : [], counts, changesIn });
}

/* Three or more saved scans side by side, oldest first (core/market.js
 * compareScans): each section's cheapest and listings in every scan, and
 * each listing followed from scan to scan.
 * opts = { onlyChanged, stands } -> compareScans' answer plus { shown, standsOn, stands, tracksIn } */
export function timelineOf(scans, opts, ctx = {}) {
  const T = M().compareScans(scans);
  const standsOn = standsHere(T.sections, ctx.ev);
  let shown = standsOn ? T.sections.filter(s => inStands(opts.stands, s.label)) : T.sections;
  if (opts.onlyChanged !== false) shown = shown.filter(s => s.changed);
  const tracksIn = key => T.tracks.filter(t => t.key === key);
  return Object.assign({}, T, { shown, standsOn, stands: standsOn ? standChoices(T.sections) : [], tracksIn });
}

/* "1–4" or "6"; "?" when it was not read */
export const qtyText = r => (r.qtyMax ? (r.qtyMin && r.qtyMin !== r.qtyMax ? `${r.qtyMin}–${r.qtyMax}` : String(r.qtyMax)) : '?');
export const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th');
export const currencyOf = scan => ((scan && scan.rows || []).find(r => r.currency) || {}).currency || 'USD';

/* "sell 2 tickets", "are single tickets", "sell more than 10 tickets" */
export const qtyWords = n => SK.market.qtyWords(n);

/* The daily records of one viagogo event, newest first, as table rows: each
 * day's main kind (signed in or out, currency) as its last scan had it, the
 * cheapest price seen, and estimated sales (listings gone and tickets fewer
 * between stored scans: a listing taken down counts too) with their average
 * price per ticket. -> [{ day, scans, listings, tickets, low, soldTickets,
 * avgSold, added, gaps, currency }] */
export function daysTable(days) {
  const out = [];
  for (const d of days || []) {
    const s = d && d.summary;
    const k = s && s.kinds && s.kinds[s.main];
    if (!k) continue;
    out.push({
      day: d.day, scans: d.scans, listings: k.last ? k.last.listings : 0, tickets: k.last ? k.last.tickets : 0,
      low: k.low, soldTickets: k.sold.tickets,
      avgSold: k.sold.tickets ? Math.round(k.sold.value / k.sold.tickets * 100) / 100 : null,
      added: k.added.listings, gaps: k.gaps, currency: String(s.main).split('|')[1] || 'USD'
    });
  }
  return out.sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
}

/* ---------------- one list, both platforms --------------------------
 * The extension's docs/plans/stubhub.md phase 3: a scan of one platform
 * and the other platform's newest stored scan as one list (core/market.js
 * mergeScans: dollars at each scan's day, rank per platform, cheapest
 * anywhere, look-alikes counted once), and the map's Market mode. */
export const PLATS = [['all', 'All'], ['viagogo', 'viagogo'], ['stubhub', 'StubHub']];

/* what mergeScans needs of an app event to map section names to sectors */
const evForMerge = ev => (ev ? { key: ev.key, site: ev.site, sectors: ev.sectors || [], names: ev.names || [], venueId: ev.venueId || null, viagogo: { sectors: ev.vgSectors || {} } } : null);

/* own: the scan shown (with rows); other: the other platform's newest (with
 * rows, or null). opts = { only ('all' | 'viagogo' | 'stubhub'), q, onlyMine,
 * sort ('section' | 'cheapest' | 'listings') }; ctx = { ev, toUsd, now }
 * -> mergeScans' answer plus { shown } (the sections after the filters) */
export function mergedOf(own, other, opts = {}, ctx = {}) {
  const part = (x, isOwn) => x && { market: x.market || 'viagogo', own: isOwn, at: x.at || 0, rows: x.rows || [], complete: x.complete !== false };
  const m = M().mergeScans([part(own, true), part(other, false)].filter(Boolean), {
    ev: evForMerge(ctx.ev), toUsd: ctx.toUsd, now: ctx.now || Date.now(), only: opts.only && opts.only !== 'all' ? opts.only : null
  });
  const k = SK.util.normKey(opts.q || '');
  const digits = String(opts.q || '').replace(/\D/g, '');
  let shown = m.sections.filter(s => !k || SK.util.normKey(s.label).includes(k) || (digits.length >= 3 && s.rows.some(r => String(r.id).includes(digits))));
  if (opts.onlyMine) shown = shown.filter(s => s.rows.some(r => r.mine));
  const low = s => (s.cheapestUsd === null ? Infinity : s.cheapestUsd);
  if (opts.sort === 'cheapest') shown = shown.slice().sort((a, b) => low(a) - low(b));
  else if (opts.sort === 'listings') shown = shown.slice().sort((a, b) => b.listings - a.listings);
  return Object.assign({}, m, { shown });
}

/* The map's Market mode, from a merged list: each sector's cheapest (dollars)
 * and listings, by its code; tribunes (several sectors) apart, for their
 * outline (D5); names not mapped apart too, listed under the map.
 * -> { byCode: { <CODE>: { cheapest, listings, tickets, key } }, zones: [{ key, label, codes, cheapest, listings, tickets }],
 *      unmapped: [section], range: [low, high] | null } */
export function marketMapOf(merged) {
  const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const byCode = {}, zones = [], unmapped = [];
  const lows = [];
  for (const s of (merged && merged.sections) || []) {
    const x = { key: s.key, cheapest: s.cheapestUsd, listings: s.listings, tickets: s.tickets };
    if (s.cheapestUsd !== null && s.mapped) lows.push(s.cheapestUsd);   // the drawn ones only
    if (!s.mapped) unmapped.push(s);
    else if (s.codes.length === 1) byCode[norm(s.codes[0])] = x;
    else zones.push(Object.assign({ label: s.label, codes: s.codes }, x));
  }
  /* range: [cheapest, dearest, the three quartile cuts] of the drawn
   * sections, so one far dearer section does not paint the rest one colour */
  const sorted = lows.slice().sort((a, b) => a - b);
  const at = p => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  return { byCode, zones, unmapped, range: sorted.length ? [sorted[0], sorted[sorted.length - 1], [at(0.25), at(0.5), at(0.75)]] : null };
}

/* a section's colour on the Market map: m1 the event's cheapest quarter of
 * sections (red: cheap competition) … m4 the dearest quarter (green: room to
 * sell), the owner's pick (2026-12-06); none: no listing. Without quartile
 * cuts, a straight line from the cheapest to the dearest. */
export function marketTone(cheapest, range) {
  if (cheapest === null || cheapest === undefined || !range) return 'none';
  const [lo, hi, cuts] = range;
  if (!(hi > lo)) return 'm2';
  const [a, b, c] = cuts || [lo + (hi - lo) / 4, lo + (hi - lo) / 2, lo + (hi - lo) * 3 / 4];
  return cheapest < a ? 'm1' : cheapest < b ? 'm2' : cheapest < c ? 'm3' : 'm4';
}
