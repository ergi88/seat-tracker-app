/* ------------------------------------------------------------------
 * Return on capital (the extension's docs/plans/return-on-capital.md):
 * the rows of Money → Return, built from the view (lib/model.js).
 *
 * The math is the extension's core/returns.js (SK.returns): this file only
 * finds, for each of your sales, what its tickets cost, the lots they came
 * from (their purchase days), the day it sold and the day its payout
 * reached the bank, and hands them over.
 *
 * Rows (items), each with SK.returns.itemOf's measures and:
 *   kind   'sale'    a viagogo or StubHub sale, yours or a teammate's sale
 *                    of your tickets (your share, R13)
 *          'other'   tickets sold outside viagogo, typed on a lot: paid in
 *                    hand, so the cash clock stops on its day
 *          'unsold'  a lot's tickets left when its event was over: −100%,
 *                    both clocks from the purchase to the event day (R15)
 *   on     the day it counts in a period: sold, or the event's day
 *   parts  [{ lot, qty, costL, boughtOn }]: the lots behind it
 *   lot    the main lot (the one that cost the most), for grouping
 *   out    its payout has not reached the bank yet: the cash clock runs to today
 *   estimate  a lot's Spent was never typed (the rate of its day), or
 *          lots cover only some of its tickets
 *
 * Left out (R8): sales with no lot behind them (noLot) and sales whose
 * money cannot be worked out (noMoney: no rate, no payout).
 *
 * Money locked now (R15): what your unsold tickets of events not over yet
 * cost (stock), and what the sales still out cost (out), with how long,
 * money-weighted, that money has been out.
 * ------------------------------------------------------------------ */
import { SK } from './sk.js';
import { codeText } from './fmt.js';

const R = () => SK.returns;
const fin = n => typeof n === 'number' && Number.isFinite(n);
const day10 = v => String(v || '').slice(0, 10);
/* a time (ms) -> this device's day, 'YYYY-MM-DD' ('' with none) */
const localDay = t => {
  if (!fin(t)) return '';
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/* a lot's tickets of the given states (yours only, when some are someone else's) */
function entriesOf(lot, states) {
  return lot.tickets.filter(e => states.includes(e.state) && (!lot.own || e.own));
}
/* what `qty` tickets of a counted lot cost, or those very tickets of a lot of tickets */
function costOf(lot, qty, tickets) {
  if (Array.isArray(tickets) && tickets.length) {
    const priced = tickets.slice(0, qty).filter(e => fin(e.eachL));
    return priced.length ? priced.reduce((n, e) => n + e.eachL, 0) : null;
  }
  return fin(lot.each) ? lot.each * qty : null;
}
const isEstimate = lot => lot.spentL === null;

/* what a row is called: its event, then its section and what it is */
function eventName(g, x) {
  const name = (g && g.name) || (x && (x.eventTitle || x.title)) || 'Event';
  const num = g && g.num !== null && g.num !== undefined ? g.num : x && x.eventNum;
  return num ? `[${num}] ${name}` : name;
}

/* -> { items, noLot: [sale], noMoney: [sale], locked } */
export function returnRows(v, { weight, today = Date.now() } = {}) {
  const out = { items: [], noLot: [], noMoney: [], locked: { stockL: 0, stockDays: null, outL: 0, outDays: null, totalL: 0, days: null } };
  if (!v || !SK.returns) return out;
  const w = R().weightOf(weight);
  const todayDay = today;

  const books = [{ inv: v.inventory, sales: v.sales || [] }];
  if (v.held && v.held.inventory) books.push({ inv: v.held.inventory, sales: v.held.sales || [] });

  for (const { inv, sales } of books) {
    if (!inv) continue;
    const groupOf = key => (inv.byKey && inv.byKey[key]) || null;

    /* ---- sales ---- */
    for (const s of sales) {
      if (s.partner) continue;
      const pt = s.part && s.part.parts && s.part.parts.length ? s.part : null;
      const f = pt ? pt.own : 1;
      if (!(f > 0)) continue;                                  // all someone else's (R13)
      const lots = ((inv.saleLots && inv.saleLots[s.id]) || []).filter(x => x && x.lot && x.qty > 0);
      if (!lots.length) { out.noLot.push(s); continue; }       // R8
      const m = s.money || {};
      if (m.missing !== null || !fin(m.costL) || !fin(m.payoutL)) { out.noMoney.push(s); continue; }
      const parts = lots.map(x => ({ lot: x.lot, qty: x.qty, costL: costOf(x.lot, x.qty, x.tickets), boughtOn: day10(x.lot.p.boughtOn) }));
      const depositOn = m.depositId ? day10(m.rateDay) : '';
      const c = R().clocksOf({ parts, soldOn: day10(s.soldOn), depositOn, today: todayDay });
      const main = parts.slice().sort((a, b) => (b.costL || 0) - (a.costL || 0))[0];
      const covered = lots.reduce((n, x) => n + x.qty, 0);
      const item = R().itemOf({
        key: 's:' + s.id, kind: 'sale', sale: s, lot: main.lot, parts, inv,
        group: groupOf(main.lot.key),
        on: day10(s.soldOn) || depositOn, soldOn: day10(s.soldOn), depositOn, boughtOn: c.boughtOn,
        costL: m.costL * f, payoutL: m.payoutL * f, soldDays: c.soldDays, cashDays: c.cashDays, out: c.out,
        estimate: parts.some(p => isEstimate(p.lot)) || covered < (Number(s.tickets) || 0),
        section: s.section || main.lot.code || '', venue: s.venue || '', market: s.market || 'viagogo',
        forTag: s.forTag || '', heldBy: s.readOnly ? s.heldBy || 'a teammate' : '', share: pt ? pt.own : s.share || 1
      }, w);
      if (item) out.items.push(item); else out.noMoney.push(s);
    }

    /* ---- lots: sold outside viagogo, and left unsold ---- */
    for (const g of inv.groups || []) {
      for (const lot of g.lots || []) {
        if (!lot.mine) continue;
        if (lot.own && !(lot.own.qty > 0)) continue;           // none of it yours
        const boughtOn = day10(lot.p.boughtOn);
        if (!boughtOn) continue;
        const base = { lot, inv, group: g, boughtOn, section: lot.code || '', venue: '', market: '', estimate: isEstimate(lot) };

        for (const x of lot.other || []) {
          let qty = Number(x.qty) || 0;
          let costL;
          if (lot.kind === 'tickets' && x.id) {
            const mine = lot.tickets.filter(e => e.other && e.other.id === x.id && (!lot.own || e.own));
            if (!mine.length) continue;
            qty = mine.length;
            costL = costOf(lot, qty, mine);
          } else costL = costOf(lot, qty);
          const on = day10(x.on);
          if (!(qty > 0) || !fin(x.eachL) || !fin(costL) || !on) continue;
          const c = R().clocksOf({ parts: [{ boughtOn, costL }], soldOn: on, depositOn: on, today: todayDay });
          const item = R().itemOf(Object.assign({}, base, {
            key: `o:${lot.id}:${x.id || on}`, kind: 'other', other: x, parts: [{ lot, qty, costL, boughtOn }],
            on, soldOn: on, depositOn: on, costL, payoutL: x.eachL * qty, soldDays: c.soldDays, cashDays: c.cashDays, out: false,
            where: x.where || ''
          }), w);
          if (item) out.items.push(item);
        }

        if (g.past && g.time !== null) {
          const fig = lot.own || lot;
          if (fig.unsold > 0) {
            const costL = lot.kind === 'tickets' ? costOf(lot, Infinity, entriesOf(lot, ['unsold'])) : costOf(lot, fig.unsold);
            const ed = localDay(g.time);
            if (fin(costL) && costL > 0 && ed) {
              const d = R().days(boughtOn, g.time);
              const item = R().itemOf(Object.assign({}, base, {
                key: 'u:' + lot.id, kind: 'unsold', parts: [{ lot, qty: fig.unsold, costL, boughtOn }], qty: fig.unsold,
                on: ed, soldOn: '', depositOn: '', costL, payoutL: 0, soldDays: d, cashDays: d, out: false
              }), w);
              if (item) out.items.push(item);
            }
          }
        } else {
          /* still in hand: money locked now */
          const fig = lot.own || lot;
          const left = (fig.free || 0) + (fig.listed || 0) + (fig.reserved || 0);
          if (left > 0) {
            const costL = lot.kind === 'tickets' ? costOf(lot, Infinity, entriesOf(lot, ['free', 'listed', 'reserved'])) : costOf(lot, left);
            const d = R().days(boughtOn, todayDay);
            if (fin(costL) && costL > 0 && d) { out.locked.stockL += costL; out.locked._s = (out.locked._s || 0) + costL * d; }
          }
        }
      }
    }
  }

  /* money locked now: stock, and the sales still out */
  const L = out.locked;
  for (const x of out.items) if (x.out) { L.outL += x.costL; L._o = (L._o || 0) + x.costL * x.cashDays; }
  L.stockDays = L.stockL > 0 ? L._s / L.stockL : null;
  L.outDays = L.outL > 0 ? L._o / L.outL : null;
  L.totalL = L.stockL + L.outL;
  L.days = L.totalL > 0 ? ((L._s || 0) + (L._o || 0)) / L.totalL : null;
  delete L._s; delete L._o;

  for (const x of out.items) x.label = labelOf(x);
  return out;
}

/* a row's name: "[3] Coldplay · E106 · sale 1234" */
export function labelOf(x) {
  const ev = eventName(x.group, x.sale);
  const sec = codeText(x.lot && x.lot.code, x.section);
  const what = x.kind === 'sale' ? `sale ${String(x.sale.id).slice(-4)}`
    : x.kind === 'other' ? (x.where ? `sold ${x.where}` : 'sold outside viagogo')
      : 'not sold';
  return [ev, sec, what].filter(Boolean).join(' · ');
}

/* ---- periods ---- */

export const PERIODS = [['month', 'This month'], ['year', 'This year'], ['all', 'All time']];
/* the first day of the period, '' for all time */
export function periodFrom(period, now = new Date()) {
  const ymd = (y, m) => `${y}-${String(m).padStart(2, '0')}-01`;
  return period === 'month' ? ymd(now.getFullYear(), now.getMonth() + 1) : period === 'year' ? ymd(now.getFullYear(), 1) : '';
}
export const inPeriod = (x, from) => !from || String(x.on || '') >= from;

/* ---- grouping (R19) ---- */

export const GROUPS = [
  ['sale', 'Each sale'], ['lot', 'Lot'], ['event', 'Event'], ['section', 'Section'], ['venue', 'Venue'],
  ['site', 'Buying site'], ['account', 'Buying account'], ['month', 'Month sold']
];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthName = ym => { const m = /^(\d{4})-(\d{2})/.exec(ym || ''); return m ? `${MONTHS[+m[2] - 1]} ${m[1]}` : 'No date'; };

/* one row's key and name under a grouping */
function keyOf(by, x, ctx) {
  const lot = x.lot;
  const p = lot ? lot.p : {};
  switch (by) {
    case 'event': return [lot ? lot.key : 'none', eventName(x.group, x.sale)];
    case 'section': {
      const sec = codeText(lot && lot.code, x.section) || '?';
      return [`${lot ? lot.key : 'none'}|${SK.util.normKey(sec)}`, `${sec} · ${eventName(x.group, x.sale)}`];
    }
    case 'venue': {
      const ev = x.group && x.group.eventKey ? ctx.eventsByKey[x.group.eventKey] : null;
      const venue = (ev && ev.venue && ev.venue.name) || (ev && ev.info && ev.info.venue) || x.venue || '';
      const name = String(venue).split(',')[0].trim();
      return [name ? SK.util.normKey(name) : 'none', name || 'Venue not known'];
    }
    case 'site': {
      const k = p.boughtFrom || '';
      return [k || 'none', (SK.events.sellerLabel && SK.events.sellerLabel(k)) || 'Not said'];
    }
    case 'account': {
      const a = ctx.accountsById[p.accountId];
      return [p.accountId || 'none', a ? a.email || [a.firstName, a.lastName].join(' ').trim() : p.held ? 'A teammate\'s account' : 'Account not known'];
    }
    case 'month': return [String(x.on || '').slice(0, 7) || 'none', monthName(x.on)];
    default: return [x.key, x.label];
  }
}

/* Rows grouped (R19). By lot, a sale that took tickets from several lots
 * is split by its lots: each part its share of the cost (by cost) and of
 * the payout (by tickets), on its own lot's clocks (R9).
 * -> [{ key, label, items, ...SK.returns.totalOf(items) }] */
export function groupRows(items, by, { events = [], accounts = [], weight, today = Date.now() } = {}) {
  if (by === 'sale' || !by) return null;
  const ctx = {
    eventsByKey: Object.fromEntries((events || []).map(e => [e.key, e])),
    accountsById: Object.fromEntries((accounts || []).map(a => [a.id, a]))
  };
  const rows = by === 'lot' ? items.flatMap(x => splitByLot(x, weight, today)) : items;
  const map = new Map();
  for (const x of rows) {
    const [k, label] = by === 'lot' ? [x.lot.id, lotLabel(x)] : keyOf(by, x, ctx);
    if (!map.has(k)) map.set(k, { key: k, label, items: [] });
    map.get(k).items.push(x);
  }
  return [...map.values()].map(gr => Object.assign(gr, R().totalOf(gr.items), { lot: by === 'lot' ? gr.items[0].lot : null }));
}

function lotLabel(x) {
  const lot = x.lot;
  const ev = eventName(x.group, x.sale);
  const sec = codeText(lot.code, x.section);
  return [ev, sec, `lot of ${lot.qty} bought ${day10(lot.p.boughtOn)}`].filter(Boolean).join(' · ');
}

function splitByLot(x, weight, today) {
  if (!x.parts || x.parts.length < 2) return [x];
  const allCost = x.parts.every(p => fin(p.costL) && p.costL > 0);
  const costSum = x.parts.reduce((n, p) => n + (allCost ? p.costL : p.qty), 0);
  const qtySum = x.parts.reduce((n, p) => n + p.qty, 0);
  return x.parts.map(p => {
    const c = R().clocksOf({ parts: [p], soldOn: x.soldOn, depositOn: x.out ? '' : x.depositOn, today });
    return R().itemOf(Object.assign({}, x, {
      key: `${x.key}:${p.lot.id}`, lot: p.lot, parts: [p], boughtOn: p.boughtOn,
      costL: x.costL * (allCost ? p.costL : p.qty) / costSum, payoutL: x.payoutL * p.qty / qtySum,
      soldDays: c.soldDays, cashDays: c.cashDays
    }), weight);
  }).filter(Boolean);
}
