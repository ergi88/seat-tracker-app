import { SK } from './sk.js';

export const ago = ts => SK.util.ago(ts);
export const lek = (n, signed) => SK.profit.formatLek(n, signed);
export const money = (n, cur) => SK.profit.formatMoney(n, cur);
export const win = x => SK.profit.winRateText(x);
export const plural = (n, w) => SK.util.plural(n, w);
/* A platform's section name as it is shown everywhere (owner 2026-12-11, the
 * extension's docs/plans/sector-short-names.md S7): its short name ("General
 * Admission" -> GA, "Section 104" -> 104). secTitle: the name itself, for the
 * tooltip ('' when it is the same). codeText: what a listing, lot or sale is
 * shown by: its sector's code, or with none (the code is then the platform's
 * section name) the section by its short name. */
export const secText = s => (s ? SK.layouts.display(String(s)).text || String(s) : '');
export const secTitle = s => (s ? SK.layouts.display(String(s)).title : '');
export const codeText = (code, section) => (code && code !== section ? String(code) : secText(section || code));

/* a time as a start New event reads (SK.events.draftFromViagogo): this
 * device's day, "2026-11-12", with "T20:45" when it has a time of day */
export function startText(time) {
  if (time === null || time === undefined) return '';
  const t = new Date(time);
  if (Number.isNaN(t.getTime())) return '';
  const pad = n => String(n).padStart(2, '0');
  const day = `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
  return t.getHours() || t.getMinutes() ? `${day}T${pad(t.getHours())}:${pad(t.getMinutes())}` : day;
}

/* "20:45": the 24-hour clock in any language (SK.util.fmtClock, 2026-12-11) */
export function clock(ts) {
  return ts ? SK.util.fmtClock(ts) : '';
}

export function when(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const today = new Date();
  const same = d.toDateString() === today.toDateString();
  return same ? clock(ts) : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ' ' + clock(ts);
}

/* an event's day, short: "Thu 15 Oct", with the year only when it is not this one */
export function day(t, now = Date.now()) {
  if (t === null || t === undefined) return '';
  const d = new Date(t);
  const opts = { weekday: 'short', day: 'numeric', month: 'short' };
  if (d.getFullYear() !== new Date(now).getFullYear()) opts.year = 'numeric';
  return d.toLocaleDateString('en-GB', opts).replace(',', '');
}

/* an event's day in full: "Thursday 12 November 2026" */
export function longDay(t) {
  if (t === null || t === undefined) return '';
  return new Date(t).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(',', '');
}

/* an event's day against today: "today", "tomorrow", "in 12 days", "3 days ago" */
export function fromToday(t, now = Date.now()) {
  if (t === null || t === undefined) return '';
  const day = x => { const d = new Date(x); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const n = Math.round((day(t) - day(now)) / 86400000);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}

/* ---------------- a sale in a list ---------------------------------
 * Written out by hand, the way the extension's sales drawer writes them
 * (content/sites/viagogo.js): browsers disagree on "Sep" and "Sept". */

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/;
const pad2 = n => String(n).padStart(2, '0');
const yearIfOther = (y, now) => (+y === new Date(now).getFullYear() ? '' : ` ${y}`);

/* An event's date beside its name: "Tue 06 Oct 20:45", the year only when
 * it is not this one. From viagogo's own date ("2026-10-06T20:45:00"), else
 * from the event's time (ms: the tracked event's, when it has one), else
 * viagogo's words as they are; '' when nothing says when. */
export const eventDate = (text, t, now = Date.now()) => eventWhen(text, t, now, true);
/* the same without the time of day ("Tue 06 Oct"), for a tight row */
export const eventDay = (text, t, now = Date.now()) => eventWhen(text, t, now, false);

function eventWhen(text, t, now, withTime) {
  const m = ISO_DAY.exec(String(text || ''));
  if (m) {
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    const hm = withTime && m[4] ? `${m[4]}:${m[5]}` : '';
    return `${WEEKDAYS[d.getUTCDay()]} ${m[3]} ${MONTHS[+m[2] - 1]}${yearIfOther(m[1], now)}${hm && hm !== '00:00' ? ` ${hm}` : ''}`;
  }
  if (Number.isFinite(t)) {
    const d = new Date(t);
    const hm = withTime ? `${pad2(d.getHours())}:${pad2(d.getMinutes())}` : '';
    return `${WEEKDAYS[d.getDay()]} ${pad2(d.getDate())} ${MONTHS[d.getMonth()]}${yearIfOther(d.getFullYear(), now)}${hm && hm !== '00:00' ? ` ${hm}` : ''}`;
  }
  return String(text || '').trim();
}

/* When a sale sold: "04 Oct 08:17" from viagogo's sale time, else its day
 * ("04 Oct"); the year only when it is not this one; '—' when unknown */
export function soldDate(s, now = Date.now()) {
  const m = ISO_DAY.exec(String((s && (s.soldAt || s.soldOn)) || ''));
  if (!m) return '—';
  return `${m[3]} ${MONTHS[+m[2] - 1]}${yearIfOther(m[1], now)}${m[4] ? ` ${m[4]}:${m[5]}` : ''}`;
}

/* a sale's event with its date beside its name: "Albania vs Finland · Tue 06 Oct 20:45" */
export const saleEvent = (s, now = Date.now()) =>
  [(s && (s.eventTitle || s.title)) || '', s ? eventDate(s.when, s.time, now) : ''].filter(Boolean).join(' · ');

/* where its tickets sat: "row 5 · seats 11-12" */
export const saleSeats = s => [s && s.row ? `row ${s.row}` : '', s && s.seats ? `seats ${s.seats}` : ''].filter(Boolean).join(' · ');

/* a sale's numbers: "#656096343 · listing 14123898111 · request #42"; a
 * StubHub order by its own number */
export const saleRefs = s => !s ? '' : [
  s.market === 'stubhub' ? `StubHub order ${String(s.id).replace(/^sh:/, '')}` : `#${s.id}`,
  s.listingId ? `listing ${String(s.listingId).replace(/^sh:/, '')}` : '',
  s.requestNum ? `request #${s.requestNum}` : ''
].filter(Boolean).join(' · ');

/* "updated just now" under a page title */
export function freshness(store) {
  if (!store.online) return `Offline · data from ${ago(store.view ? store.view.pulledAt : 0)}`;
  if (store.sync.error) return 'Not syncing · ' + store.sync.error;
  return store.view && store.view.pulledAt ? `Updated ${ago(store.view.pulledAt)}` : 'Loading…';
}
