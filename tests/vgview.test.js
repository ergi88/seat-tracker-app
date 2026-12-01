/* A saved viagogo event scan in the app: the drawer's filters over it, and
 * what changed between the two saved scans. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildView } from '../src/lib/model.js';
import { demoMirror, demoVgScans, ME } from '../src/lib/demo.js';
import { listingsOf, changesOf, timelineOf, standKey, daysTable } from '../src/lib/vgview.js';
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
