/* Get last sale now, as the event page's Sold tab shows it (2026-12-22).
 * The phone cannot ask viagogo: a press asks a PC to (actions.js askLastSale
 * -> the database's last_sale_asks), and the PC's answer comes back through
 * the sync. These read the asks as the database has them (snake_case); the
 * answer's words are the extension's own (SK.lastSales.answerText), the
 * same as its drawer button says. */
import { SK } from './sk.js';
import { clock, money, plural, secText } from './fmt.js';

/* how long the database gives a PC to take an ask, and to answer it */
export const TAKE_MS = 3 * 60000;
export const ANSWER_MS = 5 * 60000;
/* how long an answer stays on the page */
export const SHOWN_MS = 10 * 60000;

const at = x => Date.parse(x || '') || 0;

/* the newest ask of the last 10 minutes for each of these viagogo events, anyone's */
export function asksFor(asks, vgIds, now) {
  const all = Object.values(asks || {});
  return (vgIds || []).map(String).map(id => all
    .filter(a => a && a.vg_event_id === id && now - at(a.created_at) < SHOWN_MS)
    .sort((a, b) => b.id - a.id)[0]).filter(Boolean);
}

/* still waiting on a PC (as the database times them out) */
export const isOpen = (a, now) => !!a && ((a.status === 'queued' && now - at(a.created_at) < TAKE_MS)
  || (a.status === 'running' && now - at(a.started_at || a.created_at) < ANSWER_MS));

/* a sale as the Sold tab shows it: the section by its short name, the tickets, the price */
export const saleText = s => `${secText(s.section)} · ${plural(s.tickets, 'ticket')} · ${SK.lastSales.priceText(s, money)}`;

/* the ask in words -> { tone: '' | 'ok' | 'warn', text }.
 * o: { now, many (the event has several viagogo events), devices } */
export function askLine(a, o) {
  const { now, many, devices } = o || {};
  const where = many ? `viagogo ${a.vg_event_id}: ` : '';
  if (isOpen(a, now)) {
    const pc = ((devices || []).find(d => d.id === a.device_id) || {}).name || 'A PC';
    return { tone: '', text: where + (a.status === 'running' ? `${pc} is asking viagogo…` : 'Waiting for a PC to ask viagogo, usually within a minute…') };
  }
  /* one the database has not marked yet: no PC took it, or none answered */
  const r = { kind: a.status === 'queued' || a.status === 'running' ? 'timeout' : a.result, sale: a.sale, why: a.why, blockedUntil: at(a.blocked_until) };
  return { tone: SK.lastSales.answerOk(r) ? 'ok' : 'warn', text: `${clock(at(a.finished_at) || at(a.created_at))} · ${where}${SK.lastSales.answerText(r, saleText)}` };
}
