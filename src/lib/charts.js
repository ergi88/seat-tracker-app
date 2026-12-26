/* ------------------------------------------------------------------
 * The Sold tab's charts: axes, ticks and labels. No library: the charts
 * are plain SVG (src/ui/SoldCharts.svelte); what they count is in core
 * lastsales.js (overTime, sectorPrices, topSectors).
 * ------------------------------------------------------------------ */
import { SK } from './sk.js';

export const DAY_MS = 86400000;

/* a round step near span / count: 1, 2, 2.5 or 5 times a power of ten */
export function niceStep(span, count = 4) {
  const raw = (span > 0 ? span : 1) / Math.max(1, count);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
}

/* an axis from 0 to a round top at or over `max`, with its ticks.
 * Counts (whole) never get a step under 1. -> { top, ticks } */
export function niceTicks(max, count = 4, whole = false) {
  let step = niceStep(max > 0 ? max : 1, count);
  if (whole) step = Math.max(1, Math.round(step));
  const top = Math.max(step, Math.ceil((max > 0 ? max : 1) / step - 1e-9) * step);
  const ticks = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
  return { top, ticks };
}

/* The top of a price axis. One sale far over the rest would squash all the
 * others flat at the bottom, so when the highest is over 1.5 times the
 * 98th percentile the axis stops a little over that percentile, and the
 * sales over it are drawn at the top (and counted under the chart). */
export function priceCap(prices) {
  const p = (prices || []).filter(n => n > 0).sort((a, b) => a - b);
  if (!p.length) return 0;
  const max = p[p.length - 1];
  const p98 = SK.lastSales.quantile(p, 0.98);
  return max > p98 * 1.5 ? p98 * 1.15 : max;
}

/* "$1,250" on an axis; "$54.20" in a tooltip */
export const usdTick = n => '$' + Math.round(Number(n) || 0).toLocaleString('en-US');
export const usd = n => '$' + (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/* "1 Dec" on the axis, "Tue 1 Dec" in a tooltip (by hand: browsers disagree on "Sep") */
export const dayTick = at => { const d = new Date(at); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
export const dayLong = at => { const d = new Date(at); return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`; };

/* which of n days get a date under the axis: about one per `gap` pixels,
 * on a regular step from the first. -> [index] */
export function dayTicks(n, width, gap = 56) {
  if (!(n > 0)) return [];
  const fit = Math.max(1, Math.floor((width || 0) / gap));
  const step = Math.max(1, Math.ceil(n / fit));
  const out = [];
  for (let i = 0; i < n; i += step) out.push(i);
  return out;
}

/* the point nearest (x, y) in pixels, within `reach`: its index, or -1.
 * pts: [{ x, y }] */
export function nearest(pts, x, y, reach = 24) {
  let best = -1, bestD = reach * reach;
  for (let i = 0; i < (pts || []).length; i++) {
    const dx = pts[i].x - x, dy = pts[i].y - y, d = dx * dx + dy * dy;
    if (d <= bestD) { best = i; bestD = d; }
  }
  return best;
}

/* a little up-and-down spread for dots in one row, the same every time
 * for the same index, so a sector's equal prices do not hide each other */
export const jitter = (i, spread) => ((((i * 2654435761) >>> 0) % 1000) / 1000 - 0.5) * spread;
