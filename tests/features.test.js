/* Features per event (the extension's docs/plans/event-features.md, section
 * 8): each person's checklist per event, as the screens get it from the
 * mirror (lib/model.js buildView), and as the sync stores it (lib/shapes.js).
 * The rules themselves are the extension's core/features.js, tested there. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildView } from '../src/lib/model.js';
import { demoMirror, ME, MATE } from '../src/lib/demo.js';
import { SPECS, specOf, emptyMirror, prune, toEvent, toFeatureRow } from '../src/lib/shapes.js';
import { SK } from '../src/lib/sk.js';

const NOW = Date.parse('2026-10-09T12:00:00Z');
const F = SK.features;
const HAND = 'ev:e1';

/* the demo team, plus a hand-made event on the viagogo event the demo
 * stored a scan of 26 hours ago, and the boxes each person ticked */
function mirror(ticks) {
  const m = demoMirror(NOW);
  m.events[HAND] = toEvent({
    key: HAND, num: 4, site: null, title: 'Kosovo vs Sweden', kind: 'football', starts_on: '2026-11-17', starts_time: '20:45',
    links: [{ market: 'viagogo', id: '161600003', url: '' }], extra: {}, sectors: [], cats: {}
  });
  /* the demo's Albania – Serbia, linked to the viagogo event scanned 40 minutes ago */
  m.events['ebileta:2160'] = Object.assign({}, m.events['ebileta:2160'], { links: [{ market: 'viagogo', id: '161613530', url: '' }] });
  m.eventFeatures = {};
  for (const [user, key, features, numbers] of ticks || []) {
    const row = toFeatureRow({ user_id: user, event_key: key, features, numbers: numbers || {} });
    m.eventFeatures[F.rowKey(user, key)] = row;
  }
  return m;
}
const view = m => buildView(m, ME, { now: NOW });
const eventOf = (v, key) => v.events.find(e => e.key === key);
/* Now's "Your events" (routes/Now.svelte) */
const yourEvents = v => v.events.filter(e => (e.open > 0 || e.yours) && !e.archived).map(e => e.key);

test('every event carries your boxes, who else has each, and its Features line', () => {
  const v = view(mirror([
    [ME, HAND, { vgStale: true, lastSale: true }],
    [MATE, HAND, { lastSale: true }]
  ]));
  const e = eventOf(v, HAND);
  assert.equal(e.features.mine.vgStale.ticked, true);
  assert.equal(e.features.mine.vgStale.state, 'running');
  assert.deepEqual(e.features.others.lastSale, ['Alex']);
  assert.equal(e.features.who, 'Features: Scan reminder — you · Last sale — you, Alex');
  /* no ticket site: the seats boxes can't run, and say what fixes it */
  assert.equal(e.features.mine.seats.state, 'cannot');
  assert.equal(e.features.mine.seats.text, 'needs a ticket site');
  assert.equal(e.features.mine.seats.fix, 'addSite');
  assert.deepEqual(e.features.numbers, { vgSalesMin: 4, vgPricePct: 10, priceWatchMin: null });
  assert.equal(e.features.any, true);
});

test('an event with a box of yours ticked is one of your events, with no request on it', () => {
  const before = view(mirror([]));
  assert.ok(!yourEvents(before).includes(HAND), 'nothing of yours on it yet');
  assert.equal(eventOf(before, HAND).yours, false);
  const v = view(mirror([[ME, HAND, { lastSale: true }]]));
  assert.equal(eventOf(v, HAND).open, 0);
  assert.equal(eventOf(v, HAND).yours, true);
  assert.ok(yourEvents(v).includes(HAND), 'Now lists it');
  assert.ok(!yourEvents(view(mirror([[MATE, HAND, { lastSale: true }]]))).includes(HAND), 'a teammate\'s tick does not make it yours');
});

test('Not scanned lately: your running Scan reminders whose viagogo event has no stored scan in 3 hours', () => {
  const v = view(mirror([[ME, HAND, { vgStale: true }], [ME, 'ebileta:2160', { vgStale: true }], [MATE, HAND, { vgStale: true }]]));
  /* Albania – Serbia's was stored 40 minutes ago: not stale */
  assert.deepEqual(v.stale.map(r => [r.eventKey, r.vgEventId]), [[HAND, '161600003']], 'one row, once, though Alex ticked it too');
  const r = v.stale[0];
  assert.match(r.text, /^\[4\] Kosovo vs Sweden · viagogo E-161600003 · last stored \d+ h ago by Ana's PC$/);
  assert.equal(r.url, 'https://www.viagogo.com/E-161600003');
  assert.equal(r.by, 'Ana\'s PC');

  /* never stored at all */
  const m = mirror([[ME, HAND, { vgStale: true }]]);
  m.vgScans = {};
  assert.match(view(m).stale[0].text, /· never stored$/);

  /* archived: your box is paused, so no row */
  const a = mirror([[ME, HAND, { vgStale: true }]]);
  a.profiles[ME] = Object.assign({}, a.profiles[ME], { settings: Object.assign({}, a.profiles[ME].settings, { archivedEvents: [HAND] }) });
  const va = view(a);
  assert.equal(eventOf(va, HAND).features.mine.vgStale.state, 'paused');
  assert.deepEqual(va.stale, []);
  assert.deepEqual(view(mirror([[MATE, HAND, { vgStale: true }]])).stale, [], 'a teammate\'s reminder is theirs');
});

test('Watch seats sweeps an event with no request, and the load line counts it', () => {
  const SEN = 'efinity:senidah';
  const before = view(mirror([]));
  assert.equal(eventOf(before, SEN).watched, false);
  assert.equal(eventOf(before, SEN).sweepEvery, 0, 'eFinity is not swept by default');
  const v = view(mirror([[MATE, SEN, { seats: true }]]));
  assert.equal(eventOf(v, SEN).watched, true, 'a teammate\'s Watch seats sweeps it for the whole team');
  assert.equal(eventOf(v, SEN).sweepEvery, 30, 'at the team default');
  assert.equal(v.sweepLoad.events, before.sweepLoad.events + 1);
  assert.ok(v.sweepLoad.perHour.efinity > 0);
  assert.match(v.sweepLoad.text, /^The team sweeps \d+ events?: about .* requests an hour\.$/);
  /* the event's own sweep Off stops it, and says so with its fix */
  const off = mirror([[ME, SEN, { seats: true }]]);
  off.events[SEN] = Object.assign({}, off.events[SEN], { extra: { sweepMin: 0 } });
  const s = eventOf(view(off), SEN).features.mine.seats;
  assert.equal(s.state, 'teamOff');
  assert.equal(s.fix, 'sweepDefault');
  assert.equal(eventOf(view(off), SEN).watched, false);
});

test('the sync stores the rows whole, keyed by person and event, and drops those of a gone event', () => {
  const spec = specOf('eventFeatures');
  assert.ok(spec && spec.table === 'event_features' && spec.optional === true && typeof spec.replace === 'function',
    'named as sync_status() names it, optional, fetched whole');
  const m = emptyMirror();
  assert.deepEqual(m.eventFeatures, {});
  m.events = { [HAND]: { key: HAND } };
  spec.replace(m, [
    { user_id: ME, event_key: HAND, features: { lastSale: true, bogus: true }, numbers: { vgSalesMin: 6 }, updated_at: '2026-12-05T10:00:00Z' },
    { user_id: MATE, event_key: 'ev:gone', features: { seats: true }, numbers: {} },
    { user_id: null, event_key: HAND, features: {} }
  ]);
  const row = m.eventFeatures[`${ME}|${HAND}`];
  assert.equal(row.features.lastSale, true);
  assert.equal('bogus' in row.features, false, 'unknown boxes are dropped');
  assert.deepEqual(row.numbers, { vgSalesMin: 6, vgPricePct: 10, priceWatchMin: null });
  assert.equal(Object.keys(m.eventFeatures).length, 2, 'a row with no person is not kept');
  prune(m);
  assert.deepEqual(Object.keys(m.eventFeatures), [`${ME}|${HAND}`], 'the gone event\'s row goes');
});

test('stored viagogo scans say who stored them (userId), for the Not scanned lately text', () => {
  const vg = SPECS.find(s => s.name === 'vgScans');
  assert.ok(vg.select.split(',').includes('user_id'));
  const m = emptyMirror();
  vg.put(m, { id: 9, vg_event_id: '161600003', scanned_at: '2026-12-05T10:00:00Z', saved_by: 'Office PC', user_id: ME, created_at: '2026-12-05T10:01:00Z' });
  assert.equal(m.vgScans['9'].userId, ME);
  assert.equal(m.vgScans['9'].by, 'Office PC');
});

/* ---------------- the extension's docs/plans/stubhub.md phase 5 ---------------- */

test('phase 5: Not scanned lately covers the event\'s StubHub link too, apart from a viagogo scan of the same number', () => {
  const m = mirror([[ME, HAND, { vgStale: true }]]);
  m.events[HAND] = Object.assign({}, m.events[HAND], { links: m.events[HAND].links.concat([{ market: 'stubhub', id: '107524102', url: 'https://www.stubhub.ie/x/event/107524102/' }]) });
  const at = NOW - 5 * 3600e3;
  m.vgScans = { s1: { dbId: 's1', market: 'stubhub', eventId: '107524102', at, by: 'PC 2' }, s2: { dbId: 's2', market: 'viagogo', eventId: '161600003', at: NOW - 60000, by: 'PC 1' } };
  const v = view(m);
  assert.deepEqual(v.stale.map(r => [r.market, r.vgEventId]), [['stubhub', '107524102']], 'viagogo\'s was stored a minute ago');
  assert.match(v.stale[0].text, /^\[4\] Kosovo vs Sweden · StubHub 107524102 · last stored 5 h ago by PC 2$/);
  assert.equal(v.stale[0].url, 'https://www.stubhub.ie/x/event/107524102/');
  m.vgScans.s1 = Object.assign({}, m.vgScans.s1, { market: 'viagogo', eventId: '107524102', at: NOW });
  assert.match(view(m).stale[0].text, /StubHub 107524102 · never stored$/, 'a viagogo scan of the same number is not StubHub\'s');
});

test('phase 5: the Marketplace boxes run on a StubHub link alone; Last sale needs viagogo', () => {
  const m = mirror([[ME, HAND, { vgSales: true }]]);
  m.events[HAND] = Object.assign({}, m.events[HAND], { links: [{ market: 'stubhub', id: '107524102', url: '' }] });
  const mine = eventOf(view(m), HAND).features.mine;
  assert.equal(mine.vgSales.state, 'running');
  assert.equal(mine.lastSale.state, 'cannot');
  assert.equal(SK.features.GROUPS.map(g => g.label).join('|'), 'Seats on the ticket site|Marketplace');
});
