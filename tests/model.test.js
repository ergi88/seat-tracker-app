/* The screens' numbers, from a made-up team (src/lib/demo.js). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildView, evalOf, eventTime, byNearest, lekOn, autoSpentOf, eventCurrencyOf } from '../src/lib/model.js';
import { demoMirror, demoScans, ME } from '../src/lib/demo.js';

const NOW = Date.parse('2026-10-09T12:00:00Z');
const view = (opts = {}) => buildView(demoMirror(NOW), ME, Object.assign({ now: NOW }, opts));

test('only my requests: nearest event first, fewest options first within it', () => {
  const v = view();
  /* Senidah 22 Oct (r7 open, r5 done last), then Albania – Serbia 14 Nov (r3 0 options, r2 2, r1 36), then Max Amini 27 Nov */
  assert.deepEqual(v.requests.map(r => r.id), ['r7', 'r5', 'r3', 'r2', 'r1', 'r4']);
  assert.ok(v.requests.every(r => r.userId === ME));
});

test('needs attention = open LOW / SPLIT / SHORT, like the toolbar badge', () => {
  const v = view();
  assert.deepEqual(v.attention.map(r => r.id).sort(), ['r2', 'r3']);
  assert.equal(v.open.length, 5);                    // r5 is done
});

test('profit of a request matches the README example (+13,812 L, x1.6)', () => {
  const r1 = view().requests.find(r => r.id === 'r1');
  assert.equal(r1.buy.amount, 4000);                 // eBileta section price, the higher one
  assert.equal(Math.round(r1.profit.total), 13812);
  assert.equal(r1.profit.winRate.toFixed(1), '1.6');
  assert.equal(r1.profit.atRecommended, undefined, 'viagogo\'s recommended price is not used');
});

test('teammates in the same sector show their price, never their payout', () => {
  const r1 = view().requests.find(r => r.id === 'r1');
  assert.deepEqual(r1.teamPrices.map(t => [t.owner, t.price]), [['Alex', 79]]);
  assert.equal(r1.teamPrices[0].payout, undefined);
});

test('events: worst status of my open requests, who else is in, who scans', () => {
  const e = view().events.find(x => x.key === 'ebileta:2160');
  assert.equal(e.worst, 'SPLIT');
  assert.equal(e.tone, 'bad');
  assert.deepEqual(e.otherOwners, ['Alex']);
  assert.equal(e.scanner, 'Office PC');
  assert.equal(e.sectors.find(s => s.code === 'E106').wanted, 11);   // 6 mine + 5 Alex's, shown, never judged together
});

test('a PC seen in the last 2 minutes is online', () => {
  const v = view();
  assert.deepEqual(v.pcsOnline.map(d => d.name), ['Office PC']);
});

test('a request waiting out its undo window is hidden everywhere', () => {
  const v = view({ hidden: { r3: true } });
  assert.ok(!v.requests.some(r => r.id === 'r3'));
  assert.equal(v.events.find(x => x.key === 'ebileta:2160').worst, 'LOW');
});

test('a newer full scan beats the stored state, as in the extension', () => {
  const m = demoMirror(NOW);
  const scans = demoScans(NOW);
  scans['ebileta:2160']['12'].at = NOW;              // newer than r1's state
  const e = evalOf(m, m.requests.r1, scans);
  assert.equal(e.status, 'OK');
  assert.equal(e.free, 61);                          // 14 + 14 + 11 + 22 in demoScans
  assert.equal(e.preview, false);
});

test('a request with no state yet gets a preview from the last scan', () => {
  const m = demoMirror(NOW);
  delete m.state.r1;
  const e = evalOf(m, m.requests.r1, demoScans(NOW));
  assert.equal(e.preview, true);
  assert.equal(e.status, 'OK');
});

test('sales: paid at today\'s rate until in the bank; cost what their lot cost', () => {
  const s1 = view().sales.find(s => s.id === '1460021001');
  assert.equal(Math.round(s1.money.payoutL), Math.round(151.2 * 83.36), 'not in the bank yet: live');
  assert.equal(s1.money.deposited, false);
  assert.equal(s1.money.costL, 8000, 'its lot (p2, €41.50 a ticket) cost 8,000 L, as the bank charged, whatever the euro does');
  assert.equal(s1.buy.lek, 4000);
});

test('sales: once in the bank, their share of the deposit, fee and all; the bank view adds it up', () => {
  const v = view();
  const s3 = v.sales.find(s => s.id === '1460021003');      // $82 of the deposit's $252
  const s6 = v.sales.find(s => s.id === '1460021006');      // $170
  assert.equal(s3.money.deposited, true);
  assert.ok(Math.abs(s3.money.payoutL - 20460 * 82 / 252) < 1e-6 && Math.abs(s6.money.payoutL - 20460 * 170 / 252) < 1e-6);
  assert.equal(s3.money.depositId, 'd1');
  const d = v.bank.deposits[0];
  assert.deepEqual([d.id, d.salesAmount, d.fee, d.bank, d.sales.length], ['d1', 252, 3, 'BKT USD', 2]);
  assert.ok(Math.abs(d.rate - 20460 / 249) < 1e-9, 'the bank\'s own rate');
  assert.equal(v.bank.lastBank, 'BKT USD');
  const usd = v.bank.waiting.find(w => w.currency === 'USD');
  assert.ok(usd && !usd.sales.some(s => s.id === '1460021003' || s.id === '1460021006'), 'deposited sales wait no more');
  assert.ok(!usd.sales.some(s => s.status === 'Get Paid'), 'what viagogo has not paid out is not waiting for the bank yet');
});

test('auto Spent: face value × tickets + fees, at the rate of the day it was bought', () => {
  const m = { fx: { '2026-09-01': { EUR: 99 }, '2026-10-01': { EUR: 96 } }, team: { fxOverride: { EUR: 120 } } };
  assert.equal(lekOn(m, 70, 'EUR', '2026-10-05', NOW), 6720, 'the latest day on or before it, not today\'s manual rate');
  assert.equal(lekOn(m, 70, 'EUR', '', NOW), 8400, 'no day: today, where the manual rate counts');
  assert.equal(lekOn(m, 0, 'EUR', '', NOW), null);
  const p = { price: 70, currency: 'EUR', qty: 3, boughtOn: '2026-10-05' };
  assert.equal(autoSpentOf(m, p, [], NOW), 20160);
  assert.equal(autoSpentOf(m, Object.assign({}, p, { fees: 10 }), [], NOW), (210 + 10) * 96, 'the order\'s fees in');
  assert.equal(autoSpentOf(m, p, [{ price: 40, currency: 'EUR' }, { price: null }], NOW), 140 * 96,
    'a lot of tickets: as many as it has, at the lot\'s face value');
  assert.equal(autoSpentOf(m, Object.assign({}, p, { price: null }), [{ price: 40 }, { price: null }, { price: 60 }], NOW), 150 * 96,
    'no face value on the lot: its tickets\' average');
  assert.equal(autoSpentOf(m, Object.assign({}, p, { price: null }), [], NOW), null, 'no price: no Spent');
  assert.equal(autoSpentOf(m, Object.assign({}, p, { currency: 'GBP' }), [], NOW), null, 'no rate: no Spent');
});

test('manual rates are today\'s rate only: a lot bought on another day keeps that day\'s', () => {
  const m = demoMirror(NOW);
  m.team = Object.assign({}, m.team, { fxOverride: { USD: 90 } });
  const yesterday = new Date(NOW - 86400000).toISOString().slice(0, 10);
  m.fx = { [yesterday]: { USD: 80, EUR: 95 } };
  m.purchases.p1 = Object.assign({}, m.purchases.p1, { price: 50, currency: 'USD', spentAll: null, boughtOn: yesterday });
  const v = buildView(m, ME, { now: NOW });
  const lot = v.inventory.lotById.p1;
  assert.deepEqual([lot.costL, lot.estimate], [4 * 50 * 80, true], 'yesterday\'s saved rate, never today\'s manual one');
  assert.equal(v.fx.rates.USD, 90, 'today: the manual rate');
  const s1 = v.sales.find(s => s.id === '1460021001');
  assert.equal(Math.round(s1.money.payoutL), Math.round(151.2 * 90), 'a payout not in the bank yet is live');
});

test('the day\'s rates name their source and when it last updated them (Iliria\'98)', () => {
  const v = view();
  assert.equal(v.fx.source, "Iliria'98");
  assert.equal(v.fx.ratesAt, NOW - 2 * 3600000);
  const m = demoMirror(NOW);
  m.fxAt = {};                                       // a day read before 2026-12-06: no source, no time
  const old = buildView(m, ME, { now: NOW }).fx;
  assert.deepEqual([old.source, old.ratesAt], ['', 0]);
});

test('events: nearest date first, like the viagogo listings page', () => {
  assert.deepEqual(view().events.map(e => e.num), [3, 1, 2]);
});

test('event dates as the sites write them, with or without a year', () => {
  /* local calendar day: an event is on the day the venue's clock says */
  const at = s => {
    const t = eventTime(s, NOW);
    if (t === null) return null;
    const d = new Date(t);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  assert.equal(at('2026-11-14 20:45'), '2026-11-14');
  assert.equal(at('22.10.2026'), '2026-10-22');
  assert.equal(at('Sat 14 Nov'), '2026-11-14');
  assert.equal(at('Sat 3 Jan'), '2027-01-03');        // no year: the coming one
  assert.equal(at(''), null);
});

test('nearest first: coming (today included), then past most recent first, then no date', () => {
  const list = [['old', '2026-09-01'], ['none', ''], ['dec', '2026-12-01'], ['this morning', '2026-10-09 08:00'], ['nov', '2026-11-14'], ['last week', '2026-10-01']]
    .map(([n, d]) => ({ n, time: eventTime(d, NOW) }));
  assert.deepEqual(list.sort(byNearest(NOW)).map(x => x.n), ['this morning', 'nov', 'dec', 'last week', 'old', 'none']);
});

/* The team's real events on 2026-10-09: `date` is empty on all of them; the
 * date is in the title (eBileta month first, Posttick dd.mm.yyyy), and
 * Senidah has none, so a viagogo listing linked to it gives it. */
test('real events sort by the date in their titles, or their viagogo listing', () => {
  const m = demoMirror(NOW);
  const ev = (key, num, site, title) => ({ key, num, site, siteId: key.split(':')[1], title, date: '', sectors: [], extra: {}, cats: {}, autoMin: null });
  m.events = Object.fromEntries([
    ev('ebileta:2154', 2, 'ebileta', 'Shqiperi - San Marino - October 6, 2026, 8:45 PM - Air Albania Stadium'),
    ev('efinity:32286', 3, 'efinity', 'Senidah Cair'),
    ev('ebileta-ks:1216', 6, 'ebileta-ks', 'Kosova - Austria - October 4, 2026, 6:00 PM - FADIL VOKRRI STADIUM'),
    ev('ebileta:2174', 8, 'ebileta', 'EGNATIA - MIDTJYLLAND - October 15, 2026, 6:45 PM - Air Albania Stadium'),
    ev('posttick:a', 9, 'posttick', 'Max Amini - 27.11.2026 - 6:30 PM - Pallati i Kongreseve - Tirana - Albania'),
    ev('posttick:b', 10, 'posttick', 'Max Amini - 01.12.2026 - 6:30 PM - Pallati i Kongreseve - Tirana - Albania'),
    ev('ebileta:2182', 11, 'ebileta', 'Shqiperi - Finlande - November 12, 2026, 8:45 PM - Air Albania Stadium')
  ].map(e => [e.key, e]));
  m.requests = {}; m.state = {}; m.sales = {};
  m.listings = { 1: Object.assign({}, demoMirror(NOW).listings['20000000001'], { id: '1', eventKey: 'efinity:32286', when: '2026-10-22T20:00:00' }) };
  const v = buildView(m, ME, { now: NOW });
  assert.deepEqual(v.events.map(e => e.num), [8, 3, 11, 9, 10, 2, 6]);
  assert.equal(new Date(v.events[0].time).getHours(), 18);         // 6:45 PM read from the title
});

test('request order follows the setting, as in the extension: options or number; done last', () => {
  const m = demoMirror(NOW);
  m.state.r2.options = 40;                                 // r2 now has more options than r1 (36)
  const ids = sort => buildView(m, ME, { now: NOW, deviceSettings: { listSort: sort } }).requests
    .filter(r => r.eventKey === 'ebileta:2160').map(r => r.id);
  assert.deepEqual(ids('options'), ['r3', 'r1', 'r2']);    // 0, 36, 40
  assert.deepEqual(ids('number'), ['r1', 'r2', 'r3']);     // #7, #8, #9
});

test('needs attention: fewest options first across events', () => {
  const v = view();
  assert.deepEqual(v.attention.map(r => r.options), [...v.attention.map(r => r.options)].sort((a, b) => a - b));
});

test('Senidah: the bar tables are one sector, the standing areas have no seat data', () => {
  const e = view().events.find(x => x.key === 'efinity:senidah');
  const bar = e.sectors.find(s => s.id === 'BAR TABLES');
  assert.equal(bar.code, 'Bar Table');
  assert.equal(bar.summary.available % 6, 0);                       // whole tables only
  assert.ok(e.sectors.find(s => s.code === 'PARTER').summary.unmapped);
});

/* editing a listing by hand: what the linked request is offered */
import { listingSyncPlan } from '../src/lib/model.js';

test('a listing edited by hand offers its request the new tickets, and done when sold', () => {
  const m = { requests: {
    a: { id: 'a', num: 7, userId: ME, listing: '111', qty: 6, done: false },
    b: { id: 'b', num: 8, userId: 'someone-else', listing: '111', qty: 6, done: false },
    c: { id: 'c', num: 9, userId: ME, listing: '222', qty: 2, done: false }
  } };
  const before = { id: '111', tickets: 6, status: 'Active' };
  assert.deepEqual(listingSyncPlan(m, ME, before, { id: '111', tickets: 4, status: 'Active' }).map(p => [p.num, p.items.map(i => [i.key, i.value, i.on])]),
    [[7, [['qty', 4, true]]]]);
  assert.deepEqual(listingSyncPlan(m, ME, before, { id: '111', tickets: 6, status: 'Sold' })[0].items.map(i => [i.key, i.value, i.on]),
    [['done', true, true]]);
  /* deactivated may be a pause: offered, not ticked */
  assert.deepEqual(listingSyncPlan(m, ME, before, { id: '111', tickets: 6, status: 'Deactivated' })[0].items.map(i => [i.key, i.on]),
    [['done', false]]);
  assert.deepEqual(listingSyncPlan(m, ME, before, { id: '111', tickets: 6, status: 'Active' }), []);
});

test('a listing back on sale offers to reopen its done request', () => {
  const m = { requests: { a: { id: 'a', num: 7, userId: ME, listing: '111', qty: 6, done: true } } };
  const plan = listingSyncPlan(m, ME, { id: '111', tickets: 6, status: 'Sold' }, { id: '111', tickets: 6, status: 'Active' });
  assert.deepEqual(plan[0].items.map(i => [i.key, i.value]), [['done', false]]);
});

test('bought: BOUGHT over the scan, silent, after the open ones; open requests win the event', () => {
  const m = demoMirror(NOW);
  m.requests.r3 = Object.assign({}, m.requests.r3, { bought: true });     // SPLIT by its scan
  const v = buildView(m, ME, { now: NOW });
  const r3 = v.requests.find(r => r.id === 'r3');
  assert.equal(r3.status, 'BOUGHT');
  assert.equal(r3.tone, 'bought');
  assert.equal(r3.muffled, true);
  assert.equal(m.state.r3.status, 'SPLIT', 'the scan\'s own status is kept');
  assert.ok(!v.open.some(r => r.id === 'r3') && !v.attention.some(r => r.id === 'r3'), 'no badge, no attention');
  assert.deepEqual(v.requests.filter(r => r.eventKey === 'ebileta:2160').map(r => r.id), ['r2', 'r1', 'r3']);
  const ev = v.events.find(e => e.key === 'ebileta:2160');
  assert.equal(ev.worst, 'LOW', 'an open request wins over a bought one');
  assert.equal(ev.sectors.find(s => s.id === '14').wanted, 0, 'bought tickets are not wanted');
});

test('bought: an event where every request is bought goes violet; done beats bought', () => {
  const m = demoMirror(NOW);
  for (const id of ['r1', 'r2', 'r3']) m.requests[id] = Object.assign({}, m.requests[id], { bought: true });
  let ev = buildView(m, ME, { now: NOW }).events.find(e => e.key === 'ebileta:2160');
  assert.equal(ev.worst, 'BOUGHT');
  assert.equal(ev.tone, 'bought');
  m.requests.r5 = Object.assign({}, m.requests.r5, { bought: true });     // done
  const r5 = buildView(m, ME, { now: NOW }).requests.find(r => r.id === 'r5');
  assert.notEqual(r5.status, 'BOUGHT');
});

test('buy tracker: per account against the site\'s limit, most left first, full last', () => {
  const v = view();
  const b = v.events.find(e => e.key === 'ebileta:2160').buys;
  assert.equal(b.limit, 4, 'eBileta\'s default');
  assert.equal(b.total, 6, 'only my purchases');
  assert.deepEqual(b.rows.map(r => [r.account.email, r.qty, r.left]), [
    ['mum.account@gmail.com', 0, 4], ['ergi.tickets2@gmail.com', 2, 2], ['ergi.tickets1@gmail.com', 4, 0]
  ]);
  assert.equal(b.rows[2].full, true);
  assert.equal(b.next.account.id, 'a3');
  assert.equal(b.used, 2);
  assert.ok(!v.accounts.some(a => a.id === 'a9'), 'a teammate\'s account is not mine');
  assert.equal(v.requests.find(r => r.id === 'r1').purchased, 6);
});

test('buy tracker: an event\'s own limit beats the site\'s; over the limit is flagged', () => {
  const m = demoMirror(NOW);
  m.team = Object.assign({}, m.team, { eventBuyLimits: { 'ebileta:2160': 3 } });
  const b = buildView(m, ME, { now: NOW }).events.find(e => e.key === 'ebileta:2160').buys;
  assert.equal(b.limit, 3);
  const a1 = b.rows.find(r => r.account.id === 'a1');
  assert.equal(a1.over, true);
  assert.equal(a1.left, -1);
  const other = buildView(m, ME, { now: NOW }).events.find(e => e.key === 'posttick:max-amini-tirana');
  assert.equal(other.buys.limit, null, 'no default for Posttick: no limit');
});

test('price list: a typed price beats the site\'s, which beats what you paid; a request\'s buy price follows it', () => {
  const m = demoMirror(NOW);
  const ev0 = buildView(m, ME, { now: NOW }).events.find(e => e.key === 'ebileta:2160');
  const site = ev0.sectors.find(s => s.price && s.price.source === 'site');
  const bare = ev0.sectors.find(s => !s.price);
  assert.ok(site && bare, 'the demo has a sector with a site price and one without');

  m.sectorPrices = { 'ebileta:2160': { [site.id]: { amount: 4500, currency: 'ALL' }, 12: { amount: 3800, currency: 'ALL' } } };
  m.purchases.p1 = Object.assign({}, m.purchases.p1, { assigned: { listings: {}, sales: {} } });   // no lot on r1's listing: the list alone prices it
  m.purchases.p3 = { id: 'p3', userId: ME, accountId: 'a3', eventKey: 'ebileta:2160', requestId: null, sectorId: bare.id, qty: 1,
    price: 2500, currency: 'ALL', boughtOn: '2026-10-01', orderRef: '', notes: '', createdAt: NOW };
  const v = buildView(m, ME, { now: NOW });
  const ev = v.events.find(e => e.key === 'ebileta:2160');
  assert.deepEqual(ev.sectors.find(s => s.id === site.id).price, { amount: 4500, currency: 'ALL', source: 'list', range: null });
  assert.equal(ev.sectors.find(s => s.id === bare.id).price.source, 'paid');
  assert.equal(ev.sectors.find(s => s.id === bare.id).price.amount, 2500);
  assert.equal(ev.priceCurrency, 'ALL');
  /* r1 sits in sector 12 with no price typed on it: the list's price is its buy price */
  const r1 = v.requests.find(r => r.id === 'r1');
  assert.equal(r1.buy.amount, 3800);
  assert.equal(r1.buy.source, 'price list');
});

test('a Posttick event prices in its own currency: € in Tirana, $ in Istanbul, € when the page never said', () => {
  const KEY = 'posttick:max-amini-tirana';
  const at = currency => {
    const m = demoMirror(NOW);
    m.events[KEY] = Object.assign({}, m.events[KEY], { extra: Object.assign({}, m.events[KEY].extra, { currency }) });
    const v = buildView(m, ME, { now: NOW });
    const ev = v.events.find(e => e.key === KEY);
    return { ev, r4: v.requests.find(r => r.id === 'r4') };
  };
  const tirana = at('€');
  assert.equal(tirana.ev.priceCurrency, 'EUR');
  assert.equal(tirana.r4.buy.currency, 'EUR');

  const istanbul = at('$');
  assert.equal(istanbul.ev.priceCurrency, 'USD');             // the default for its lots, purchases and price list
  assert.equal(istanbul.r4.buy.currency, 'USD');
  assert.equal(istanbul.r4.buy.amount, 245);
  assert.ok(istanbul.ev.sectors.filter(s => s.price && s.price.source === 'site').every(s => s.price.currency === 'USD'));

  assert.equal(at(undefined).ev.priceCurrency, 'EUR');
  assert.equal(eventCurrencyOf({ site: 'efinity', extra: { currency: '$' } }), 'RSD', 'only Posttick events carry their own');
});

test('Posttick Istanbul: "12/15/2026" in the title is 15 December, at the start the page states', () => {
  const KEY = 'posttick:max-amini-tirana';
  const shown = (date, extra) => {
    const m = demoMirror(NOW);
    m.events[KEY] = Object.assign({}, m.events[KEY], { title: 'Max Amini - 12/15/2026 - Istanbul - Turkey', date, extra });
    return buildView(m, ME, { now: NOW }).events.find(e => e.key === KEY);
  };
  /* as a PC saves it once it has read the page: its date, and the split of the title with it */
  const ev = shown('2026-12-15 19:30', { currency: '$' });
  assert.deepEqual(ev.info, { name: 'Max Amini', date: '2026-12-15', time: '19:30', venue: 'Istanbul, Turkey' });
  assert.equal(ev.time, new Date(2026, 11, 15, 19, 30).getTime());
  /* tracked before a PC read the page: the day alone, never 12 May or no date at all */
  const bare = shown('', { currency: '$' });
  assert.equal(bare.info.date, '2026-12-15');
  assert.equal(bare.time, new Date(2026, 11, 15).getTime());
});

test('a required update: the PCs on an older version are marked, the others not (2026-12-02)', () => {
  const m = demoMirror(NOW);
  m.devices = [
    { id: 'pc1', userId: ME, name: 'Office', lastSeen: NOW - 60000, version: '7.13.2' },
    { id: 'pc2', userId: ME, name: 'Laptop', lastSeen: NOW - 60000, version: '7.13.3' },
    { id: 'pc3', userId: ME, name: 'Old box', lastSeen: NOW - 60000, version: '' }
  ];
  const at = minsAgo => ({ version: '7.13.3', url: 'https://x.test/st.zip', note: '', at: NOW - minsAgo * 60000, by: 'Ergi' });
  const marks = v => Object.fromEntries(v.devices.map(d => [d.name, d.blocked]));
  m.team = Object.assign({}, m.team, { update: at(5) });
  let v = buildView(m, ME, { now: NOW });
  assert.deepEqual(marks(v), { Office: false, Laptop: false, 'Old box': false }, 'shared 5 minutes ago: nobody stopped yet');
  m.team = Object.assign({}, m.team, { update: at(11) });
  v = buildView(m, ME, { now: NOW });
  assert.deepEqual(marks(v), { Office: true, Laptop: false, 'Old box': true }, 'required: the older PCs are stopped, the one that said nothing too');
  assert.equal(v.devices.find(d => d.name === 'Office').version, '7.13.2');
  assert.deepEqual(v.requiredUpdate, { version: '7.13.3', url: 'https://x.test/st.zip', from: NOW - 60000 });
  delete m.team.update;
  v = buildView(m, ME, { now: NOW });
  assert.equal(v.requiredUpdate, null);
  assert.ok(v.devices.every(d => !d.blocked), 'nothing shared: nobody stopped');
});

/* ---------------- StubHub read on StubHub (the extension's docs/plans/stubhub.md phase 4) ---------------- */
import { toListing, toSale, toTeamPrice } from '../src/lib/shapes.js';

test('phase 4: rows read on StubHub keep their StubHub event and who read them; team prices keep their market', () => {
  const l = toListing({ listing_id: 'sh:3300000047', user_id: 'u', market: 'stubhub', seen_by: 'Office PC', sh_event_id: '107500001' });
  assert.deepEqual([l.market, l.seenBy, l.shEventId], ['stubhub', 'Office PC', '107500001']);
  assert.equal(toListing({ listing_id: '14000000001', user_id: 'u' }).shEventId, '', 'none before the column, or on viagogo');
  const s = toSale({ sale_id: 'sh:288700001', user_id: 'u', market: 'stubhub', seen_by: 'app', sh_event_id: '' });
  assert.deepEqual([s.market, s.seenBy, s.shEventId], ['stubhub', 'app', '']);
  assert.deepEqual([toTeamPrice({ listing_id: 'sh:1', market: 'stubhub', sh_event_id: '9' }).market, toTeamPrice({ listing_id: '1' }).market], ['stubhub', 'viagogo']);
});

test('phase 4: a teammate\'s StubHub listing read on StubHub is among the sector\'s team prices, marked StubHub; a listing shows who read it', () => {
  const m = demoMirror(NOW);
  const r1 = buildView(m, ME, { now: NOW }).requests.find(r => r.id === 'r1');
  const alex = Object.values(m.teamPrices).find(t => t.userId !== ME && t.price === 79);
  m.teamPrices['sh:3300000047'] = Object.assign({}, alex, { id: 'sh:3300000047', price: 75, market: 'stubhub', shEventId: '107500001' });
  const team = buildView(m, ME, { now: NOW }).requests.find(r => r.id === 'r1').teamPrices;
  assert.deepEqual(team.map(t => [t.owner, t.price, t.market]).sort((a, b) => a[1] - b[1]), [['Alex', 75, 'stubhub'], ['Alex', 79, 'viagogo']]);
  assert.equal(r1.teamPrices[0].payout, undefined);
  const mine = Object.values(m.listings).find(x => x.userId === ME);
  m.listings[mine.id] = Object.assign({}, mine, { seenBy: 'Office PC' });
  const lv = buildView(m, ME, { now: NOW }).listings.find(x => x.id === mine.id);
  assert.equal(lv.seenBy, 'Office PC');
});

test('a price the app learned from a lot is not a face value', () => {
  const m = demoMirror(NOW);
  const sec = m.events['ebileta:2160'].sectors.find(s => s.code === 'E106') || m.events['ebileta:2160'].sectors[0];
  m.sectorPrices = { 'ebileta:2160': { [sec.id]: { amount: 3000, currency: 'ALL', source: 'learned' } } };
  const ev = buildView(m, ME, { now: NOW }).events.find(e => e.key === 'ebileta:2160');
  assert.equal(ev.sectors.find(s => s.id === sec.id).price.source, 'learned');
  assert.equal(ev.sectors.find(s => s.id === sec.id).price.amount, 3000);
  m.sectorPrices['ebileta:2160'][sec.id].source = 'typed';
  const typed = buildView(m, ME, { now: NOW }).events.find(e => e.key === 'ebileta:2160');
  assert.equal(typed.sectors.find(s => s.id === sec.id).price.source, 'list');
});

test('a price row keeps where it came from; rows from before the column are typed', async () => {
  const { toSectorPrice } = await import('../src/lib/shapes.js');
  assert.equal(toSectorPrice({ amount: '3000', currency: 'ALL', source: 'learned' }).source, 'learned');
  assert.equal(toSectorPrice({ amount: '3000', currency: 'ALL' }).source, 'typed');
});

/* ---------------- the stage (docs/plans/listing-score.md 7) ---------------- */
import { toEvent, toVenue, placeVenues } from '../src/lib/shapes.js';
import { MATE } from '../src/lib/demo.js';

const handWorld = extra => {
  const m = demoMirror(NOW);
  m.venues = { v1: toVenue({ id: 'v1', name: 'Arena Kombëtare', city: 'Tirana', country: 'AL', tz: 'Europe/Tirane', kind: 'arena', sections: [] }) };
  m.events['ev:h1'] = toEvent(Object.assign({ key: 'ev:h1', num: 20, site: null, site_id: null, title: 'Dua Lipa', date: '', sectors: [], extra: {}, cats: {},
    venue_id: 'v1', kind: 'concert', details: { artist: 'Dua Lipa' }, title_auto: true, starts_on: '2027-06-01', starts_time: '21:00:00',
    status: 'scheduled', links: [{ market: 'viagogo', id: '161677777', url: '' }] }, extra || {}));
  return placeVenues(m);
};
const handIn = (m, who) => buildView(m, who, { now: NOW }).events.find(e => e.key === 'ev:h1');
const mateListing = () => toTeamPrice({ listing_id: 't9', user_id: MATE, event_key: null, vg_event_id: '161677777', status: 'Active', price: 90, currency: 'USD', tickets: 2 });

test('stage: Listed when the team has a live listing on the event\'s viagogo event', () => {
  const m = handWorld();
  assert.equal(handIn(m, ME).lane, 'review', 'nothing on it yet: Under review');
  m.teamPrices.t9 = mateListing();
  const ev = handIn(m, ME);
  assert.equal(ev.lane, 'listed');
  assert.equal(ev.laneLabel, 'Listed');
  assert.equal(handIn(m, MATE).lane, 'listed', 'the whole team sees it Listed');
  m.teamPrices.t9 = Object.assign(mateListing(), { status: 'Sold' });
  assert.equal(handIn(m, ME).lane, 'review', 'sold out: no longer Listed');
});

test('stage: your lot makes it Holding for you, Under review for a teammate', () => {
  const m = handWorld();
  const p = Object.values(m.purchases).find(x => x.userId === ME);
  m.purchases.ph = Object.assign({}, p, { id: 'ph', eventKey: 'ev:h1', sectorId: null, requestId: null });
  assert.equal(handIn(m, ME).lane, 'holding');
  assert.equal(handIn(m, MATE).lane, 'review', 'Holding is yours alone');
  /* a lot kept only by its viagogo event (no event tracked it when it was bought) */
  const m2 = handWorld();
  m2.purchases.pv = Object.assign({}, p, { id: 'pv', eventKey: null, vgEventId: '161677777', sectorId: null, requestId: null });
  assert.equal(handIn(m2, ME).lane, 'holding');
});

test('stage: Passed while the team sees what it was pinned over; a ticket-site event is Tracked', () => {
  const m = handWorld({ stage_pin: 'passed', pinned_over: 'review' });
  const ev = handIn(m, ME);
  assert.equal(ev.lane, 'passed');
  assert.equal(ev.laneLabel, 'Passed');
  assert.equal(ev.pinned, true);
  m.teamPrices.t9 = mateListing();
  const moved = handIn(m, ME);
  assert.equal(moved.lane, 'listed', 'a team listing appeared: the pin no longer counts');
  assert.equal(moved.pinned, false);
  assert.equal(buildView(m, ME, { now: NOW }).events.find(e => e.key === 'ebileta:2160').lane, 'tracked');
});

test('stage: your own StubHub listing is Listed for you, and Passed and Undo passed still work for you', () => {
  const m = handWorld({ stage_pin: 'passed', pinned_over: 'review' });
  const l = Object.values(m.listings).find(x => x.userId === ME);
  m.listings['sh:1'] = Object.assign({}, l, { id: 'sh:1', market: 'stubhub', eventKey: 'ev:h1', vgEventId: '', status: 'Active' });
  const ev = handIn(m, ME);
  assert.equal(ev.lane, 'listed', 'your own listing shows over the pin, for you');
  assert.equal(ev.pinned, true, 'the pin was set over what the team sees (Under review), so Undo passed is offered');
  assert.equal(handIn(m, MATE).lane, 'passed', 'a teammate does not see your StubHub listing: Passed');
});

/* Minimum profit (the extension's docs/plans/min-profit.md): yours alone,
 * the listing's wins and its request shows the same one; counted over the
 * whole listing (C2); locked once all of it sold or its event is over (M6) */
test('minimum profit: typed or x1.3, the floor, below, sold in parts, locked', () => {
  const v = view();
  const typed = v.listings.find(l => l.id === '20000000002');
  assert.equal(typed.minProfit.typed, 3000);
  assert.equal(typed.minProfit.source, 'listing');
  assert.equal(typed.minProfit.price, 93.31, '(4,000 + 3,000) L ÷ 83.36 ÷ 90 %, rounded up');
  assert.equal(typed.minProfit.below, true);
  assert.equal(typed.minProfit.pct, 34.6);
  const dflt = v.listings.find(l => l.id === '20000000001');
  assert.equal(dflt.minProfit.source, 'default');
  assert.equal(dflt.minProfit.perTicket, 1200);
  assert.equal(dflt.minProfit.below, false);
  const r1 = v.requests.find(r => r.id === 'r1');
  assert.equal(r1.minProfit, dflt.minProfit, 'a request shows its listing\'s');

  /* sold in parts: what its sales brought counts, the floor for the rest drops */
  const m = demoMirror(NOW);
  m.sales.s1.listingId = '20000000001';
  const part = buildView(m, ME, { now: NOW }).listings.find(l => l.id === '20000000001').minProfit;
  assert.equal(part.soldTickets, 2);
  assert.ok(part.earnedL > 12000 && part.price < dflt.minProfit.price, part);
  assert.equal(part.locked, false);

  /* sold whole, then the event over */
  const sold = demoMirror(NOW);
  Object.assign(sold.listings['20000000002'], { status: 'Sold', tickets: 0 });
  sold.sales.s4.listingId = '20000000002';
  assert.equal(buildView(sold, ME, { now: NOW }).listings.find(l => l.id === '20000000002').minProfit.why, 'sold');
  const later = Date.parse('2026-12-01T12:00:00Z');
  const over = buildView(demoMirror(later), ME, { now: later }).listings.find(l => l.id === '20000000002').minProfit;
  assert.equal(over.locked, true);
  assert.equal(over.why, 'over');
  assert.equal(over.below, false, 'no Below minimum once nothing can be done');
  assert.equal(over.typed, 3000, 'kept, shown read-only');
});
