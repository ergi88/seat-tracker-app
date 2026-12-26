/* The team's section names in the app (core/names.js; the extension's
 * docs/plans/stubhub.md phase 1): the mirror spec, ev.names and the warning
 * on the event view, the Sections check from a stored scan's summary, and
 * the tribunes drawn on their group of sections (listings and sales). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SK } from '../src/lib/sk.js';
import { buildView } from '../src/lib/model.js';
import { specOf, emptyMirror, prune, placeVenues } from '../src/lib/shapes.js';
import { summaryFor, checkFor, tribuneOf, tribunesOf, onTribune, groupSections } from '../src/lib/names.js';
import { offMap } from '../src/lib/sold.js';
import AIR_ALBANIA from '../src/shared/maps/air-albania.json' with { type: 'json' };
import { demoMirror, ME } from '../src/lib/demo.js';

const NOW = Date.parse('2026-10-09T12:00:00Z');
const KEY = 'ebileta:2160';
const row = (id, label, codes, how, extra) => Object.assign({ id, event_key: KEY, market: 'viagogo', label, codes, how }, extra || {});

/* the demo team, with names on Albania – Serbia (an event with no venue: its own list) */
function withNames(rows) {
  const m = demoMirror(NOW);
  const spec = specOf('sectionNames');
  spec.clear(m);
  for (const r of rows) spec.put(m, r);
  placeVenues(m);
  return m;
}
const codesOf = m => m.events[KEY].sectors.map(s => s.code);

test('the mirror: section_names synced as sectionNames, optional, a deleted one goes; it goes with its event', () => {
  const spec = specOf('sectionNames');
  assert.equal(spec.table, 'section_names');
  assert.equal(spec.optional, true);
  assert.equal(spec.idCol, 'id');
  assert.equal(spec.field, 'sectionNames');
  assert.deepEqual(emptyMirror().sectionNames, {});
  const m = withNames([row(1, 'East Stand', ['E101'], 'picked'), row(2, 'Gone', [], 'auto', { event_key: 'ebileta:9999' })]);
  assert.deepEqual(Object.keys(m.sectionNames), ['1', '2']);
  prune(m);
  assert.deepEqual(Object.keys(m.sectionNames), ['1'], 'a name whose event is gone goes too');
  assert.equal(m.sectionNames['1'].key, 'EASTSTAND');
});

test('the event view: its names, and "1 viagogo name not mapped" until it is', () => {
  const base = demoMirror(NOW);
  const [a, b] = base.events[KEY].sectors.map(s => s.code);
  const m = withNames([row(1, 'Lower Tier Somewhere', [], 'auto'), row(2, 'East Stand', [a, b], 'picked'), row(3, 'Parking', [], 'off')]);
  const ev = buildView(m, ME, { now: NOW }).events.find(e => e.key === KEY);
  assert.equal(ev.names.length, 3);
  assert.deepEqual(ev.namesToMap, { viagogo: 1, stubhub: 0 });
  assert.equal(ev.namesWarning, '1 viagogo name not mapped');
  const other = buildView(m, ME, { now: NOW }).events.find(e => e.key !== KEY);
  assert.equal(other.namesWarning, '', 'another event has none');
  const m2 = withNames([row(1, 'Lower Tier Somewhere', [a], 'picked')]);
  assert.equal(buildView(m2, ME, { now: NOW }).events.find(e => e.key === KEY).namesWarning, '', 'mapped: no warning');
});

test('the Sections check: listings per name from the newest stored scan, else the newest daily record', () => {
  const m = withNames([row(1, 'East Stand', codesOf(demoMirror(NOW)).slice(0, 2), 'picked')]);
  const ev = buildView(m, ME, { now: NOW }).events.find(e => e.key === KEY);
  const g = { vgEventId: '161', latest: { dbId: 7, at: NOW - 3600e3 }, days: [{ day: '2026-10-01', summary: { sections: { 'name:East Stand': { label: 'East Stand', listings: 2 } } } }] };
  const evs = Object.assign({}, ev, { vgScans: g });
  assert.equal(summaryFor(evs, {}).from, 'day', 'the scan is not fetched yet: the daily record');
  const full = { 161: { 7: { summary: { sections: { 9001: { label: 'East Stand', listings: 5 }, 9002: { label: 'Mystery Box', listings: 3 } } } } } };
  const src = summaryFor(evs, full);
  assert.equal(src.from, 'scan');
  const c = checkFor(evs, src.summary);
  assert.deepEqual(c.zones.map(z => [z.label, z.listings]), [['East Stand', 5]]);
  assert.deepEqual(c.unmapped.map(x => [x.label, x.listings]), [['Mystery Box', 3]]);
  assert.equal(c.counts.viagogo, 1);
  assert.equal(summaryFor(Object.assign({}, ev, { vgScans: null }), full), null);
});

test('tribunes on the map: listings and sales on a tribune name grouped on its sections; a sector of its own wins', () => {
  const venue = AIR_ALBANIA;
  const drawn = venue.sections.map(s => s.code);
  const m = withNames([row(1, 'East Stand', drawn.slice(0, 3), 'picked'), row(2, drawn[5], [drawn[5]], 'picked')]);
  const ev = buildView(m, ME, { now: NOW }).events.find(e => e.key === KEY);
  assert.deepEqual(tribuneOf(ev, 'east-stand').codes, drawn.slice(0, 3));
  assert.equal(tribuneOf(ev, drawn[5]), null, 'a name over one sector is no tribune');
  const listings = [{ section: 'East Stand', tickets: 2, sectorId: null }, { section: 'EAST STAND', tickets: 4 }, { section: 'East Stand', tickets: 9, sectorId: 'x' }, { section: 'Nope', tickets: 1 }];
  const groups = tribunesOf(ev, listings);
  assert.deepEqual(groups.map(g => [g.label, g.codes, g.tickets, g.count]), [['East Stand', drawn.slice(0, 3), 6, 2]]);
  assert.deepEqual(groupSections(venue, groups[0].codes).map(s => s.code), drawn.slice(0, 3), 'drawn on the drawing\'s own sections');
  /* Sales mode: a sale on the tribune name is no "not on the map" chip once it is mapped */
  const sales = [{ section: 'East Stand', code: '', tickets: 3, firstSeen: NOW }, { section: 'Tribuna VIP 9', code: '', tickets: 1, firstSeen: NOW }];
  assert.equal(offMap(sales, venue).length, 2, 'neither is a drawn section');
  assert.deepEqual(offMap(sales, venue).filter(s => !onTribune(ev, s)).map(s => s.section), ['Tribuna VIP 9']);
  assert.deepEqual(tribunesOf(ev, sales).map(g => [g.label, g.tickets]), [['East Stand', 3]]);
});

test('names and the venue: an event at a venue reads the venue\'s list, its own name over it', () => {
  const m = demoMirror(NOW);
  m.venues = { v1: { id: 'v1', name: 'Arena', sections: [{ code: 'A1', name: '' }, { code: 'A2', name: '' }] } };
  m.events.hand = { key: 'hand', num: 9, site: null, title: 'Hand-made', venueId: 'v1', kind: 'concert', startsOn: '2026-12-01', extra: {}, cats: {} };
  const spec = specOf('sectionNames');
  spec.clear(m);
  spec.put(m, { id: 1, venue_id: 'v1', label: 'Floor', codes: ['A1', 'A2'], how: 'picked' });
  spec.put(m, { id: 2, event_key: 'hand', label: 'Floor', codes: ['A1'], how: 'picked' });
  placeVenues(m);
  assert.deepEqual(m.events.hand.sectors.map(s => s.code), ['A1', 'A2'], 'its sectors are the venue\'s sections');
  assert.deepEqual(SK.names.resolve(m.events.hand, 'floor', 'viagogo').codes, ['A1'], 'its own name wins');
});
