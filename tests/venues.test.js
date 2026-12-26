/* The venue drawings, from the database (docs/plans/venue-maps.md in the
 * extension, 2026-12-23): the mirror's maps as the map draws them, a broken
 * one never drawn, and an event matched to its drawing by its sector codes
 * (Air Albania: the real list eBileta gave on 2026-10-09). The checks of the
 * other venues' drawings live with them, in the extension's
 * tests/maps.test.js: this repo is public and holds only Air Albania's. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SK } from '../src/lib/sk.js';
import { mapsOf, venueFor } from '../src/lib/venues.js';
import { SPECS, emptyMirror } from '../src/lib/shapes.js';
import AIR_ALBANIA from '../src/shared/maps/air-albania.json' with { type: 'json' };

const MAPS = mapsOf({ maps: { 'air-albania': AIR_ALBANIA } });
const AIR = MAPS[0];
/* the 60 sector codes of ebileta:2174 (EGNATIA - MIDTJYLLAND), as stored */
const REAL = ['E101', 'E102', 'E103', 'E104', 'E105', 'E106', 'E107', 'E108', 'E109', 'E201', 'E202', 'E203', 'E204', 'E205',
  'E206', 'E207', 'E208', 'E209', 'E210', 'E211', 'MEDIA', 'N101', 'N102', 'N103', 'N104', 'N105', 'N106', 'N201', 'N202',
  'N203', 'N204', 'N205', 'N206', 'N207', 'S101', 'S102', 'S103', 'S104', 'S201', 'S202', 'S203', 'S204', 'S205', 'SKYBOX',
  'TETRAPLEGJIK N', 'TETRAPLEGJIK S', 'TETRAPLEGJIK V', 'V VIP', 'V101', 'V102', 'V103', 'V201', 'V202', 'W101', 'W102',
  'W103', 'W104', 'W105', 'W106', 'W107'];
const event = codes => ({ sectors: codes.map((code, i) => ({ id: String(i), code })) });
const find = e => venueFor(e, MAPS);

test('the mirror keeps the drawings as the database sends them, and only ones the app can draw', () => {
  const spec = SPECS.find(s => s.name === 'maps');
  assert.equal(spec.table, 'venue_maps');
  assert.ok(spec.optional, 'a database without venue_maps syncs the rest');
  const m = emptyMirror();
  assert.deepEqual(m.maps, {});
  spec.put(m, { id: 'air-albania', drawing: AIR_ALBANIA });
  spec.put(m, { id: 'bad', drawing: { id: 'bad', viewBox: [0, 0, 1], sections: [] } });
  assert.deepEqual(Object.keys(m.maps), ['air-albania'], 'a drawing that fails the check is never kept');
  assert.doesNotThrow(() => structuredClone(m), 'the mirror stays plain data: it is saved in IndexedDB');
  spec.put(m, { id: 'air-albania', drawing: { id: 'air-albania' } });
  assert.deepEqual(m.maps, {}, 'one that turns bad is dropped');
});

test('mapsOf: the drawings revived for the map, by name, a broken one left out', () => {
  const maps = mapsOf({ maps: { 'air-albania': AIR_ALBANIA, zz: { id: 'zz', viewBox: [0, 0, 1, 1], sections: [{ code: 'A', shape: 'poly', points: [[0, 0]] }] } } });
  assert.deepEqual(maps.map(v => v.id), ['air-albania']);
  assert.deepEqual(mapsOf(null), []);
  assert.deepEqual(mapsOf({}), [], 'a mirror from before the maps');
});

test('every section of the stadium drawn exactly once', () => {
  const codes = AIR.sections.map(s => s.code);
  assert.equal(codes.length, 54);
  assert.equal(new Set(codes).size, 54);
});

test('every real sector is either drawn or listed under the map', () => {
  const placed = new Set([...AIR.sections.map(s => s.code), ...AIR.offMap]);
  assert.deepEqual(REAL.filter(c => !placed.has(c)), []);
});

test('an event is at Air Albania when its sectors say so, whatever its title', () => {
  assert.equal(find(event(REAL)), AIR);
  assert.equal(find(event(['A', 'B', 'C'])), null);                         // Posttick blocks
  assert.equal(find(event(['E101', 'E102', 'W105'])), null);                // a few look-alikes are not a stadium
  assert.equal(find({ sectors: [] }), null);
  assert.equal(venueFor(event(REAL), []), null, 'no drawings synced yet: no map');
});

test('a stadium eBileta has taken sold-out sectors off is still that stadium', () => {
  const left = REAL.filter(c => /^[NS]\d/.test(c) || AIR.offMap.includes(c));
  assert.ok(left.filter(c => !AIR.offMap.includes(c)).length < 54 * 0.6);
  assert.equal(find(Object.assign(event(left), { site: 'ebileta' })), AIR);
  const few = ['N101', 'N102', 'V VIP'];
  assert.equal(find(Object.assign(event(few), { site: 'ebileta' })), null);
  assert.equal(find(Object.assign(event(few), { site: 'ebileta', info: { venue: 'AIR ALBANIA STADIUM' } })), AIR);
  assert.equal(find(Object.assign(event(few), { site: 'ebileta', title: 'EGNATIA - MIDTJYLLAND - Air Albania' })), AIR);
  assert.equal(find(Object.assign(event([...left.slice(0, 6), 'A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1']), { site: 'ebileta' })), null);
});

test('once known on this device, an event keeps its stadium', () => {
  const store = new Map();
  globalThis.localStorage = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
  try {
    assert.equal(find(Object.assign(event(REAL), { site: 'ebileta', key: 'ebileta:2174' })), AIR);
    assert.equal(find(Object.assign(event(['N101', 'MEDIA']), { site: 'ebileta', key: 'ebileta:2174' })), AIR);
    assert.equal(find(Object.assign(event(['N101', 'MEDIA']), { site: 'ebileta', key: 'ebileta:9999' })), null);
    assert.equal(find(Object.assign(event(['N101']), { site: 'posttick', key: 'ebileta:2174' })), null, 'never on another site');
  } finally { delete globalThis.localStorage; }
});

test('a venue only matches its own ticket site', () => {
  assert.equal(find(Object.assign(event(REAL), { site: 'ebileta-ks' })), null);       // Kosovo plays at Fadil Vokrri
  assert.equal(find(Object.assign(event(REAL), { site: 'ebileta' })), AIR);
});

test('the team\'s venue naming the drawing decides', () => {
  assert.equal(find({ venue: { mapId: 'air-albania' }, sectors: [] }), AIR);
  assert.equal(find({ venue: { map_id: 'air-albania' }, sectors: [] }), AIR);
});

test('mirrored corners sit on the other side of the halfway line', () => {
  const at = code => AIR.sections.find(s => s.code === code);
  const cx = s => (s.shape === 'rect' ? s.x + s.w / 2 : s.label.x);
  for (const [west, east] of [['E203', 'E209'], ['E102', 'E108'], ['W102', 'W106'], ['E202', 'E210'], ['N206', 'S202']]) {
    assert.ok(Math.abs(cx(at(west)) + cx(at(east)) - 1352) < 1, `${west} / ${east}`);
  }
});

test('the copy of Air Albania\'s drawing checks as the database will', () => {
  assert.deepEqual(SK.maps.check(AIR_ALBANIA), []);
});
