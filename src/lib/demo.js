/* ------------------------------------------------------------------
 * A made-up team, for looking at the screens without signing in.
 * Development only (`npm run dev`, then open /?demo): the production
 * build never includes it. Also the fixture of tests/model.test.js.
 * ------------------------------------------------------------------ */
import { emptyMirror } from './shapes.js';
import { SK } from './sk.js';
/* Air Albania's drawing, the one copied from the extension (npm run sync-core) */
import AIR_ALBANIA from '../shared/maps/air-albania.json' with { type: 'json' };

export const ME = 'u-me';
export const MATE = 'u-mate';

/* a packed scan as the extension stores it: rows of [label, cat, free, break, id] */
function packed(sec, rows, at) {
  return {
    sec, at,
    /* 'o' free, '.' taken, '|' an aisle before the next seat */
    rows: rows.map(([r, pattern]) => {
      const s = [];
      let aisle = 0;
      for (const ch of pattern) {
        if (ch === '|') { aisle = 1; continue; }
        const n = s.length + 1;
        s.push([String(n), null, ch === 'o' ? 1 : 0, aisle, `${sec}-${r}-${n}`]);
        aisle = 0;
      }
      return { r, s };
    })
  };
}

/* every sector eBileta sells at Air Albania; E105, E106, W105, N101 and
 * S203 keep the ids the requests below point at */
const FIXED = { E105: '11', E106: '12', W105: '13', N101: '14', S203: '15' };
const SOLD = new Set(['E205', 'E206', 'E207', 'E104', 'V VIP', 'SKYBOX', 'MEDIA']);
function airAlbaniaSectors() {
  const v = SK.maps.revive(AIR_ALBANIA);
  return [...v.sections.map(s => s.code), ...v.offMap].map((code, i) => ({
    id: FIXED[code] || String(100 + i), code, name: code.length <= 5 ? 'TRIBUNA ' + code : code,
    meta: { idSM: '900', tipoM: '1', status: SOLD.has(code) ? 'soldout' : 'high' }
  }));
}
/* a made-up but steady spread of free seats: the same picture every time */
function freeSeats(code) {
  let h = 0;
  for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  const pick = h % 10;
  return pick < 2 ? 0 : pick < 4 ? h % 9 + 1 : pick < 7 ? h % 40 + 10 : h % 300 + 50;
}

/* Max Amini at Pallati i Kongreseve: Posttick's real blocks and the real
 * price categories (27 Nov), each row of a block at one price */
const MAX_KEY = 'posttick:max-amini-tirana';
const MAX_CATS = {
  1: { key: '1', label: 'CAT 1', color: '#CD254A', price: 245 }, 2: { key: '2', label: 'CAT 2', color: '#E9803D', price: 219 },
  3: { key: '3', label: 'CAT 3', color: '#FCA700', price: 144 }, 4: { key: '4', label: 'CAT 4', color: '#05A588', price: 95 },
  11: { key: '11', label: 'CAT 5', color: '#86B737', price: 85 }, 5: { key: '5', label: 'CAT 6', color: '#3190ED', price: 75 },
  10: { key: '10', label: 'CAT 7', color: '#0D67BF', price: 65 }
};
const MAX_BLOCKS = { A1: ['2', '3', '4'], A2: ['1', '2', '3'], A3: ['2', '3', '4'], A4: ['3', '4'], A5: ['1', '2', '3'], A6: ['3', '4'],
  B: ['4', '11'], C: ['4', '11'], D1: ['11', '5', '10'], D2: ['11', '5', '10'], D3: ['11', '5', '10'] };
function maxScan(code, at) {
  const prices = MAX_BLOCKS[code];
  const rows = [];
  for (let r = 1; r <= 9; r++) {
    const cat = prices[Math.min(prices.length - 1, Math.floor((r - 1) / 3))];
    const s = [];
    /* runs of free and taken seats, as a real sale leaves them: a steady
     * pseudo-random walk, seeded by block and row */
    let seed = 7;
    for (const ch of code + '/' + r) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const keep = code === 'A2' && r <= 3 ? 0.88 : 0.72;                      // A2's dearest rows nearly gone
    let free = rnd() > 0.6;
    for (let n = 1; n <= 18; n++) {
      if (n > 1 && rnd() > keep) free = !free;
      s.push([String(n), cat, free ? 1 : 0, n === 10 ? 1 : 0, `Block ${code}-${r}-${n}`]);   // an aisle after seat 9
    }
    rows.push({ r: String(r), s });
  }
  return { sec: 'Block ' + code, at, rows };
}

/* Senidah on eFinity: the real stands, the standing areas, and 125 bar
 * tables gathered into "Bar Table" (one row per table, free only whole) */
const SEN_KEY = 'efinity:senidah';
const SEN_STANDS = ['A TRIBINE', 'B TRIBINE', 'C TRIBINE', 'D TRIBINE', 'E TRIBINE', 'F TRIBINE', 'F DOLE', 'G TRIBINE', 'H TRIBINE', 'I TRIBINE', 'J TRIBINE', 'K TRIBINE'];
const SEN_STANDING = ['PARTER', 'FAN PIT DESNO', 'FAN PIT LEVO'];
function senidahSectors() {
  return [
    ...SEN_STANDS.map(code => ({ id: code, code, name: code, meta: { seated: true, seats: 200, price: code.startsWith('F') ? 3290 : 2290 } })),
    ...SEN_STANDING.map(code => ({ id: code, code, name: code, meta: { seated: false, seats: 0, price: 2090 } })),
    { id: 'BAR TABLES', code: 'Bar Table', name: 'Bar Table · every barski sto', meta: { bar: true, seated: true, tables: 125, perTable: 6, seats: 750, price: 4000 } },
    ...Array.from({ length: 125 }, (_, i) => ({ id: 'BARSKI STO ' + (i + 1), code: 'BARSKI STO ' + (i + 1), name: 'BARSKI STO ' + (i + 1), meta: { seated: true, seats: 6, price: 4000 } }))
  ];
}
/* a steady spread of whole free tables, more of them away from the stage */
function barScan(at) {
  const rows = [];
  for (let n = 1; n <= 125; n++) {
    const free = ((n * 37) % 11) < (n > 75 ? 4 : 2);
    rows.push({ r: String(n), s: Array.from({ length: 6 }, (_, i) => [String(i + 1), null, free ? 1 : 0, 0, `BAR-${n}-${i + 1}`]) });
  }
  return { sec: 'BAR TABLES', at, rows };
}

/* The team's Air Albania Stadium: its sections with their stands, the
 * letter of each (as schema.sql seeds them), the corners their own */
const DEMO_VENUE = 'v-air-albania';
function demoVenue() {
  const v = SK.maps.revive(AIR_ALBANIA);
  const stand = code => (/^[NESVW]\d{3}$/.test(code) ? code[0] : 'Corners');
  return {
    id: DEMO_VENUE, name: 'Air Albania Stadium', city: 'Tirana', country: 'AL', tz: 'Europe/Tirane', kind: 'stadium', capacity: 22500,
    aliases: ['AIR ALBANIA STADIUM'], mapId: 'air-albania', notes: '', createdBy: ME, updatedAt: 0,
    sections: v.sections.map(s => ({ code: s.code, name: '', stand: stand(s.code) }))
  };
}

/* StubHub's layout of it, as a PC stores it (put_layout): its sections with
 * their zones, two the venue lacks */
export function demoLayouts() {
  const v = demoVenue();
  const sections = v.sections.slice(0, 40).map((s, i) => [String(5000 + i), 'Section ' + s.code, s.stand === 'Corners' ? 'Corners' : 'Stand ' + s.stand])
    .concat([['5900', 'Section N120', 'Stand N'], ['5901', 'Section N121', 'Stand N']]);
  return [{ market: 'stubhub', layout_id: '7731', venue_id: DEMO_VENUE, label: 'Air Albania Stadium', sections, updated_at: new Date(Date.now() - 86400000).toISOString() }];
}

/* the pages someone scanned by hand once, so the schedule opens them */
export const demoEnrolled = () => [{ market: 'viagogo', vg_event_id: '161613530', since: new Date(Date.now() - 2 * 86400000).toISOString() }];

export function demoMirror(now = Date.now()) {
  const min = 60000;
  const day = new Date(now).toISOString().slice(0, 10);
  const m = emptyMirror();
  m.venues = { [DEMO_VENUE]: demoVenue() };
  m.maps = { 'air-albania': AIR_ALBANIA };
  m.team = { autoMin: 5, buyLimits: { ebileta: 4 } };
  m.profiles = {
    [ME]: { displayName: 'Sam', settings: { phoneTopic: 'demo-topic', priceWatch: { device: 'pc1', everyMin: 15, gap: 2, maxDrop: 0.1 } }, snoozeUntil: 0 },
    [MATE]: { displayName: 'Alex', settings: {}, snoozeUntil: 0 }
  };
  m.members = [{ userId: ME, email: 'me@example.com' }, { userId: MATE, email: 'mate@example.com' }];
  /* What's new and Notes (docs/plans/whats-new-and-notes.md): one version from the team, three notes */
  m.changelog = { 'extension 7.18.0': { product: 'extension', version: '7.18.0', released: day, items: [
    { type: 'feature', where: 'extension', by: 'Sam', text: 'Every multiplier shows what the listing is listed at.' },
    { type: 'feature', where: 'database', by: 'Sam', text: 'New tables for What\'s new and Notes.' }] } };
  m.notes = {
    nb: { id: 'nb', userId: MATE, kind: 'bug', text: 'Price labels overlap on small phones', assignee: ME, status: 'open', fixedIn: null, doneBy: null, doneAt: 0, page: '#/vg', appVersion: '1.0.0', createdAt: now - 2 * 3600000, updatedAt: now - 2 * 3600000 },
    nd: { id: 'nd', userId: MATE, kind: 'bug', text: 'Price labels overlap on small phones', assignee: ME, status: 'done', fixedIn: 'extension 7.18.0', doneBy: ME, doneAt: now - 3600000, page: '#/vg', appVersion: '1.0.0', createdAt: now - 26 * 3600000, updatedAt: now - 3600000 },
    ni: { id: 'ni', userId: ME, kind: 'idea', text: 'Sort sections by score', assignee: null, status: 'open', fixedIn: null, doneBy: null, doneAt: 0, page: '', appVersion: '1.0.0', createdAt: now - 5 * 3600000, updatedAt: now - 5 * 3600000 },
    np: { id: 'np', userId: ME, kind: 'personal', text: 'Call the bank on Monday', assignee: null, status: 'open', fixedIn: null, doneBy: null, doneAt: 0, page: '', appVersion: '1.0.0', createdAt: now - 3600000, updatedAt: now - 3600000 }
  };
  m.events = {
    'ebileta:2160': {
      key: 'ebileta:2160', num: 1, site: 'ebileta', siteId: '2160', title: 'Albania – Serbia - November 14, 2026, 20:45 - AIR ALBANIA STADIUM', date: '',
      sectors: airAlbaniaSectors(),
      /* its viagogo page, scanned on the schedule every 2 h, the sectors the team lists in (the extension's listing-scans plan) */
      venueId: DEMO_VENUE, links: [{ market: 'viagogo', id: '161613530', url: 'https://www.viagogo.com/E-161613530' }],
      extra: { idSM: '900', listScan: { scope: 'listed', every: 120 }, device: { listScan: 'pc1' } }, cats: {}, autoMin: null
    },
    [MAX_KEY]: {
      key: MAX_KEY, num: 2, site: 'posttick', siteId: 'max-amini-tirana', title: 'Max Amini - 27.11.2026 - 18:30 - Pallati i Kongreseve - Tirana - Albania', date: '',
      sectors: Object.keys(MAX_BLOCKS).map(code => ({ id: 'Block ' + code, code, name: 'Block ' + code, meta: { seats: 162 } })),
      extra: { currency: '€' }, cats: MAX_CATS, autoMin: 2
    },
    [SEN_KEY]: {
      key: SEN_KEY, num: 3, site: 'efinity', siteId: 'senidah', title: 'Senidah', date: '2026-10-22',
      sectors: senidahSectors(), extra: {}, cats: {}, autoMin: null
    }
  };
  const req = (id, userId, eventKey, num, sec, qty, extra) => ({
    id, userId, eventKey, num, sec, qty, cats: [], client: '', listing: '', warn: 2, opts: 3, together: true, done: false,
    createdAt: now - 3 * 86400000, buyPrice: null, buyCurrency: 'ALL', ...extra
  });
  m.requests = {
    r1: req('r1', ME, 'ebileta:2160', 7, '12', 6, { client: 'Ana K.', listing: '20000000001' }),
    r2: req('r2', ME, 'ebileta:2160', 8, '11', 4, { client: 'Besi' }),
    r3: req('r3', ME, 'ebileta:2160', 9, '14', 2, {}),
    r4: req('r4', ME, MAX_KEY, 10, 'Block A2', 3, { cats: ['1', '2'] }),
    r5: req('r5', ME, SEN_KEY, 11, 'C TRIBINE', 2, { done: true }),
    r7: req('r7', ME, SEN_KEY, 12, 'BAR TABLES', 6, { client: 'Drini' }),
    r6: req('r6', MATE, 'ebileta:2160', 2, '12', 5, {})
  };
  m.state = {
    r1: { status: 'OK', options: 36, free: 485, pendingGone: false, alertLog: {}, scanAt: now - 2 * min, version: 3 },
    r2: { status: 'LOW', options: 2, free: 14, pendingGone: false, alertLog: {}, scanAt: now - 2 * min, version: 5 },
    r3: { status: 'SPLIT', options: 0, free: 3, pendingGone: false, alertLog: {}, scanAt: now - 2 * min, version: 2 },
    r4: { status: 'OK', options: 9, free: 31, pendingGone: false, alertLog: {}, scanAt: now - 6 * min, version: 1 }
  };
  const meta = (available, total, longest, at, by, price) => ({ at, by, summary: Object.assign({ available, total, longest }, price ? { price } : {}) });
  const stadium = {};
  for (const s of m.events['ebileta:2160'].sectors) {
    if (s.meta.status === 'soldout' || ['N207', 'E201', 'S201', 'TETRAPLEGJIK V'].includes(s.code)) continue;   // never read
    const free = freeSeats(s.code);
    stadium[s.id] = meta(free, 300, free ? Math.max(1, Math.min(free, free % 14 + 1)) : 0, now - 2 * min, 'Office PC',
      { min: 2000, max: s.code.startsWith('E2') || s.code.startsWith('W') ? 5000 : 3000, currency: 'ALL' });
  }
  Object.assign(stadium, {
    11: meta(14, 320, 4, now - 2 * min, 'Office PC', { min: 3000, max: 4000, currency: 'ALL' }),
    12: meta(485, 900, 22, now - 2 * min, 'Office PC', { min: 3000, max: 4000, currency: 'ALL' }),
    13: meta(43, 420, 8, now - 2 * min, 'Office PC'),
    14: meta(3, 300, 1, now - 2 * min, 'Office PC')
  });
  const bar = barScan(now - 4 * min);
  const freeTables = bar.rows.filter(r => r.s[0][2]).length;
  const senidah = {
    'BAR TABLES': { at: bar.at, by: 'Office PC', summary: { available: freeTables * 6, total: 750, longest: freeTables ? 6 : 0 } }
  };
  for (const code of SEN_STANDS) { const f = freeSeats(code); senidah[code] = meta(f, 200, f ? Math.min(f, f % 12 + 1) : 0, now - 4 * min, 'Office PC'); }
  for (const code of SEN_STANDING) senidah[code] = { at: now - 4 * min, by: 'Office PC', summary: { unmapped: true, note: 'standing area' } };
  m.state.r7 = { status: 'OK', options: freeTables, free: freeTables * 6, pendingGone: false, alertLog: {}, scanAt: bar.at, version: 1 };
  m.scanMeta = {
    [SEN_KEY]: senidah,
    'ebileta:2160': stadium,
    [MAX_KEY]: Object.fromEntries(Object.keys(MAX_BLOCKS).map(code => {
      const scan = maxScan(code, now - 6 * min);
      const v = SK.rules.blocksFor(scan, null);
      const freeCats = [...new Set(scan.rows.flatMap(r => r.s.filter(p => p[2]).map(p => p[1])))];
      return ['Block ' + code, { at: scan.at, by: 'Laptop', summary: { available: v.available, total: v.total, longest: v.longest, cats: freeCats } }];
    }))
  };
  m.leases = { 'scan:ebileta:2160': { deviceId: 'pc1', userId: ME, expiresAt: now + 30000 } };
  m.listings = {
    20000000001: {
      id: '20000000001', userId: ME, eventKey: 'ebileta:2160', sectorId: '12', vgEventId: '161613530', title: 'Albania vs Serbia', when: 'Sat 14 Nov',
      section: 'E106', row: '', status: 'Active', currency: 'USD', price: 84, payout: 453.6, tickets: 6,
      /* its price came down twice (the lot review's chart) */
      performance: '', history: [{ at: now - 12 * 86400000, price: 110, tickets: 6, status: 'Active' }, { at: now - 9 * 86400000, price: 95, tickets: 6, status: 'Active' },
        { at: now - 7 * 86400000, price: 84, tickets: 6, status: 'Active' }], seenAt: now - 20 * min, seenBy: 'pc1', venue: 'Air Albania', track: 'auto', lastSweepAt: 0, buyPrice: null, buyCurrency: 'ALL', uploaded: false
    },
    20000000002: {
      id: '20000000002', userId: ME, eventKey: 'ebileta:2160', sectorId: '13', vgEventId: '161613530', title: 'Albania vs Serbia', when: 'Sat 14 Nov',
      section: 'W105', row: '', status: 'Active', currency: 'USD', price: 61, payout: 158.6, tickets: 2,
      performance: '', history: [], seenAt: now - 20 * min, seenBy: 'pc1', venue: 'Air Albania', track: 'auto', lastSweepAt: 0, buyPrice: 4000, buyCurrency: 'ALL', uploaded: true
    }
  };
  m.teamPrices = {
    20000000003: { id: '20000000003', userId: MATE, eventKey: 'ebileta:2160', sectorId: '12', section: 'E106', row: '', status: 'Active', currency: 'USD', price: 79, tickets: 4, seenAt: now - 60 * min }
  };
  /* the team's price list: E102's face value typed by hand (the listing score reads it before the
   * site's); a section nobody holds, so what the lots and listings cost stays the site's price */
  m.sectorPrices = { 'ebileta:2160': { 109: { eventKey: 'ebileta:2160', sectorId: '109', amount: 3500, currency: 'ALL', source: 'typed', updatedBy: ME, updatedAt: now - 3 * 86400000 } } };
  /* my viagogo sales: two events, a few sections, some with a buy price, some not paid yet */
  /* soldAt: viagogo's sale time, as it writes it (no time zone) */
  const sale = (id, sectorId, section, tickets, amount, daysAgo, extra) => ({ id, userId: ME, eventKey: 'ebileta:2160', sectorId, vgEventId: '161613530', listingId: null,
    title: 'Albania vs Serbia', when: '2026-11-14T20:45:00', venue: '', section, row: '', tickets, currency: 'USD', amount, status: 'Complete',
    soldOn: new Date(now - daysAgo * 86400000).toISOString().slice(0, 10), soldAt: new Date(now - daysAgo * 86400000).toISOString().slice(0, 16) + ':00',
    buyPrice: 3000, buyCurrency: 'ALL', seenAt: now, ...extra });
  m.sales = {
    s1: sale('1460021001', '12', 'E106', 2, 151.2, 9),
    s2: sale('1460021002', '11', 'E105', 4, 260, 8, { buyPrice: 3500 }),
    s3: sale('1460021003', '12', 'E106', 1, 82, 7, { row: '14' }),
    s4: sale('1460021004', '13', 'W105', 2, 129, 6, { buyPrice: null }),
    s5: sale('1460021005', '11', 'E105', 3, 201, 4, { buyPrice: 3500, row: '7' }),
    s6: sale('1460021006', '12', 'E106', 2, 170, 3),
    s7: sale('1460021007', '11', 'E105', 2, 150, 1, { buyPrice: 3500, status: 'Get Paid' }),
    s8: sale('1460021008', '12', 'E106', 4, 330, 0, { status: 'Get Paid' }),
    k1: sale('1460031001', null, 'Tribuna Lindore', 2, 96, 12, { eventKey: null, vgEventId: '161600003', title: 'Kosovo vs Sweden', when: '2026-11-17T20:45:00', buyPrice: 2500 }),
    k2: sale('1460031002', null, 'Tribuna Lindore', 1, 51, 10, { eventKey: null, vgEventId: '161600003', title: 'Kosovo vs Sweden', when: '2026-11-17T20:45:00', buyPrice: 2500 })
  };
  /* viagogo's "just sold" toasts, as the extension saved them */
  const ls = (id, sectorId, section, tickets, price, ago, seen) => ({
    id, vgKey: 'albaniavsserbia', vgEventId: '161613530', eventKey: sectorId ? 'ebileta:2160' : null, sectorId, title: 'Albania vs Serbia', when: 'Sat 14 Nov',
    section, row: '', tickets, price, currency: 'USD', firstSeen: now - ago, lastSeen: now - ago + (seen - 1) * 15 * min, seenCount: seen, seenBy: 'Office PC'
  });
  m.lastSales = {
    l3: ls('l3', '12', 'E106', 2, 82.24, 9 * min, 2),
    l2: ls('l2', '13', 'W105', 4, 64.5, 70 * min, 1),
    l1: ls('l1', '11', 'E105', 1, 91, 5 * 3600000, 3),
    l0: ls('l0', '12', 'E106', 3, 120, 30 * 3600000, 1)
  };
  m.fx = { [day]: { USD: 83.36, EUR: 96.5, RSD: 0.82, GBP: 111.2 } };
  m.fxAt = { [day]: { source: 'iliria98.com', ratesAt: now - 2 * 3600000 } };
  /* scan: what each PC can scan now (the extension's docs/plans/scan-devices.md);
   * Albania vs Serbia is picked to scan on the Office PC */
  const can = { on: true, pausedUntil: 0, since: now - 86400000 };
  m.devices = [
    { id: 'pc1', userId: ME, name: 'Office PC', lastSeen: now - 20000, version: '3.0.0', scan: { viagogo: can, stubhub: Object.assign({ site: true }, can) } },
    { id: 'pc2', userId: MATE, name: "Alex's laptop", lastSeen: now - 3 * 3600000, version: '3.0.0', scan: { viagogo: can, stubhub: Object.assign({ site: false }, can, { on: false }) } }
  ];
  m.alerts = [
    { id: 41, userId: ME, eventKey: 'ebileta:2160', requestId: 'r2', type: 'low', title: 'Running low · E105', message: 'Albania – Serbia\n🟠 E105 ×4 LOW — 2 options · Besi', click: '', createdAt: now - 4 * min },
    { id: 40, userId: ME, eventKey: 'ebileta:2160', requestId: null, type: 'teamNote', title: 'Alex says · E106', message: 'Albania – Serbia\nI dropped to $79', click: '', createdAt: now - 65 * min },
    { id: 39, userId: ME, eventKey: 'ebileta:2160', requestId: 'r3', type: 'gone', title: 'No longer fillable · N101', message: 'Albania – Serbia\n🔴 N101 ×2 SPLIT — 0 options', click: '', createdAt: now - 5 * 3600000 }
  ];
  /* buy tracker: three accounts of mine, a teammate's that I never see */
  const acc = (id, userId, email, first, last) => ({ id, userId, email, firstName: first, lastName: last, birthday: '', notes: '', createdAt: now });
  m.accounts = {
    a1: acc('a1', ME, 'ergi.tickets1@gmail.com', 'Ergi', 'Asllani'),
    a2: acc('a2', ME, 'ergi.tickets2@gmail.com', '', ''),
    a3: acc('a3', ME, 'mum.account@gmail.com', 'Drita', 'Asllani'),
    a9: acc('a9', MATE, 'alex@example.com', 'Alex', '')
  };
  const buy = (id, accountId, qty, extra) => ({ id, userId: ME, accountId, eventKey: 'ebileta:2160', requestId: null, sectorId: '12', qty,
    price: 4000, currency: 'ALL', boughtOn: new Date(now).toISOString().slice(0, 10), orderRef: '', notes: '', createdAt: now, ...extra });
  m.purchases = {
    /* lots: 4 on the E106 listing, 2 that went to a sale by hand. Spent: what
     * the bank charged, in lek; p2 was paid in euros and its charge typed */
    p1: buy('p1', 'a1', 4, { requestId: 'r1', orderRef: 'EB-88213', spentAll: 16000, spentAuto: true, expectPayout: 24000, expectAt: now, assigned: { listings: { 20000000001: 4 }, sales: {}, seats: 'row 8, 10-13' } }),
    p2: buy('p2', 'a2', 2, { requestId: 'r1', price: 38, fees: 7, currency: 'EUR', spentAll: 8000, spentAuto: false, expectPayout: 120, expectAt: now, assigned: { listings: {}, sales: { 1460021001: 2 } } }),
    /* a past event's lot nobody said was sold: it shows as unsold; from before tickets, so frozen */
    p3: buy('p3', 'a3', 10, { eventKey: SEN_KEY, sectorId: null, price: 3000, spentAll: 30000, spentAuto: true, boughtOn: '2026-10-01', frozen: true, expectPayout: 45000, expectAt: Date.parse('2026-10-01'), assigned: { listings: {}, sales: {}, seats: 'tables 41-45' } }),
    /* a lot made from its PDF, for a viagogo event nobody tracks: three tickets, on no listing yet */
    p4: buy('p4', 'a3', 3, { eventKey: null, vgEventId: '161600003', eventTitle: 'Kosovo vs Sweden', section: 'Lindore', sectorId: null,
      price: 2575, spentAll: 7725, spentAuto: true, orderRef: 'ALB01DEMO', assigned: { listings: {}, sales: {}, seats: '', notes: {}, other: [] } }),
    p9: Object.assign(buy('p9', 'a9', 3), { userId: MATE }),
    /* Senidah (over): lots sold outside viagogo, each with what was expected
     * of it, so Money → Review has finished lots to judge (lot review) */
    ...Object.fromEntries([
      ['pr1', 'A TRIBINE', 2, 2290, '2026-09-01', 4500, '2026-09-03', 8000],
      ['pr2', 'B TRIBINE', 2, 2290, '2026-09-05', 3000, '2026-10-20', 9000],
      ['pr3', 'F DOLE', 4, 3290, '2026-09-10', 3000, '2026-10-21', 20000],
      ['pr4', 'PARTER', 3, 2090, '2026-09-15', 4000, '2026-09-17', 10000],
      ['pr5', 'C TRIBINE', 2, 2290, '2026-09-20', 3200, '2026-10-19', 9000]
    ].map(([id, sec, qty, price, bought, each, on, expect]) => [id, buy(id, 'a1', qty, {
      eventKey: SEN_KEY, sectorId: sec, price, spentAll: price * qty, spentAuto: true, boughtOn: bought, expectPayout: expect, expectAt: Date.parse(bought),
      assigned: { listings: {}, sales: {}, seats: '', notes: {}, other: [{ id: 'o-' + id, qty, price: each, currency: 'ALL', on, where: 'cash' }] }
    })]))
  };
  /* a payout that reached the bank yesterday: two USD sales ($252), less a $3
   * fee, as the bank credited it in lek */
  m.deposits = {
    d1: { id: 'd1', userId: ME, receivedOn: new Date(now - 86400000).toISOString().slice(0, 10), currency: 'USD', amount: 249, amountAll: 20460,
      allAuto: false, rate: 20460 / 249, bank: 'BKT USD', notes: '', createdAt: now }
  };
  m.depositSales = [{ depositId: 'd1', saleId: '1460021003', userId: ME }, { depositId: 'd1', saleId: '1460021006', userId: ME }];
  m.tickets = Object.fromEntries([1, 2, 3].map(n => [`t${n}`, {
    id: `t${n}`, userId: ME, purchaseId: 'p4', page: n, sectorText: 'TRIBUNA LINDORE', sectorId: null, row: 'O', seat: String(n),
    serial: `ALB 90000${n}`, price: 2575, currency: 'ALL', eventAt: 0, saleId: null, filePath: `demo/t${n}.pdf`, fileGoneAt: 0, createdAt: now
  }]));
  m.ticketLinks = [];
  /* the saved viagogo scans, as the list syncs them: without their rows */
  m.vgScans = Object.fromEntries(demoVgScans(now).map(x => [x.dbId, Object.assign({}, x, { rows: null })]));
  /* and the daily records of older days, rolled up on a PC */
  m.vgDays = Object.fromEntries(demoVgDays(now).map(d => [`${d.eventId}|${d.day}`, d]));
  /* Features per event (core/features.js): your checklist on Albania – Serbia, and Alex's */
  m.eventFeatures = {};
  for (const [user, key, features] of [[ME, 'ebileta:2160', { seats: true, sectorsOpen: true, inSummary: true, priceWatch: true }], [MATE, 'ebileta:2160', { sectorsOpen: true }]]) {
    m.eventFeatures[SK.features.rowKey(user, key)] = SK.features.normalize({ userId: user, eventKey: key, features });
  }
  /* Price watch (the extension's docs/plans/price-watch.md) on Albania – Serbia,
   * on the Office PC: E106 has a competitor ahead ($56 shown against your
   * $59; Update to $76 shows ≈ $53.38), W105 is cheapest and was lowered
   * from $64 to $61 two hours ago */
  const iso = t => new Date(t).toISOString();
  const cmp = (id, listing, section, real, shown, ahead, suggest, ago) => ({
    id, user_id: ME, listing_id: listing, event_key: 'ebileta:2160', vg_event_id: '161613530', section, device_id: 'pc1', at: iso(now - ago),
    currency: 'USD', tickets: listing === '20000000001' ? 6 : 2, own_real: real, own_shown: shown, r: Math.round((shown / real) * 10000) / 10000, r_from: 'scan',
    rank: ahead.length + 1, ahead_n: ahead.length, best: ahead[0] || null, ahead, new_ahead: ahead, first: false,
    suggest, suggest_shown: suggest ? Math.round(suggest * (shown / real) * 100) / 100 : null, profit_lek: suggest ? 9420 : null, alerted: !!ahead.length, superseded_at: null
  });
  m.priceCmp = {
    20000000001: cmp(501, '20000000001', 'E106', 84, 59, [{ id: '19990000077', shown: 56, qty: 4, mate: '' }], 76, 4 * min),
    20000000002: cmp(502, '20000000002', 'W105', 61, 43, [], null, 4 * min)
  };
  /* minimum profit (yours alone): W105's 3,000 L a ticket, priced under it;
   * E106's is the x1.3 default, and keeps it */
  m.minProfits = { request: {}, listing: { 20000000002: 3000 } };
  m.priceJobs = {
    7: { id: 7, user_id: ME, comparison_id: 499, listing_id: '20000000002', event_key: 'ebileta:2160', device_id: 'pc1', from_price: 64, to_price: 61, currency: 'USD',
      via: 'app', status: 'done', reason: null, read_back: 61, created_at: iso(now - 2 * 3600000), started_at: iso(now - 2 * 3600000), finished_at: iso(now - 2 * 3600000 + 30000), updated_at: iso(now - 2 * 3600000 + 30000) }
  };
  m.alerts = [{ id: 42, userId: ME, eventKey: 'ebileta:2160', requestId: null, type: 'priceAhead', title: 'Competitor ahead · E106 · Albania – Serbia · Sat 14 Nov 20:45',
    message: 'Yours: $59 shown (listed $84, 6 tickets)\nThem: $56 shown (4 tickets) · new\nSet $76 → shows ≈ $53.38 (2.62 below them)\nProfit at $76: +9,420 L (6 tickets)',
    click: 'https://my.viagogo.com/listings/?search=20000000001', createdAt: now - 4 * min, data: { comparisonId: 501, listingId: '20000000001', suggest: 76 } }].concat(m.alerts);
  /* section names (core/names.js) on Albania – Serbia, which has no venue: a
   * tribune, one not mapped yet, and one that is not a section */
  m.sectionNames = {};
  for (const r of [
    { id: 1, event_key: 'ebileta:2160', label: 'East Lower', codes: ['E105', 'E106'], how: 'picked' },
    { id: 2, event_key: 'ebileta:2160', label: 'Lower Tier Corner', codes: [], how: 'auto' },
    { id: 3, event_key: 'ebileta:2160', label: 'Car Park', codes: [], how: 'off' }
  ]) { const x = SK.names.fromRow(r); m.sectionNames[x.id] = x; }
  m.fingerprints = { demo: '1' };
  m.pulledAt = now;
  return m;
}

/* Shared tickets, for ?demo (the tests' demo has none): Alex bought 4 VIP
 * tickets for a concert and shares them with you, 2 each. Alex listed all 4
 * on viagogo and StubHub, you on StubHub; Alex sold 2 on viagogo 20 minutes
 * ago, so the double-sale alarm rings for your StubHub listing and Alex's,
 * and the split says whose each is.
 * Selling for someone else (SK.whose): your sale 1460021003, in the bank,
 * was Alex's ticket (its money to pass on); and Alex holds 2 tickets of
 * yours for Kosovo vs Sweden, one sold and one listed: read-only, "With
 * Alex" until Alex hands the money over.
 * Transfer (phase 2): Alex hands you 3 tickets of a lot, waiting in your
 * Inbox (Accept with one of your accounts, or Decline). -> the mirror, with them in */
export function demoShared(m, now = Date.now()) {
  const when = new Date(now + 12 * 86400000);
  const whenText = `${when.toISOString().slice(0, 10)} 21:00`;
  const base = { eventKey: null, sectorId: null, vgEventId: '161600007', title: 'Dua Lipa - Tirana', when: whenText, section: 'VIP B', row: '2', currency: 'USD', seenAt: now - 600000 };
  m.shares = { g8: { id: 'g8', userId: MATE, purchaseId: 'p8', members: [{ user: MATE, qty: 2 }, { user: ME, qty: 2 }], createdAt: now - 3 * 86400000 } };
  m.sharedLots = {
    p8: { id: 'p8', userId: MATE, eventKey: null, vgEventId: '161600007', eventTitle: 'Dua Lipa - Tirana', section: 'VIP B', sectorId: null, qty: 4,
      price: 12000, currency: 'ALL', boughtOn: new Date(now - 4 * 86400000).toISOString().slice(0, 10), spentAll: 48600, spentAuto: false,
      assigned: { listings: {}, sales: {}, seats: '', notes: {}, other: [] }, frozen: false, createdAt: now - 4 * 86400000 }
  };
  m.sharedTickets = Object.fromEntries([1, 2, 3, 4].map(n => [`s${n}`, {
    id: `s${n}`, userId: MATE, purchaseId: 'p8', page: n, sectorText: 'VIP B', sectorId: null, row: '2', seat: String(10 + n), serial: `DL 7700${n}`,
    price: 12000, currency: 'ALL', eventAt: 0, saleId: n <= 2 ? '1460029001' : null, filePath: `demo/s${n}.pdf`, fileGoneAt: 0, delivery: 'pdf', receivedAt: now - 3 * 86400000,
    shareId: 'g8', soldAt: n <= 2 ? now - 20 * 60000 : 0, createdAt: now - 4 * 86400000
  }]));
  m.sharedListings = {
    20000000008: Object.assign({ id: '20000000008', userId: MATE, status: 'Active', price: 190, payout: 330, tickets: 2, market: 'viagogo' }, base),
    'sh:880002': Object.assign({ id: 'sh:880002', userId: MATE, status: 'Active', price: 199, payout: null, tickets: 4, market: 'stubhub' }, base)
  };
  m.listings = Object.assign({}, m.listings, {
    'sh:880001': Object.assign({ id: 'sh:880001', userId: ME, status: 'Active', price: 195, payout: null, tickets: 4, market: 'stubhub', history: [], track: 'auto' }, base)
  });
  m.ticketLinks = (m.ticketLinks || []).concat([1, 2, 3, 4].map(n => ({ listingId: 'sh:880001', ticketId: `s${n}`, userId: ME, createdAt: now - 86400000 })));
  m.sharedLinks = [1, 2, 3, 4].flatMap(n => ['20000000008', 'sh:880002'].map(l => ({ listingId: l, ticketId: `s${n}`, userId: MATE, createdAt: now - 2 * 86400000 })));
  m.sharedSales = {
    1460029001: { id: '1460029001', userId: MATE, eventKey: null, sectorId: null, vgEventId: '161600007', listingId: '20000000008', title: 'Dua Lipa - Tirana', when: whenText,
      venue: '', section: 'VIP B', row: '2', seats: '11-12', tickets: 2, currency: 'USD', amount: 330, status: 'Get Paid', soldOn: new Date(now).toISOString().slice(0, 10),
      market: 'viagogo', seenAt: now - 20 * 60000, bankedAll: null, bankedOn: '', named: 2 }
  };
  m.sharedReservations = {};
  for (const s of Object.values(m.sales || {})) if (s.id === '1460021003') Object.assign(s, { forUser: MATE, forName: '' });
  const kos = { eventKey: null, sectorId: null, vgEventId: '161600003', title: 'Kosovo vs Sweden', when: '2026-11-17T20:45:00', section: 'Tribuna Lindore', row: 'P', currency: 'USD',
    forUser: null, forName: '' };
  const bought = new Date(now - 6 * 86400000).toISOString().slice(0, 10);
  m.heldLots = {
    p7: { id: 'p7', userId: MATE, eventKey: null, vgEventId: '161600003', eventTitle: 'Kosovo vs Sweden', section: 'Tribuna Lindore', sectorId: null, qty: 2,
      price: 2500, currency: 'ALL', boughtOn: bought, spentAll: 5000, spentAuto: true, assigned: { listings: {}, sales: {}, seats: '', notes: {}, other: [] },
      frozen: false, createdAt: now - 6 * 86400000, forUser: ME, forName: '' }
  };
  m.heldTickets = Object.fromEntries([1, 2].map(n => [`h${n}`, {
    id: `h${n}`, userId: MATE, purchaseId: 'p7', page: n, sectorText: 'TRIBUNA LINDORE', sectorId: null, row: 'P', seat: String(20 + n), serial: `ALB 90100${n}`,
    price: 2500, currency: 'ALL', eventAt: 0, saleId: n === 1 ? '1460039001' : null, filePath: `demo/h${n}.pdf`, fileGoneAt: 0, delivery: 'pdf',
    receivedAt: now - 5 * 86400000, shareId: null, soldAt: 0, createdAt: now - 6 * 86400000, forUser: null, forName: ''
  }]));
  m.heldListings = {
    20000000007: Object.assign({ id: '20000000007', userId: MATE, status: 'Active', price: 55, payout: 48, tickets: 1, market: 'viagogo', history: [], track: 'auto', seenAt: now - 600000 }, kos)
  };
  m.heldLinks = [1, 2].map(n => ({ listingId: '20000000007', ticketId: `h${n}`, userId: MATE, createdAt: now - 4 * 86400000 }));
  m.heldSales = {
    1460039001: Object.assign({ id: '1460039001', userId: MATE, listingId: '20000000007', venue: '', seats: '21', tickets: 1, amount: 48, status: 'Get Paid',
      soldOn: new Date(now - 2 * 86400000).toISOString().slice(0, 10), market: 'viagogo', seenAt: now - 600000, bankedAll: null, bankedOn: '', named: 1 }, kos)
  };
  m.transfers = {
    x9: { id: 'x9', userId: MATE, toUser: ME, purchaseId: 'p9', ticketIds: [], qty: 3, createdAt: now - 25 * 60000, eventKey: 'ebileta:2160', vgEventId: '',
      eventTitle: '', section: 'E106', sectorId: '12', price: 4000, currency: 'ALL', boughtOn: new Date(now).toISOString().slice(0, 10), boughtFrom: '', tickets: 3, seats: '' }
  };
  return m;
}

export const demoScans = (now = Date.now()) => ({
  [SEN_KEY]: { 'BAR TABLES': barScan(now - 4 * 60000) },
  [MAX_KEY]: Object.fromEntries(Object.keys(MAX_BLOCKS).map(code => ['Block ' + code, maxScan(code, now - 6 * 60000)])),
  'ebileta:2160': {
    12: packed('12', [['1', 'oooooo|ooooo..ooo'], ['2', 'oooo..oooooooooo'], ['3', '..oo.ooo|oooooo'], ['4', 'oooooooooooooooooooooo']], now - 2 * 60000)
  }
});

/* Three saved scans of the Albania vs Serbia viagogo page, the newest 40 min
 * ago, one 3 hours before it and one a day before that, and one of Kosovo vs
 * Sweden: some listings gone, some new, some cheaper, some with fewer tickets. */
let lastVg = null;
export function demoVgScans(now) {
  /* the same scans the mirror listed, when asked again without a time */
  if (now === undefined && lastVg) return lastVg;
  if (now === undefined) now = Date.now();
  const v = SK.maps.revive(AIR_ALBANIA);
  const codes = [...v.sections.map(s => s.code), 'V VIP'];
  const hash = str => { let h = 7; for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) % 99991; return h; };
  const rows = [];
  for (const code of codes) {
    const h = hash(code);
    const n = h % 7 === 0 ? 0 : h % 5 + 1;
    for (let i = 0; i < n; i++) {
      const x = hash(code + i);
      const qtyMax = [1, 2, 2, 3, 4, 4, 6, 10, 12][x % 9];
      rows.push({
        id: String(14000000000 + x * 10 + i), anon: false, k: code, label: code, row: x % 3 ? String(x % 25 + 1) : '',
        price: 35 + (x % 120) + (code.startsWith('V') ? 150 : 0), currency: 'USD',
        qtyMin: x % 4 === 0 ? 1 : qtyMax, qtyMax, features: x % 5 === 0 ? ['Aisle seat'] : [], mine: false, sold: false,
        ...(x % 3 === 0 ? { tags: ['Instant Download'] } : {})
      });
    }
  }
  const mine = [
    { id: '20000000001', anon: false, k: 'E106', label: 'E106', row: '', price: 84, currency: 'USD', qtyMin: 1, qtyMax: 6, features: [], mine: true, sold: false },
    { id: '20000000002', anon: false, k: 'W105', label: 'W105', row: '', price: 61, currency: 'USD', qtyMin: 2, qtyMax: 2, features: [], mine: true, sold: false, tags: ['Instant Download'] }
  ];
  const older = rows.concat(mine);
  const newer = [];
  rows.forEach((r, i) => {
    if (i % 7 === 3) return;                                                   // gone: sold or taken off
    const y = Object.assign({}, r);
    if (i % 5 === 1) y.price = Math.max(20, r.price - 6);                     // cheaper
    if (i % 13 === 4) y.price = r.price + 9;                                   // dearer
    if (i % 11 === 2 && r.qtyMax > 2) { y.qtyMax = r.qtyMax - 2; y.qtyMin = Math.min(y.qtyMin, y.qtyMax); }
    newer.push(y);
  });
  for (let i = 0; i < 5; i++) {
    const code = codes[(i * 17 + 3) % codes.length];
    newer.push({ id: String(15000000000 + i), anon: false, k: code, label: code, row: String(i + 3), price: 42 + i * 11, currency: 'USD',
      qtyMin: 2, qtyMax: 2 + i, features: [], mine: false, sold: false });
  }
  newer.push(Object.assign({}, mine[0], { price: 79 }), mine[1]);
  const scan = (vg, ev, name, start, at, list, dbId, by) => ({
    v: 1, id: String(at), dbId, eventId: vg, eventKey: ev, name, start, at, savedAt: at + 60000, complete: true, signedIn: true,
    currency: 'USD', shown: list.length, total: list.length + 3, listings: list.length, by: by || 'Office PC', rows: list
  });
  const t1 = now - 40 * 60000, t0 = t1 - 3 * 3600000;
  /* a day before the older one: a little dearer, and a few listings not up
   * yet; a scheduled scan of the sectors the team listed in then (E1…, W1…:
   * a scope, the extension's listing-scans plan T7) */
  const SCOPE = ['E106', 'E107', 'W105', 'W106'];
  const oldest = older.filter((r, i) => (r.mine || i % 9 !== 5) && SCOPE.includes(r.k)).map(r => (r.mine ? r : Object.assign({}, r, { price: r.price + 4 })));
  const ks = rows.filter((r, i) => i % 4 === 0).map(r => Object.assign({}, r, { k: 'T' + (r.price % 3), label: ['Tribuna Lindore', 'Tribuna Perëndimore', 'VIP'][r.price % 3] }));
  const list = [
    scan('161613530', 'ebileta:2160', 'Albania vs Serbia', 'Sat 14 Nov 2026 20:45', t1, newer, 'vg2'),
    scan('161613530', 'ebileta:2160', 'Albania vs Serbia', 'Sat 14 Nov 2026 20:45', t0, older, 'vg1', 'Ana\'s PC'),
    Object.assign(scan('161613530', 'ebileta:2160', 'Albania vs Serbia', 'Sat 14 Nov 2026 20:45', t0 - 24 * 3600000, oldest, 'vg0'),
      { scope: { kind: 'listed', codes: SCOPE, ids: [] }, resets: false }),
    scan('161600003', null, 'Kosovo vs Sweden', 'Tue 17 Nov 2026 20:45', now - 26 * 3600000, ks, 'vg3', 'Ana\'s PC')
  ];
  /* each stored with its summary, against the one before it, as a PC stores them */
  const M = SK.market;
  list[2].summary = M.scanSummary(list[2], null);
  list[1].summary = M.scanSummary(list[1], list[2]);
  list[0].summary = M.scanSummary(list[0], list[1]);
  /* Kosovo vs Sweden, tracked by no event: its score as Ana's PC had it (face values linked there) */
  list[3].summary = Object.assign(M.scanSummary(list[3], null), { score: {
    v: 1, score: 71.4, plus: false, state: 'scored', priced: 2, of: 3, margin: { pct: 0.15, from: 'default', n: 0, at: null },
    sections: { T0: { score: 86.2, mult: 2.31, face: 4000, faceCur: 'ALL' }, T1: { score: 58.9, mult: 1.37, face: 6000, faceCur: 'ALL' } }
  } });
  return (lastVg = list);
}

/* The daily records of older days, as a PC rolls them up (core/market.js
 * dayOf over each day's stored scans): Albania vs Serbia 8 to 11 days ago,
 * two scans a day with a few listings selling in between, and Albania vs
 * Andorra, an event with daily records only. */
export function demoVgDays(now) {
  if (now === undefined) now = Date.now();
  const M = SK.market;
  const base = demoVgScans(now)[1].rows;   // the older stored scan's listings (the oldest read some sectors only)
  const dayStart = ms => { const d = new Date(ms); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); };
  const out = [];
  const make = (vg, ev, name, start, back, rows) => {
    const day0 = dayStart(now - back * 86400000);
    const at1 = day0 + 10 * 3600000, at2 = day0 + 18 * 3600000;
    /* the evening: every 6th listing sold, every 8th one ticket fewer */
    const evening = rows.filter((r, i) => r.mine || i % 6 !== back % 6).map((r, i) => (i % 8 === 1 && r.qtyMax > 1 ? Object.assign({}, r, { qtyMax: r.qtyMax - 1, qtyMin: Math.min(r.qtyMin, r.qtyMax - 1) }) : r));
    const s1 = { at: at1, signedIn: true, currency: 'USD', rows, dbId: 'd' + at1 };
    const s2 = { at: at2, signedIn: true, currency: 'USD', rows: evening, dbId: 'd' + at2 };
    s1.summary = M.scanSummary(s1, null);
    s2.summary = M.scanSummary(s2, s1);
    out.push({ eventId: vg, day: M.dayKey(day0), eventKey: ev, name, start, scans: 2, summary: M.dayOf([s1, s2]), at: day0 + 8 * 86400000 });
  };
  for (const back of [8, 9, 10, 11]) {
    /* a little dearer the further back, a few more listings up */
    const rows = base.map(r => (r.mine ? r : Object.assign({}, r, { price: r.price + (back - 8) * 3 })));
    make('161613530', 'ebileta:2160', 'Albania vs Serbia', 'Sat 14 Nov 2026 20:45', back, rows);
  }
  const small = base.filter((r, i) => !r.mine && i % 3 === 0).map(r => Object.assign({}, r, { price: r.price - 10 }));
  for (const back of [9, 12]) make('161600005', null, 'Albania vs Andorra', 'Sat 21 Nov 2026 20:45', back, small);
  return out;
}
