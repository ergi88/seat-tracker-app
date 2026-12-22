/* Sync listings (the extension's core/listingsync.js, 2026-12-22), as the
 * app gets it: the sync keeps your own newest jobs (lib/shapes.js), and
 * buildView (lib/model.js) gives the Inventory tab's button and Settings
 * their state: which PC it goes to (your Listings sync PC, else your Price
 * watch PC), whether a press can go, and the last run. The rules themselves
 * are tested in the extension's tests/listingsync.test.js, the database's
 * refusals in its tests/db/schema.test.mjs. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildView } from '../src/lib/model.js';
import { demoMirror, ME } from '../src/lib/demo.js';
import { specOf, emptyMirror } from '../src/lib/shapes.js';

const NOW = Date.parse('2026-10-09T12:00:00Z');
const iso = ms => new Date(ms).toISOString();
const view = m => buildView(m, ME, { now: NOW });
const withSync = (m, device) => {
  m.profiles[ME] = Object.assign({}, m.profiles[ME], { settings: Object.assign({}, m.profiles[ME].settings, { listingSync: { device } }) });
  return m;
};
const job = o => Object.assign({ id: 1, user_id: ME, device_id: 'pc1', status: 'queued', created_at: iso(NOW - 10e3) }, o);

test('the sync: your own newest 20 jobs, as the database has them', () => {
  const s = specOf('listingSyncs');
  assert.ok(s && s.table === 'listing_syncs' && s.optional && typeof s.replace === 'function', 'named as sync_status() names it, optional, fetched whole');
  assert.deepEqual(s.extra, { order: ['id', false], limit: 20 });
  const m = emptyMirror();
  assert.deepEqual(m.listSyncs, {});
  s.replace(m, [job({ id: 4, status: 'done' })]);
  assert.equal(m.listSyncs['4'].status, 'done', 'snake_case, as SK.listingSync reads it');
});

test('with no Listings sync PC, the button goes to your Price watch PC; Settings lists your own PCs', () => {
  const v = view(demoMirror(NOW));
  const ls = v.listingSync;
  assert.deepEqual([ls.pc.id, ls.pc.name, ls.pc.from, ls.pc.online], ['pc1', 'Office PC', 'priceWatch', true]);
  assert.equal(ls.can, true);
  assert.equal(ls.button, 'Sync listings');
  assert.deepEqual(ls.settings, { device: '' });
  assert.deepEqual(ls.pcs.map(p => p.name), ['Office PC'], "a teammate's PC is not offered");
});

test('your own Listings sync PC; a teammate\'s is never used', () => {
  assert.equal(view(withSync(demoMirror(NOW), 'pc1')).listingSync.pc.from, 'own');
  const mate = view(withSync(demoMirror(NOW), 'pc2')).listingSync;
  assert.equal(mate.pc.id, 'pc1', "Alex's laptop is skipped: on to your Price watch PC");
});

test('no PC at all, or one offline: the button says why', () => {
  const m = demoMirror(NOW);
  m.profiles[ME].settings = Object.assign({}, m.profiles[ME].settings, { priceWatch: { device: '' } });
  assert.equal(view(m).listingSync.why, 'no_pc');
  const off = demoMirror(NOW);
  off.devices = off.devices.map(d => (d.id === 'pc1' ? Object.assign({}, d, { lastSeen: NOW - 5 * 60000 }) : d));
  const ls = view(off).listingSync;
  assert.equal(ls.why, 'pc_offline', 'a press would fail at once (and the app tells you)');
  assert.equal(ls.pc.online, false);
});

test('while it runs, and the 2 minutes after: the button says so, and the last run is told', () => {
  const m = demoMirror(NOW);
  m.listSyncs = { 1: job({ status: 'running', started_at: iso(NOW - 20e3) }) };
  const run = view(m).listingSync;
  assert.equal(run.why, 'busy');
  assert.equal(run.button, 'Reading on Office PC…');
  m.listSyncs = { 1: job({ status: 'done', started_at: iso(NOW - 80e3), finished_at: iso(NOW - 60e3), result: { read: 24, added: 2, changed: 1, unseen: 0, complete: true } }) };
  const done = view(m).listingSync;
  assert.equal(done.why, 'cooldown');
  assert.equal(done.button, 'Wait 1:00');
  assert.match(done.lastLine, /^Done \d\d:\d\d · 24 listings read: 2 new, 1 changed$/);
  m.listSyncs = { 1: job({ user_id: 'someone-else' }) };
  assert.equal(view(m).listingSync.can, true, "a teammate's job is not yours");
});

test('its notices are in the notifications list, through mute and quiet hours, Inbox only on PCs', () => {
  const v = view(demoMirror(NOW));
  for (const k of ['listSyncStarted', 'listSyncDone', 'listSyncFailed']) {
    assert.ok(v.settings.notify[k], `${k} has its switches`);
  }
  assert.equal(v.settings.notify.listSyncStarted.desktop, false, 'started: a push only');
  assert.equal(v.settings.notify.listSyncDone.desktop, true, 'done: in Inbox too');
});
