/* Scheduled listing scans in the app (the extension's
 * docs/plans/listing-scans.md, step 7): each event's setting and what its
 * scans would read, the venue's stands kept when its sections are edited,
 * Fill from a platform's layout, stored scans with a scope compared on what
 * both read, and StubHub's own figures outside a scan on the Market map.
 * The scan PC per event (the extension's docs/plans/scan-devices.md,
 * 7.18.0): the pick, who scans now, the PCs that can be picked, and each
 * PC's events and readiness in Settings. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildView } from '../src/lib/model.js';
import { demoMirror, demoVgScans, demoLayouts, ME } from '../src/lib/demo.js';
import { placeVenues, sectionsWithStands, toDevice } from '../src/lib/shapes.js';
import { outsideOf, marketMapOf, mergedOf, changesOf } from '../src/lib/vgview.js';
import { SK } from '../src/lib/sk.js';

const NOW = new Date(2026, 10, 12, 14, 0).getTime();
const KEY = 'ebileta:2160';
const viewOf = m => buildView(placeVenues(m), ME, { now: NOW });
const evOf = m => viewOf(m).events.find(e => e.key === KEY);

test('an event\'s automatic scans: its own interval and scope, and what its viagogo page would read now', () => {
  const ev = evOf(demoMirror(NOW));
  const L = ev.listScan;
  assert.deepEqual(L.setting, { scope: 'listed', codes: [], every: 120 });
  assert.equal(L.every, 120);
  assert.equal(L.own, true);
  assert.equal(L.everyText, 'every 2 h');
  assert.equal(L.scopeLabel, 'Sectors with listings');
  assert.equal(L.off, false);
  /* the team's one live listing is in E106 */
  assert.deepEqual(L.pages, [{ market: 'viagogo', ids: ['161613530'], text: 'Sectors with listings: E106', why: '' }]);
  assert.ok(L.stands > 40, 'its venue gives every drawn section a stand');
  const newest = demoVgScans(NOW).filter(x => x.eventId === '161613530').sort((a, b) => b.at - a.at)[0];
  assert.equal(L.lastAt, newest.at);
  assert.equal(L.lastBy, newest.by);
});

test('the team\'s interval when the event has none; off for the team, an event\'s own still runs', () => {
  const m = demoMirror(NOW);
  delete m.events[KEY].extra.listScan;
  let L = evOf(m).listScan;
  assert.equal(L.every, 60, 'every hour by default (D25)');
  assert.equal(L.own, false);
  assert.equal(L.everyText, 'every hour (team)');
  assert.equal(L.scopeLabel, 'Everything');
  assert.equal(L.pages[0].text, 'Everything');

  m.team = Object.assign({}, m.team, { listScanMin: 0 });
  L = evOf(m).listScan;
  assert.equal(L.every, 0);
  assert.equal(L.off, true);

  m.events[KEY].extra.listScan = { every: 360 };
  L = evOf(m).listScan;
  assert.equal(L.every, 360);
  assert.equal(L.off, false);
  assert.equal(L.everyText, 'every 6 h');
});

test('Tribunes with listings: the stand of each listed sector, whole; with no stands at the venue it reads nothing', () => {
  const m = demoMirror(NOW);
  m.events[KEY].extra.listScan = { scope: 'stands' };
  const p = evOf(m).listScan.pages[0];
  assert.equal(p.why, '');
  /* E106 is in stand E: all 20 of its sections (E101-E109, E201-E211), in the venue's order */
  assert.match(p.text, /^Tribunes with listings: (E\d{3}, ){5}E\d{3} \+14$/);

  m.venues['v-air-albania'].sections = m.venues['v-air-albania'].sections.map(({ code, name }) => ({ code, name }));
  const L = evOf(m).listScan;
  assert.equal(L.stands, 0);
  assert.equal(L.pages[0].why, SK.listScan.WHY['no-stands']);
});

test('Picked sectors: the label counts them; a cancelled event is not scanned', () => {
  const m = demoMirror(NOW);
  m.events[KEY].extra.listScan = { scope: 'picked', codes: ['E106', 'W105'] };
  let L = evOf(m).listScan;
  assert.equal(L.scopeLabel, 'Picked sectors (2)');
  assert.equal(L.pages[0].text, 'Picked sectors: E106, W105');
  m.events[KEY].status = 'cancelled';
  L = evOf(m).listScan;
  assert.equal(L.off, true);
});

test('a venue\'s sections keep their stands by code when its lines are edited; the form\'s stands decide when it sends them', () => {
  const N = SK.util.normKey;
  const was = { sections: [{ code: 'N101', name: '', stand: 'North' }, { code: 'E106', name: '', stand: 'East' }] };
  /* the lines editor gives { code, name } only: each keeps the stand it had, a new one has none */
  assert.deepEqual(sectionsWithStands([{ code: 'n101', name: 'Lower' }, { code: 'E107', name: '' }], undefined, was),
    [{ code: 'n101', name: 'Lower', stand: 'North' }, { code: 'E107', name: '' }]);
  /* the form's stands (folded code -> stand): one changed, one taken off */
  assert.deepEqual(sectionsWithStands([{ code: 'N101', name: '' }, { code: 'E106', name: '' }], { [N('N101')]: ' Nord ' }, was),
    [{ code: 'N101', name: '', stand: 'Nord' }, { code: 'E106', name: '' }]);
  /* a list that carries its own stands (a new venue), 40 letters at most */
  const long = 'x'.repeat(60);
  assert.deepEqual(sectionsWithStands([{ code: 'A', name: '', stand: long }], undefined, null), [{ code: 'A', name: '', stand: 'x'.repeat(40) }]);
});

test('Fill from StubHub: the sections the venue lacks, each with its zone as its stand; nothing it has', () => {
  const [layout] = demoLayouts().map(SK.layouts.fromRow);
  assert.equal(layout.venueId, 'v-air-albania');
  const venue = demoMirror(NOW).venues['v-air-albania'];
  assert.deepEqual(SK.layouts.fillVenue(venue, layout), [{ code: 'N120', name: '', stand: 'Stand N' }, { code: 'N121', name: '', stand: 'Stand N' }]);
  assert.deepEqual(SK.layouts.fillVenue({ sections: [] }, layout).length, 42);
});

test('stored scans: one that read some sectors only is compared with another on the sections both read (D14)', () => {
  const [, older, oldest] = demoVgScans(NOW).filter(x => x.eventId === '161613530');
  assert.ok(SK.market.isScoped(oldest), 'the oldest is a scan of the listed sectors');
  assert.ok(!SK.market.isScoped(older));
  const D = changesOf(oldest, older, {}, {});
  assert.deepEqual([...D.overlap].sort(), ['E106', 'E107', 'W105', 'W106']);
  assert.ok(D.changes.length > 0);
  assert.ok(D.changes.every(c => D.overlap.includes(String((c.b || c.a).k))), 'a listing elsewhere is neither new nor removed');
  /* the view lists it with its scope */
  const g = viewOf(demoMirror(NOW)).vgEvents.find(x => x.vgEventId === '161613530');
  assert.deepEqual(g.scans.find(x => x.dbId === 'vg0').scope, { kind: 'listed', codes: ['E106', 'E107', 'W105', 'W106'], ids: [] });
});

test('Market map: StubHub\'s own figures colour the sectors a scoped StubHub scan did not read, never one it did', () => {
  const v = viewOf(demoMirror(NOW));
  const ev = v.events.find(e => e.key === KEY);
  const row = (id, k, price) => ({ id, anon: false, k, label: k, row: '', price, currency: 'USD', qtyMin: 2, qtyMax: 2, features: [], mine: false, sold: false });
  const sh = {
    market: 'stubhub', eventId: '150000001', at: NOW - 3600e3, currency: 'USD', complete: true, signedIn: true,
    scope: { kind: 'picked', codes: ['E106'], ids: ['5005'] },
    rows: [row('9001', 'E106', 120), row('9002', 'E106', 135)],
    summary: { outside: {
      5001: [3, 7, 40, 55, 90, 'Section N101'],
      5002: [2, 2, 30, 30, 30, 'Section E106'],      // read by the scan itself: its rows win
      5003: [1, 1, 10, 10, 10, 'Gate 9 Hospitality'] // maps to no sector: left out
    } }
  };
  const toUsd = (n, cur) => (cur === 'USD' ? n : null);
  const out = outsideOf(sh, ev, toUsd);
  assert.deepEqual(out.map(x => [x.codes, x.cheapest, x.listings, x.tickets]), [[['N101'], 40, 3, 7], [['E106'], 30, 2, 2]]);
  assert.deepEqual(outsideOf(Object.assign({}, sh, { market: 'viagogo' }), ev, toUsd), [], 'viagogo has no such figures');

  const merged = mergedOf(sh, null, { only: 'all' }, { ev, toUsd, now: NOW });
  const map = marketMapOf(merged, out);
  assert.equal(map.byCode.N101.figures, true);
  assert.equal(map.byCode.N101.cheapest, 40);
  assert.equal(map.byCode.N101.listings, 3);
  assert.ok(!map.byCode.E106.figures, 'E106 keeps what the scan read');
  assert.equal(map.byCode.E106.cheapest, 120);
  assert.equal(map.range[0], 40, 'the figures count in the colour range');
  /* without the figures, as before */
  assert.equal(marketMapOf(merged).byCode.N101, undefined);
});

/* ---------------- the scan PC per event (docs/plans/scan-devices.md) ------- */

test('a PC\'s row brings what it can scan (devices.scan); a PC before 7.18.0 has none', () => {
  const scan = { viagogo: { on: true, pausedUntil: 0, since: 5 }, stubhub: { on: false, pausedUntil: 0, since: 5, site: false } };
  assert.deepEqual(toDevice({ id: 'pc9', user_id: ME, name: 'Den', last_seen: '2026-11-12T13:00:00Z', version: '7.18.0', scan }).scan, scan);
  assert.deepEqual(toDevice({ id: 'pc9', user_id: ME, last_seen: '2026-11-12T13:00:00Z' }).scan, {});
});

test('the event\'s scan PC (P3, P22): the one picked, who scans now, and the PCs that can be picked with what they can do (P5, P6)', () => {
  const L = evOf(demoMirror(NOW)).listScan;
  assert.equal(L.device, 'pc1');
  assert.deepEqual([L.pc.mode, L.pc.name, L.pc.text], ['picked', 'Office PC', 'on Office PC']);
  assert.deepEqual(L.pcs.map(p => p.id), ['pc2', 'pc1'], 'by name');
  assert.match(L.pcs.find(p => p.id === 'pc1').label, /^Office PC · .+ · online$/);
  assert.match(L.pcs.find(p => p.id === 'pc2').label, /^Alex's laptop · .+ · offline/);
  assert.deepEqual(L.pcs.map(p => p.can), [false, true], 'Alex\'s laptop is offline');
});

test('the picked PC offline over 15 minutes: the team\'s PCs scan it, and the page says so (P2)', () => {
  const m = demoMirror(NOW);
  m.events[KEY].extra.device = { listScan: 'pc2' };
  const L = evOf(m).listScan;
  assert.equal(L.pc.mode, 'takeover');
  assert.equal(L.pc.why, 'offline');
  assert.match(L.pc.text, /^Alex's laptop offline since .*\d\d:\d\d · team PCs scanning$/);
  delete m.events[KEY].extra.device;
  const none = evOf(m).listScan;
  assert.equal(none.device, '');
  assert.equal(none.pc, null, 'none picked: the team\'s PCs, no line');
});

test('online but switched off, or before 7.18.0: taken over at once (P6, P10)', () => {
  const m = demoMirror(NOW);
  m.devices[0].scan = { viagogo: { on: false, pausedUntil: 0, since: NOW - 60000 }, stubhub: { on: false, pausedUntil: 0, since: NOW - 60000, site: true } };
  assert.match(evOf(m).listScan.pc.text, /^Office PC has listing scans switched off since .* · team PCs scanning$/);
  m.devices[0].scan = {};
  assert.equal(evOf(m).listScan.pc.why, 'old');
});

test('Settings → PCs: each PC\'s picked events and whether it can run listing scans now', () => {
  const v = viewOf(demoMirror(NOW));
  const pc = id => v.devices.find(d => d.id === id);
  assert.deepEqual([pc('pc1').assigned, pc('pc1').scanWhy], [1, '']);
  assert.deepEqual([pc('pc2').assigned, pc('pc2').scanWhy], [0, 'offline']);
});
