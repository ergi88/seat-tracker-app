/* ------------------------------------------------------------------
 * The team's section names on the app's screens (core/names.js; the
 * extension's docs/plans/stubhub.md phase 1):
 *   - the listings per name for the Sectors tab's check: the newest stored
 *     viagogo scan's summary (fetched with its rows), else the newest daily
 *     record's;
 *   - the tribunes (a name over several sectors) for the map: what sits on
 *     each, drawn on its group of sections (StadiumMap `groups`).
 * ------------------------------------------------------------------ */
import { SK } from './sk.js';
import { normCode } from './sold.js';

/* the summary the check counts listings from: { summary, at, from } or null.
 * full: store.vgFull (the stored scans fetched with their rows) */
export function summaryFor(ev, full) {
  const g = ev && ev.vgScans;
  if (!g) return null;
  const latest = g.latest;
  const got = latest ? ((full || {})[g.vgEventId] || {})[String(latest.dbId)] : null;
  if (got && got.summary) return { summary: got.summary, at: latest.at, from: 'scan' };
  const day = (g.days || []).find(d => d.summary);
  return day ? { summary: day.summary, at: Date.parse(day.day + 'T12:00:00Z') || 0, from: 'day' } : null;
}

/* the Sections check (SK.names.checkOf) for an event view, from that summary */
export const checkFor = (ev, summary) => (ev ? SK.names.checkOf(ev, { viagogo: summary || null }) : null);

/* the tribune name a section text is on this event: { key, label, codes } or null */
export function tribuneOf(ev, section, market = 'viagogo') {
  if (!ev || !section || !(ev.names || []).length) return null;
  const r = SK.names.resolve(ev, section, market);
  return r && r.how === 'zone' ? { key: r.row.key, label: r.row.label, codes: r.codes } : null;
}

/* Items (listings, sales) whose section is a tribune name, one group per
 * name: [{ key, label, codes, tickets, count }], what StadiumMap's `groups`
 * takes. Only items with no sector of their own count (a sector wins). */
export function tribunesOf(ev, items, { sectionOf = x => x.section, ticketsOf = x => Number(x.tickets) || 0, hasSector = x => !!x.sectorId } = {}) {
  const out = new Map();
  for (const x of items || []) {
    if (hasSector(x)) continue;
    const t = tribuneOf(ev, sectionOf(x));
    if (!t) continue;
    const g = out.get(t.key) || out.set(t.key, Object.assign(t, { tickets: 0, count: 0 })).get(t.key);
    g.tickets += ticketsOf(x);
    g.count++;
  }
  return [...out.values()];
}

/* a sale on a tribune name is drawn on its group: not a "not on the map" chip */
export const onTribune = (ev, sale) => !!tribuneOf(ev, sale.section) && !sale.code;

/* a group's sections on a drawing (codes compared without spaces or case) */
export const groupSections = (venue, codes) => {
  const want = new Set((codes || []).map(normCode));
  return (venue ? venue.sections : []).filter(s => want.has(normCode(s.code)));
};
