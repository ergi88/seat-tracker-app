/* Events and venues (2026-12-04): an event made with New event has no ticket
 * site; it gets its venue, the venue's sections as its sectors and its time
 * from the venue's time zone, exactly as the extension's model() does
 * (core/events.js withVenues, startsAt). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toEvent, toVenue, toPurchase, toTeamPrice, placeVenues } from '../src/lib/shapes.js';
import { buildView, eventCurrencyOf, spentBySeller } from '../src/lib/model.js';
import { groupKeyer } from '../src/lib/lots.js';
import { startText } from '../src/lib/fmt.js';
import { SK } from '../src/lib/sk.js';
import { pull } from '../src/lib/sync.js';
import { venueFor, mapsOf } from '../src/lib/venues.js';
import AIR_ALBANIA from '../src/shared/maps/air-albania.json' with { type: 'json' };
import { demoMirror, ME } from '../src/lib/demo.js';

const NOW = Date.parse('2026-10-09T12:00:00Z');
const venueRow = {
  id: 'v1', name: 'Mitsubishi Electric Halle', city: 'Düsseldorf', country: 'DE', tz: 'Europe/Berlin', kind: 'arena', capacity: 7500,
  aliases: ['MITSUBISHI ELECTRIC HALLE'], map_id: 'mitsubishi-electric-halle', sections: [{ code: 'A', name: '' }, { code: 'B', name: 'Block B' }],
  notes: '', updated_at: '2026-10-01T00:00:00Z'
};
const handRow = {
  key: 'ev:e1', num: 9, site: null, site_id: null, title: 'Max Amini · Live', date: '05.12.2026 20:00', sectors: [], extra: {}, cats: {},
  venue_id: 'v1', kind: 'concert', details: { artist: 'Max Amini', tour: 'Live' }, title_auto: true, starts_on: '2026-12-05', starts_time: '20:00:00',
  status: 'scheduled', links: [], ticket_url: 'https://www.eventim.de/event/1', face_currency: 'EUR', notes: 'gate 3', updated_at: '2026-10-01T00:00:00Z'
};

/* the demo team, with one venue and one event made with New event at it */
function mirror() {
  const m = demoMirror(NOW);
  m.venues = { v1: toVenue(venueRow) };
  m.events['ev:e1'] = toEvent(handRow);
  return placeVenues(m);
}

test('a row with no site maps to an event with its type, venue, local day and time', () => {
  const e = toEvent(handRow);
  assert.equal(e.site, null);
  assert.equal(e.siteId, null);
  assert.equal(e.kind, 'concert');
  assert.equal(e.venueId, 'v1');
  assert.equal(e.startsOn, '2026-12-05');
  assert.equal(e.startsTime, '20:00');
  assert.equal(e.faceCurrency, 'EUR');
  assert.equal(e.titleAuto, true);
  const v = toVenue(venueRow);
  assert.equal(v.mapId, 'mitsubishi-electric-halle');
  assert.equal(v.tz, 'Europe/Berlin');
  assert.equal(toPurchase({ id: 'p1', bought_from: 'ticketmaster' }).boughtFrom, 'ticketmaster');
  assert.equal(toPurchase({ id: 'p2' }).boughtFrom, '');
});

test('placeVenues: a hand-made event takes its venue and the venue\'s sections; a site event keeps its own sectors', () => {
  const m = mirror();
  const e = m.events['ev:e1'];
  assert.equal(e.venue.name, 'Mitsubishi Electric Halle');
  assert.deepEqual(e.sectors, [{ id: 'A', code: 'A', name: 'A' }, { id: 'B', code: 'B', name: 'Block B' }]);
  const site = m.events['ebileta:2160'];
  assert.equal(site.venue, null);
  assert.ok(site.sectors.length > 50, 'eBileta\'s sectors stay');
});

test('the view: a hand-made event is in the list, timed in its venue\'s zone, with no requests and its warnings', () => {
  const v = buildView(mirror(), ME, { now: NOW });
  const e = v.events.find(x => x.key === 'ev:e1');
  assert.ok(e);
  assert.equal(e.hasSite, false);
  assert.equal(e.siteLabel, 'Concert');
  assert.equal(e.kindLabel, 'Concert');
  assert.equal(e.time, Date.parse('2026-12-05T19:00:00Z'), '20:00 in Düsseldorf (UTC+1 in December)');
  assert.equal(e.startsAt, e.time);
  assert.equal(e.url, '');
  assert.equal(e.canPrices, false);
  assert.equal(e.over, false);
  assert.ok(e.whenText.includes('20:00'));
  assert.deepEqual(e.sectors.map(s => s.code), ['A', 'B']);
  assert.equal(e.open, 0);
  assert.equal(e.priceCurrency, 'EUR', 'the face-value currency is a new lot\'s');
  assert.ok(e.warnings.some(w => /No viagogo link/.test(w)));
  assert.ok(e.search.includes('Düsseldorf'));
  /* the site events and my requests are as before */
  assert.equal(v.requests.length, buildView(demoMirror(NOW), ME, { now: NOW }).requests.length);
  assert.equal(v.events.find(x => x.key === 'ebileta:2160').hasSite, true);
  assert.deepEqual(v.venues.map(x => [x.id, x.events]), [['v1', 1]]);
});

test('a lot\'s default currency: the event\'s face-value currency, else the site\'s', () => {
  assert.equal(eventCurrencyOf({ site: null, faceCurrency: '' }), 'ALL');
  assert.equal(eventCurrencyOf({ site: null, faceCurrency: 'GBP' }), 'GBP');
  assert.equal(eventCurrencyOf({ site: 'efinity', faceCurrency: '' }), 'RSD');
  assert.equal(eventCurrencyOf({ site: 'efinity', faceCurrency: 'EUR' }), 'EUR');
  assert.equal(eventCurrencyOf({ site: null, faceCurrency: 'CHF' }), 'ALL', 'a currency lots cannot be in');
});

test('a venue edited alone reaches its events at the next pull', async () => {
  const tables = { events: [handRow], venues: [venueRow], devices: [], members: [], alerts: [] };
  const status = { events: '2026-10-01T00:00:00Z|1', venues: '2026-10-01T00:00:00Z|1', alerts: 0 };
  const db = {
    status,
    rpc: async () => Object.assign({ member: true, now: new Date().toISOString() }, status),
    async select(table, cols, filter) {
      let rows = tables[table] || [];
      if (filter && filter.gt) rows = rows.filter(r => r[filter.gt[0]] > filter.gt[1]);
      return rows;
    }
  };
  const a = await pull(db, null, 'me');
  assert.deepEqual(a.mirror.events['ev:e1'].sectors.map(s => s.code), ['A', 'B']);
  tables.venues = [Object.assign({}, venueRow, { sections: venueRow.sections.concat({ code: 'C', name: '' }), updated_at: '2026-10-02T00:00:00Z' })];
  status.venues = '2026-10-02T00:00:00Z|1';
  const b = await pull(db, a.mirror, 'me');
  assert.deepEqual(b.mirror.events['ev:e1'].sectors.map(s => s.code), ['A', 'B', 'C']);
  assert.equal(b.mirror.events['ev:e1'].venue.sections.length, 3);
});

test('a database before venues still syncs (the venues table is optional)', async () => {
  const status = { events: '2026-10-01T00:00:00Z|1', alerts: 0 };
  const db = {
    rpc: async () => Object.assign({ member: true, now: new Date().toISOString() }, status),
    async select(table) {
      if (table === 'venues') throw new Error('relation "public.venues" does not exist');
      return table === 'events' ? [Object.assign({}, handRow, { venue_id: null })] : [];
    }
  };
  const a = await pull(db, null, 'me');
  assert.deepEqual(a.mirror.venues, {});
  assert.equal(a.mirror.events['ev:e1'].venue, null);
  assert.deepEqual(a.mirror.events['ev:e1'].sectors, []);
});

test('the drawn map: the venue\'s map_id decides first, exactly; no venue, the guessing as before', () => {
  /* the drawings as the mirror has them: Air Albania's and a made-up hall's */
  const HALL = { id: 'test-hall', name: 'Test Hall', viewBox: [0, 0, 100, 100], sections: [{ code: 'A', shape: 'rect', x: 0, y: 0, w: 10, h: 10 }] };
  const maps = mapsOf({ maps: { 'air-albania': AIR_ALBANIA, 'test-hall': HALL } });
  const hall = maps.find(v => v.id === 'test-hall');
  const air = maps.find(v => v.id === 'air-albania');
  /* Air Albania's sector codes, but the team said it is the other hall */
  const codes = air.sections.map((s, i) => ({ id: String(i), code: s.code }));
  assert.equal(venueFor({ key: 'x1', sectors: codes, venue: { mapId: 'test-hall' } }, maps), hall);
  /* no sectors at all: the map still shows */
  assert.equal(venueFor({ key: 'x2', sectors: [], venue: { mapId: 'test-hall' } }, maps), hall);
  /* a map the app does not draw: guessed as before */
  assert.equal(venueFor({ key: 'x3', sectors: codes, venue: { mapId: 'nowhere' } }, maps), air);
  assert.equal(venueFor({ key: 'x4', sectors: codes, venue: null }, maps), air);
  /* no drawings synced yet: no map, never an error */
  assert.equal(venueFor({ key: 'x5', sectors: codes, venue: { mapId: 'air-albania' } }, []), null);
});

test('Spent by seller: your lots of the period, in lek, most first; one with no seller is "Not said"', () => {
  const m = demoMirror(NOW);
  const lots = [
    { boughtFrom: 'ticketmaster', spentAll: 1000, qty: 2, boughtOn: '2026-10-05' },
    { boughtFrom: 'ticketmaster', spentAll: 250.5, qty: 1, boughtOn: '2026-10-06' },
    { boughtFrom: '', price: 10, currency: 'ALL', qty: 3, boughtOn: '2026-10-06' },
    { boughtFrom: 'Arena box office', spentAll: 500, qty: 1, boughtOn: '2026-09-01' },
    { boughtFrom: 'official', spentAll: null, price: null, qty: 2, boughtOn: '2026-10-07' }
  ];
  const rows = spentBySeller(m, lots, '2026-10-01');
  assert.deepEqual(rows.map(r => [r.label, r.lek, r.lots, r.tickets, r.noLek]), [
    ['Ticketmaster', 1250.5, 2, 3, 0],
    ['Not said', 30, 1, 3, 0],
    ['Official site', 0, 1, 2, 1]
  ]);
  const all = spentBySeller(m, lots, '');
  assert.ok(all.some(r => r.label === 'Arena box office' && r.lek === 500), 'a typed seller shows by its name');
});

/* ---------------- phase 2: viagogo links pair exactly (plan 2.7) ---------------- */

test('phase 2: an event\'s viagogo links decide its viagogo event; the vote is only for events with none', () => {
  const m = mirror();
  m.events['ebileta:2160'].links = [];   // the demo links its viagogo page (listing scans): here it has none
  m.events['ev:e1'].links = [{ market: 'viagogo', id: '161600001', url: '' }, { market: 'viagogo', id: '161600002', url: 'https://www.viagogo.com/E-161600002' }];
  /* the team's listings point the hand-made event at another viagogo event: the link wins */
  for (const [id, vg] of [['l1', '161699999'], ['l2', '161699999']]) m.listings[id] = { id, userId: 'u9', eventKey: 'ev:e1', vgEventId: vg, title: 'x', when: '' };
  const v = buildView(m, ME, { now: NOW });
  const e = v.events.find(x => x.key === 'ev:e1');
  assert.deepEqual(e.vgEventIds, ['161600001', '161600002']);
  assert.equal(e.vgEventId, '161600001', 'the first link, not the vote');
  assert.ok(e.sellUrl.includes('161600001'));
  /* a ticket-site event with no link: as before, the team's vote */
  const site = v.events.find(x => x.key === 'ebileta:2160');
  assert.deepEqual(site.vgEventIds, []);
});

test('phase 2: Inventory groups a viagogo event under the event that links it, every link of it', () => {
  const events = [
    { key: 'ev:e1', vgEventId: '161600001', vgEventIds: ['161600001', '161600002'] },
    /* no link: its vote groups as before, but never over a link */
    { key: 'ebileta:2160', vgEventId: '161600002', vgEventIds: [] },
    { key: 'ebileta:2161', vgEventId: '161600003', vgEventIds: [] }
  ];
  const keyOf = groupKeyer(events);
  assert.equal(keyOf({ vgEventId: '161600002' }), 'ev:e1', 'the second link too, though another event voted for it');
  assert.equal(keyOf({ vgEventId: '161600001' }), 'ev:e1');
  assert.equal(keyOf({ vgEventId: '161600003' }), 'ebileta:2161');
  assert.equal(keyOf({ vgEventId: '161600004' }), 'vg:161600004', 'no event: a group of its own, to make an event of');
  assert.equal(keyOf({ eventKey: 'ebileta:2160', vgEventId: '161600002' }), 'ebileta:2160', 'what is on an event stays there');
});

test('phase 2: Make this an event fills New event from a group: its name, day and time, its viagogo event', () => {
  assert.equal(startText(null), '');
  assert.equal(startText(new Date(2026, 10, 12).getTime()), '2026-11-12', 'a day with no time of day');
  assert.equal(startText(new Date(2026, 10, 12, 20, 45).getTime()), '2026-11-12T20:45');
  const venues = [toVenue(venueRow)];
  const d = SK.events.draftFromViagogo({ name: 'Albania vs Serbia', start: startText(new Date(2027, 2, 25, 20, 45).getTime()), venue: 'Mitsubishi Electric Halle, Düsseldorf', vgEventId: '161600009' }, venues, NOW);
  assert.equal(d.title, 'Albania vs Serbia');
  assert.deepEqual([d.startsOn, d.startsTime, d.venueId], ['2027-03-25', '20:45', 'v1']);
  assert.deepEqual(SK.events.formFields(d).viagogo, ['161600009']);
});

/* ---------------- phase 3: a ticket site on a hand-made event (plan 2.8) ---------------- */

test('phase 3: a ticket-site event at the same venue on the same day looks like the hand-made one; Keep apart is kept', () => {
  const m = mirror();
  /* the eBileta event a PC added: its slot was taken, so its day is only in its title (Nov 14); the hand-made one is that day, at that venue */
  Object.assign(m.events['ebileta:2160'], { venueId: 'v1', startsOn: '' });
  m.events['ev:e1'].startsOn = '2026-11-14';
  const v = buildView(m, ME, { now: NOW });
  const site = v.events.find(e => e.key === 'ebileta:2160');
  const hand = v.events.find(e => e.key === 'ev:e1');
  assert.deepEqual(SK.events.lookAlikes(site, [hand]).map(x => [x.event.key, x.why]), [['ev:e1', 'day']], 'as Same as a tracked event… lists it first');
  assert.match(SK.events.lookAlikeText(site, hand, 'day'), /the same event as #9 Max Amini · Live\? Same venue and day\.$/);
  assert.deepEqual(site.apart, []);
  /* Keep apart, on the site event (from a PC's popup) */
  m.events['ebileta:2160'].extra = Object.assign({}, m.events['ebileta:2160'].extra, { apart: ['ev:e1'] });
  const v2 = buildView(m, ME, { now: NOW });
  const site2 = v2.events.find(e => e.key === 'ebileta:2160');
  assert.deepEqual(site2.apart, ['ev:e1']);
  assert.deepEqual(SK.events.lookAlikes(site2, v2.events), [], 'kept apart: not asked again');
});

test('phase 3: the question before Merge, in words, from the database\'s dry run', () => {
  const m = mirror();
  const from = m.events['ev:e1'], into = m.events['ebileta:2160'];
  const text = SK.events.mergeText({ dry: true, num: 9, own: false, counts: { lots: 2, listings: 0, sales: 1 } }, from, into);
  assert.equal(text, `Make #9 Max Amini · Live the eBileta event ${into.title}? Everything on it stays with it: 2 lots and 1 sale (the whole team's). It keeps #9. Then it can have requests and seat scans.`);
  assert.match(SK.events.mergeText({ num: into.num, own: true, counts: {} }, from, into), new RegExp(`It becomes #${into.num}, the eBileta event's number`));
});

/* Passed / Undo passed (listing-score.md 7): what actions.setStagePin writes,
 * from the app's own shapes — the team's listings on the event's viagogo event */
test('Passed: the pin over Listed or Under review, from the app\'s rows', () => {
  const ev = toEvent(Object.assign({}, handRow, { links: [{ market: 'viagogo', id: '161613999', url: '' }] }));
  const listing = toTeamPrice({ listing_id: 'l9', user_id: 'u2', event_key: null, vg_event_id: '161613999', status: 'active', price: 90, currency: 'USD', tickets: 2 });
  const E = SK.events;
  assert.deepEqual(E.pinRow(ev, { listed: E.listedOf(ev, []) }, true), { stage_pin: 'passed', pinned_over: 'review' });
  assert.deepEqual(E.pinRow(ev, { listed: E.listedOf(ev, [listing]) }, true), { stage_pin: 'passed', pinned_over: 'listed' });
  assert.deepEqual(E.pinRow(ev, {}, false), { stage_pin: null, pinned_over: null });
  assert.throws(() => E.pinRow(toEvent(Object.assign({}, handRow, { key: 'ebileta:1', site: 'ebileta', site_id: '1' })), {}, true), /can't be passed/);
  /* and the pin comes back on the event as the mirror reads it */
  const pinned = toEvent(Object.assign({}, handRow, { stage_pin: 'passed', pinned_over: 'review' }));
  assert.equal(pinned.stagePin, 'passed');
  assert.equal(pinned.pinnedOver, 'review');
});
