/* A saved viagogo event scan in the app: the drawer's filters over it, and
 * what changed between the two saved scans. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildView } from '../src/lib/model.js';
import { demoMirror, demoVgScans, ME } from '../src/lib/demo.js';
import { listingsOf, changesOf, timelineOf, standKey, daysTable, mergedOf, marketMapOf, marketTone } from '../src/lib/vgview.js';
import { SK } from '../src/lib/sk.js';

const NOW = new Date(2026, 10, 12, 14, 0).getTime();
const v = buildView(demoMirror(NOW), ME, { now: NOW });
const ev = v.events.find(e => e.key === 'ebileta:2160');
const [newer, older, oldest] = demoVgScans(NOW).filter(x => x.eventId === '161613530');

test('stored scans: one entry per viagogo event, the team\'s, newest first, on its tracked event too', () => {
  assert.deepEqual(v.vgEvents.map(g => [g.vgEventId, g.scans.length]), [['161613530', 3], ['161600003', 1], ['161600005', 0]]);
  assert.equal(new Set(v.vgEvents[0].scans.map(x => x.by)).size, 2, 'stored by two people\'s PCs');
  assert.deepEqual(v.vgEvents[0].scans.map(x => x.dbId), ['vg2', 'vg1', 'vg0'], 'newest first');
  assert.equal(ev.vgScans.vgEventId, '161613530');
  assert.equal(ev.vgScans.latest.at, newer.at);
  assert.equal(v.vgEvents[0].latest.rows, null, 'the list syncs without the rows');
});

test('listings: the drawer\'s totals, then each filter narrows them', () => {
  const all = listingsOf(newer, { layout: 'sections' }, { ev });
  assert.equal(all.totals.listings, newer.rows.filter(r => !r.sold && r.price > 0).length);
  assert.equal(all.totals.ownListings, 2);
  assert.ok(all.standsOn, 'Air Albania codes on an eBileta event: stand chips');

  const mine = listingsOf(newer, { layout: 'sections', onlyMine: true }, { ev });
  assert.deepEqual(mine.sections.map(s => s.label).sort(), ['E106', 'W105']);

  const east = listingsOf(newer, { layout: 'sections', stands: ['E'] }, { ev });
  assert.ok(east.sections.length && east.sections.every(s => standKey(s.label) === 'E'));

  const found = listingsOf(newer, { layout: 'sections', q: 'e10' }, { ev });
  assert.ok(found.sections.every(s => /E10/.test(s.label)));
  assert.equal(listingsOf(newer, { layout: 'sections', q: '20000000001' }, { ev }).sections[0].label, 'E106', 'a listing ID finds its section');

  const instant = listingsOf(newer, { layout: 'sections', instant: true }, { ev, bought: new Set(['20000000001']) });
  assert.ok(instant.totals.listings < all.totals.listings && instant.all.listings === all.totals.listings);
  assert.ok(Object.values(SK.market.storeOf(newer).sections).some(s => s.label === 'E106'));
  assert.ok(instant.sections.some(s => s.label === 'E106'), 'yours whose request is Bought counts as in hand');
});

test('by price: cheapest first, tickets and sector price narrow it', () => {
  const any = listingsOf(newer, { layout: 'price' }, { ev });
  assert.ok(any.found.every((r, i) => !i || any.found[i - 1].price <= r.price));
  const single = listingsOf(newer, { layout: 'price', qty: 'single' }, { ev });
  assert.ok(single.found.length && single.found.every(r => r.qtyMax === 1));
  const ten = listingsOf(newer, { layout: 'price', qty: 'over10' }, { ev });
  assert.ok(ten.found.every(r => r.qtyMax > 10));
  assert.ok(any.groups.length > 1, 'sector prices from the event\'s price list');
  const g = any.groups.find(x => x.amount > 0);
  const at = listingsOf(newer, { layout: 'price', price: g.amount }, { ev });
  assert.ok(at.group && at.found.every(r => g.sections.some(s => s.key === r.sectionKey)));
  assert.equal(listingsOf(newer, { layout: 'price' }, { ev: null }).groups.length, 0, 'no tracked event, no sector prices');
});

test('changes: the older scan to the newer, by kind, only sections that changed', () => {
  const d = changesOf(older, newer, { kind: 'all', onlyChanged: true }, { ev });
  assert.equal(d.counts.all, d.changes.length);
  assert.ok(d.counts.new === 5 && d.counts.gone > 0 && d.counts.down > 0);
  const gone = changesOf(older, newer, { kind: 'gone' }, { ev });
  assert.ok(gone.shown.length && gone.shown.every(s => gone.changesIn(s.key).every(c => c.kind === 'gone')));
  const everything = changesOf(older, newer, { kind: 'all', onlyChanged: false }, { ev });
  assert.ok(everything.shown.length > d.shown.length, 'unticked, sections with no change show too');
  const mineMoved = d.changes.find(c => c.b && c.b.id === '20000000001');
  assert.equal(mineMoved.delta, -5, 'your E106 listing went from $84 to $79');
});

test('three or more scans: a timeline, oldest first, each listing followed', () => {
  const T = timelineOf([newer, oldest, older], { onlyChanged: true }, { ev });
  assert.deepEqual(T.scans.map(s => s.at), [oldest.at, older.at, newer.at], 'oldest on the left, whatever order they were ticked in');
  assert.equal(T.cols.length, 3);
  assert.ok(T.cols[0].listings < T.cols[1].listings, 'a few listings were not up a day before');
  assert.ok(T.shown.length && T.shown.every(s => s.changed), 'only sections that changed');
  assert.ok(timelineOf([newer, oldest, older], { onlyChanged: false }, { ev }).shown.length >= T.shown.length);
  const mine = T.tracks.find(t => t.cells.some(r => r && r.id === '20000000001'));
  assert.deepEqual(mine.cells.map(r => r && r.price), [84, 84, 79], 'your E106 listing: $84, $84, then $79');
  assert.ok(T.tracksIn(mine.key).includes(mine));
  assert.ok(T.standsOn && T.stands.length, 'the stand chips, as in Changes');
  const east = timelineOf([newer, oldest, older], { onlyChanged: false, stands: ['E'] }, { ev });
  assert.ok(east.shown.length && east.shown.every(s => standKey(s.label) === 'E'));
  assert.equal(T.steps.length, 2, 'what changed from each scan to the next');
});

test('daily records: on their event, newest first; an event with only days is listed too', () => {
  const g = v.vgEvents.find(x => x.vgEventId === '161613530');
  assert.equal(g.days.length, 4);
  assert.ok(g.days.every((d, i) => !i || g.days[i - 1].day > d.day), 'newest first');
  const only = v.vgEvents.find(x => x.vgEventId === '161600005');
  assert.equal(only.latest, null, 'no stored scan, only days');
  assert.equal(only.days.length, 2);
  assert.ok(only.name);
});

test('daysTable: each day\'s main kind, with estimated sales and their average price', () => {
  const g = v.vgEvents.find(x => x.vgEventId === '161613530');
  const rows = daysTable(g.days);
  assert.equal(rows.length, 4);
  assert.deepEqual(rows.map(r => r.day), g.days.map(d => d.day), 'newest first');
  for (const [i, r] of rows.entries()) {
    const k = g.days[i].summary.kinds[g.days[i].summary.main];
    assert.equal(r.listings, k.last.listings);
    assert.equal(r.tickets, k.last.tickets);
    assert.equal(r.low, k.low);
    assert.equal(r.soldTickets, k.sold.tickets);
    assert.equal(r.scans, g.days[i].scans);
    assert.equal(r.currency, 'USD');
    if (r.soldTickets) assert.equal(r.avgSold, Math.round(k.sold.value / k.sold.tickets * 100) / 100);
    else assert.equal(r.avgSold, null);
  }
  assert.ok(rows.some(r => r.soldTickets > 0), 'the demo sells something');
  assert.deepEqual(daysTable([{ day: '2026-11-01', scans: 1, summary: { v: 1, main: '', kinds: {} } }]), [], 'a day with no kind shows nothing');
});

test('StubHub (the extension\'s docs/plans/stubhub.md phase 2): its own entry, even under viagogo\'s number; on the event that links it; its own Sell page', () => {
  const m = demoMirror(NOW);
  const EV = '107524102';
  m.events['ebileta:2160'].links = (m.events['ebileta:2160'].links || []).concat({ market: 'stubhub', id: EV, url: '' });
  const base = demoVgScans(NOW)[0];
  /* a StubHub scan of the linked event, and one that shares viagogo's number */
  m.vgScans.sh1 = Object.assign({}, base, { dbId: 'sh1', id: 'sh1', market: 'stubhub', eventId: EV, eventKey: null, rows: null });
  m.vgScans.sh2 = Object.assign({}, base, { dbId: 'sh2', id: 'sh2', market: 'stubhub', eventId: base.eventId, eventKey: null, rows: null });
  const w = buildView(m, ME, { now: NOW });
  const sh = w.vgEvents.find(g => g.key === 'sh-' + EV);
  assert.ok(sh, 'StubHub\'s event is keyed sh-<number>');
  assert.deepEqual([sh.market, sh.platform, sh.vgEventId, sh.url], ['stubhub', 'StubHub', EV, `https://www.stubhub.ie/event/${EV}/`]);
  assert.equal(sh.eventKey, 'ebileta:2160', 'the event that links it');
  const same = w.vgEvents.find(g => g.key === 'sh-' + base.eventId);
  assert.deepEqual(same.scans.map(x => x.dbId), ['sh2'], 'never mixed with viagogo\'s scans of the same number');
  assert.equal(w.vgEvents.find(g => g.key === base.eventId).scans.some(x => x.market === 'stubhub'), false);
  const e = w.events.find(x => x.key === 'ebileta:2160');
  assert.equal(e.vgScans.market, 'viagogo');
  assert.equal(e.shScans.key, 'sh-' + EV);
  assert.equal(e.shSellUrl, `https://www.stubhub.ie/sell/sellTicket?eventIds=${EV}`);
});

/* The extension's docs/plans/stubhub.md phase 3: the event's viagogo and
 * StubHub scans as one list (Market scans' Both tab), and its Market map. */
const SH_SCAN = {
  market: 'stubhub', eventId: '555', at: NOW - 30 * 864e5, currency: 'USD', complete: true, rows: [
    { id: 's1', label: 'E202', row: '12', price: 142, currency: 'USD', qtyMin: 4, qtyMax: 4, mine: false },
    { id: 's2', label: 'E101', row: '3', price: 60, currency: 'USD', qtyMin: 2, qtyMax: 2, mine: true },
    { id: 's3', label: 'Parking', row: '', price: 20, currency: 'USD', qtyMin: 1, qtyMax: 1, mine: false }
  ]
};

test('both platforms: one list by map sector, the look-alike pair counted once, ranks per platform, the cheapest anywhere', () => {
  const one = mergedOf(newer, null, {}, { ev, toUsd: v.toUsd, now: NOW });
  const b = mergedOf(newer, SH_SCAN, {}, { ev, toUsd: v.toUsd, now: NOW });
  assert.equal(b.totals.pairs, 1);
  assert.equal(b.totals.listings, one.totals.listings + 3 - 1, 'the pair once');
  assert.deepEqual(b.platforms.map(p => [p.market, p.own, p.stale]), [['viagogo', true, false], ['stubhub', false, true]], 'the other scan is a month old: greyed');
  const e101 = b.sections.find(s => s.key === 'sec:E101');
  assert.equal(e101.cheapestUsd, 60);
  assert.deepEqual(e101.rows.map(r => [r.market, r.rank, r.anywhere]), [['stubhub', 1, true], ['viagogo', 1, false], ['viagogo', 2, false]]);
  const twins = b.sections.find(s => s.key === 'sec:E202').rows.filter(r => r.pair);
  assert.deepEqual(twins.map(r => [r.market, r.counted]), [['viagogo', true], ['stubhub', false]], 'viagogo\'s half counts');
  assert.deepEqual(b.sections.filter(s => !s.mapped).map(s => s.key), ['name:stubhub:PARKING'], 'no sector: its own name');
  assert.ok(b.shown, 'what the filters leave');
  const only = mergedOf(newer, SH_SCAN, { only: 'stubhub' }, { ev, toUsd: v.toUsd, now: NOW });
  assert.deepEqual([only.totals.listings, only.totals.pairs], [3, 0], 'StubHub alone');
});

test('the Market map: each sector its cheapest in dollars and listings; the colour range from the drawn ones; cheap red → dear green', () => {
  const mm = marketMapOf(mergedOf(newer, SH_SCAN, {}, { ev, toUsd: v.toUsd, now: NOW }));
  assert.deepEqual(mm.byCode.E101, { key: 'sec:E101', cheapest: 60, listings: 3, tickets: 15 });
  assert.deepEqual(mm.unmapped.map(s => s.key), ['name:stubhub:PARKING']);
  assert.ok(mm.range[0] > 20, 'Parking is not drawn, so it sets no colour');
  assert.equal(marketTone(mm.range[0], mm.range), 'm1');
  assert.equal(marketTone(mm.range[1], mm.range), 'm4');
  const tones = Object.values(mm.byCode).map(x => marketTone(x.cheapest, mm.range));
  for (const t of ['m1', 'm2', 'm3', 'm4']) assert.ok(tones.filter(x => x === t).length >= tones.length / 8, `${t}: quartiles spread the colours, one dear section or not`);
  assert.equal(marketTone(90, [10, 110]), 'm4', 'no cuts: a straight line');
  assert.equal(marketTone(null, mm.range), 'none');
  assert.equal(marketTone(50, [50, 50]), 'm2', 'one price: no spread');
  assert.equal(marketMapOf(null).range, null);
});

test('dollars at the day\'s rate, the team\'s override first', () => {
  assert.equal(v.toUsd(100, 'USD', newer.at), 100);
  assert.ok(v.toUsd(100, 'EUR', newer.at) > 100);
});
