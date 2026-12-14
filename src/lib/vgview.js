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

export const SORTS = [['section', 'Section'], ['gap', 'Biggest gap'], ['cheapest', 'Cheapest'], ['listings', 'Most listings'], ['score', 'Best score']];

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

/* ---------------- the tracked event's sector for a viagogo section --- */
export function sectorOf(ev, label) {
  if (!ev) return null;
  const r = SK.viagogo.sectorFor({ site: ev.site, sectors: ev.sectors, viagogo: { sectors: ev.vgSectors || {} } }, label);
  return ['matched', 'remembered'].includes(r.how) ? ev.sectors.find(x => x.code === r.code) || null : null;
}

/* the sector prices of the sections shown, cheapest first, and the
 * sections without one last: [{ amount, currency, sections }] */
export function sectorPrices(list, ev) {
  if (!ev) return [];
  const by = new Map(), none = [];
  for (const s of list) {
    const sec = sectorOf(ev, s.label);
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
 * opts = { layout, q, onlyMine, instant, sort, qty, price, stands, minScore }
 * ctx  = { ev (the tracked event, or null), bought (listing ids whose request is Bought),
 *          score (scoreOf's answer: the Best score sort, the Score filter) }
 * -> { totals, all, sections, standsOn, stands, groups, group, found, minScore } */
export function listingsOf(scan, opts, ctx = {}) {
  const store = M().storeOf(scan);
  const bought = ctx.bought || new Set();
  const shown = opts.instant ? M().onlyInstant(store, r => !!r.mine && bought.has(String(r.id))) : store;
  const totals = M().totals(shown);
  const all = opts.instant ? M().totals(store) : null;
  const sc = ctx.score || null;
  const secScore = s => { const x = sc && sc.sections[s.key]; return x && x.score !== null ? x.score : null; };
  const list = M().sectionsView(shown, { onlyMine: !!opts.onlyMine, sort: opts.sort || 'section', scoreOf: secScore });
  const matched = search(list, opts.q);
  const standsOn = standsHere(matched, ctx.ev);
  const inStand = standsOn ? matched.filter(s => inStands(opts.stands, s.label)) : matched;
  /* the Score filter, once something has a score: By section a section's score, By price each listing's own */
  const min = sc && sc.state === 'scored' && Number(opts.minScore) > 0 ? Number(opts.minScore) : 0;
  const sections = min && opts.layout !== 'price' ? inStand.filter(s => secScore(s) !== null && secScore(s) >= min) : inStand;
  const out = { totals, all, matched, sections, standsOn, stands: standsOn ? standChoices(matched) : [], groups: [], group: null, found: [], minScore: min };
  if (opts.layout === 'price') {
    out.groups = sectorPrices(sections, ctx.ev);
    out.group = opts.price ? out.groups.find(g => g.amount === opts.price) || null : null;
    const found = M().byPrice(out.group ? out.group.sections : sections, opts.qty || 0);
    /* a stored score keeps no listing scores: the filter needs them */
    out.found = min && sc.listings ? found.filter(r => { const x = sc.listings[String(r.id)]; return !!x && x.score >= min; }) : found;
  }
  return out;
}

/* ---------------- the listing score (docs/plans/listing-score.md) ---- *
 * As the drawer works it out (content/sites/viagogo-event.js scoreOf): a
 * section's face value is the tracked event's price list or the site's own
 * price, never what someone paid (a range: its dearest, as a split
 * section); the margin is measured on the team's listings in the scan, else
 * an earlier stored scan's, else the team's setting; demand from the stored
 * scans before it (their deltas), else viagogo's last sales. A section is
 * scored with the team's price for it, else the dearest of the event's; one
 * the team's prices leave out takes the face value stored with the scan (a
 * PC's face code or Use here price). With no tracked event, or without its rows:
 * the score stored with the scan. */
export function faceOfSection(ev, label) {
  if (!ev) return null;
  /* the team's price for the section (Save for team, listing-score.md 15.3),
     else the dearest the event knows; every known price kept, for the labels */
  const sec = sectorOf(ev, label);
  const t = ev.vgFaces && ev.vgFaces[SK.viagogo.sectionKey(label)];
  const picked = t && Number(t.amount) > 0 ? { amount: Number(t.amount), currency: t.currency, from: 'team' } : null;
  return SK.score.sectionFace(sec ? SK.score.knownPricesOf(sec.price) : [], picked);
}

/* "x0.46–1.9" across a section's several prices (listing-score.md 15.2), else "x1.4" */
export const multText = x => {
  if (!x || !Number.isFinite(x.mult)) return '—';
  return x.range ? `${SK.face.multText(x.range[0])}–${SK.face.multText(x.range[1]).slice(1)}` : SK.face.multText(x.mult);
};

/* "($100.00)": what a listing is listed at, the shown price plus the
 * margin the scan is scored with ("$80 x1.8 ($100)", owner 2026-12-13) */
export function listedText(r, S, money) {
  if (!r || r.sold || !(r.price > 0) || !S || !S.margin) return '';
  return `(${money(SK.score.listedPrice(r.price, S.margin.pct), r.currency)})`;
}

/* how a listing's multiplier is made, for its tooltip: shown + margin =
 * listed, less the cut, ÷ face; then its score and the margin line */
export function multTitle(r, S, settings, rates, money) {
  if (!r || !S || !S.margin) return '';
  const sec = S.sections ? S.sections[M().keyOf(r)] : null;
  const lines = SK.score.multWhy({ price: r.price, currency: r.currency, margin: S.margin.pct, cut: settings.cut,
    face: sec ? sec.face : null, faceCur: sec ? sec.faceCur : null, rates }, money);
  const x = S.listings && S.listings[String(r.id)];
  if (x) {
    if (x.range) lines.push(`${multText(x)} across the section's prices`);
    const f = sec ? faceInfo(sec, money) : null;
    lines.push(`Score ${SK.score.text(x.score, x.plus)}${f && f.why ? ` · face (${f.why})` : ''}`);
  }
  lines.push(SK.score.marginLine(S.margin, settings));
  return lines.join('\n');
}

/* a scored section's face value in words, why it is the one, and the
 * section's known prices as labels (the one in use marked)
 * -> { face, why, labels: [{ text, on }] } | null */
export function faceInfo(x, money) {
  if (!x || x.face === null || x.face === undefined) return null;
  const why = x.from === 'team' ? "the team's" : x.from === 'here' ? 'kept on a PC' : x.from === 'stored' ? 'stored with the scan' : x.split ? 'the dearest' : '';
  const labels = (x.prices || []).map(p => ({ text: money(p.amount, p.currency), on: p.currency === x.faceCur && Math.abs(p.amount - x.face) < 0.005 }));
  return { face: money(x.face, x.faceCur), why, labels };
}

/* your viagogo listings on this viagogo event and your teammates' (theirs on
 * the tracked event when they carry no viagogo event): the margin's matches */
export function teamListingsFor(v, vgEventId, ev) {
  const id = String(vgEventId || '');
  const own = ((v && v.listings) || []).filter(l => (l.market || 'viagogo') === 'viagogo' && String(l.vgEventId || '') === id)
    .map(l => ({ listingId: l.id, price: l.price, currency: l.currency }));
  const mates = ((v && v.teamListings) || []).filter(t => (t.vgEventId ? String(t.vgEventId) === id : !!ev && t.eventKey === ev.key))
    .map(t => ({ listingId: t.id, price: t.price, currency: t.currency }));
  return own.concat(mates).filter(x => x.price > 0);
}

/* The score stored with a scan (summary.score), shaped as scoreOf's answer:
 * no listing scores, the sections' labels from its rows when it has them. */
function snapshotScore(scan) {
  const s = scan && scan.summary && scan.summary.score;
  if (!s) return null;
  const labels = {};
  for (const r of scan.rows || []) if (r && r.k !== undefined && !labels[r.k]) labels[r.k] = r.label || '';
  const sections = {};
  for (const [k, x] of Object.entries(s.sections || {})) {
    sections[k] = { label: labels[k] || '', score: x.score === undefined ? null : x.score, plus: x.score === 100 && !!s.plus, mult: x.mult === undefined ? null : x.mult, face: x.face, faceCur: x.faceCur };
  }
  const best = Object.entries(sections).filter(([, x]) => x.score !== null).sort(([, a], [, b]) => b.score - a.score).slice(0, 3).map(([k]) => k);
  return { score: s.score, plus: !!s.plus, best, priced: s.priced || 0, of: s.of || 0, state: s.state || 'review', margin: s.margin || null, sections, listings: null, snapshot: true };
}

/* ctx = { ev, rates, settings (vgScore), teamListings, scans (this viagogo
 *         event's stored scans, with their summaries), lastSales }
 * -> SK.score.event's answer, or the stored score (snapshot: true), or null */
export function scoreOf(scan, ctx = {}) {
  if (!scan) return null;
  if (!ctx.ev || !Array.isArray(scan.rows)) return snapshotScore(scan);
  const S = SK.score;
  const store = M().storeOf(scan);
  const rows = scan.rows;
  const kind = M().kindOf({ signedIn: rows.some(r => !r.anon), rows });
  const settings = ctx.settings || SK.settings.normalize({}).vgScore;
  const rates = ctx.rates || {};
  /* the stored scans of its kind up to it: the score as it stood then */
  const before = (ctx.scans || []).filter(x => x.summary && x.summary.kind === kind && x.at <= scan.at);
  const margin = S.marginOf({
    rows, teamListings: ctx.teamListings || [], rates, kind, settings,
    snapshots: before.filter(x => x.at < scan.at && x.summary.score).map(x => ({ at: x.at, v: x.summary.score.v, kind, margin: x.summary.score.margin }))
  });
  const recent = before.filter(x => x.at >= scan.at - 7 * 864e5).map(x => x.summary);
  const sales = recent.length < 2 ? ctx.lastSales || null : null;
  const demand = {};
  for (const s of Object.values(store.sections)) {
    demand[s.key] = sales ? S.demandFromLastSales(sales, s.label, scan.at) : S.demandOf(recent, s.key, scan.at, kind);
  }
  /* a section the team's prices leave out but the drawer priced on its PC
     (a face code, Use here): the face value stored with the scan (spec 8) */
  const stored = (scan.summary && scan.summary.score && scan.summary.score.sections) || {};
  const storedFace = k => {
    const x = stored[k];
    return x && Number(x.face) > 0 && x.faceCur ? { amount: Number(x.face), currency: x.faceCur, split: false, from: 'stored' } : null;
  };
  return S.event(store, { faceOf: s => faceOfSection(ctx.ev, s.label) || storedFace(s.key), rates, margin, settings, demand, scanCurrency: currencyOf(scan) });
}

/* ---------------- the scans list: each event's newest stored score ---- */

/* the score stored with the newest scan (the list syncs without rows) */
export const listScore = g => {
  const s = g && g.latest && g.latest.summary && g.latest.summary.score;
  return s && s.state === 'scored' && Number.isFinite(s.score) ? s.score : null;
};
/* by: 'recent' (as they come: newest first) | 'score' (best first, the unscored last, as they come) */
export function sortGroups(groups, by) {
  const list = (groups || []).slice();
  if (by !== 'score') return list;
  const at = new Map(list.map((g, i) => [g, i]));
  return list.sort((a, b) => {
    const x = listScore(a), y = listScore(b);
    if (x === null && y === null) return at.get(a) - at.get(b);
    if (x === null) return 1;
    if (y === null) return -1;
    return y - x || at.get(a) - at.get(b);
  });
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
