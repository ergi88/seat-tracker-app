/* Pulling only what changed, the extension's way. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pull } from '../src/lib/sync.js';
import { SPECS, emptyMirror } from '../src/lib/shapes.js';

function fakeDb(tables, status) {
  const calls = [];
  return {
    calls,
    status,
    rpc: async () => Object.assign({ member: true, now: new Date().toISOString() }, status),
    async select(table, cols, filter, extra) {
      calls.push({ table, filter, extra });
      let rows = tables[table] || [];
      if (filter && filter.gt) rows = rows.filter(r => r[filter.gt[0]] > filter.gt[1]);
      return rows;
    }
  };
}

const ev = (key, num, at) => ({ key, num, site: 'ebileta', site_id: key.split(':')[1], title: 't' + num, sectors: [], extra: {}, cats: {}, updated_at: at });

test('first pull is full; a second with nothing changed fetches only devices', async () => {
  const tables = { events: [ev('ebileta:1', 1, '2026-10-01T00:00:00Z')], requests: [], devices: [], members: [], alerts: [] };
  const status = { events: '2026-10-01T00:00:00Z|1', requests: '|0', alerts: 0 };
  const db = fakeDb(tables, status);
  const a = await pull(db, null, 'me');
  assert.equal(Object.keys(a.mirror.events).length, 1);
  db.calls.length = 0;
  const b = await pull(db, a.mirror, 'me');
  assert.deepEqual(db.calls.map(c => c.table), ['devices']);
  assert.equal(b.changed, false);
});

test('a moved fingerprint fetches only the newer rows', async () => {
  const tables = { events: [ev('ebileta:1', 1, '2026-10-01T00:00:00Z')], devices: [], members: [], alerts: [] };
  const db = fakeDb(tables, { events: '2026-10-01T00:00:00Z|1', alerts: 0 });
  const a = await pull(db, null, 'me');
  tables.events.push(ev('ebileta:2', 2, '2026-10-02T00:00:00Z'));
  db.status.events = '2026-10-02T00:00:00Z|2';
  db.calls.length = 0;
  const b = await pull(db, a.mirror, 'me');
  const call = db.calls.find(c => c.table === 'events');
  assert.deepEqual(call.filter, { gt: ['updated_at', '2026-10-01T00:00:00Z'] });
  assert.deepEqual(Object.keys(b.mirror.events).sort(), ['ebileta:1', 'ebileta:2']);
});

test('fewer rows than before (a delete) reloads the table whole', async () => {
  const tables = { events: [ev('ebileta:1', 1, '2026-10-01T00:00:00Z'), ev('ebileta:2', 2, '2026-10-02T00:00:00Z')], devices: [], members: [], alerts: [] };
  const db = fakeDb(tables, { events: '2026-10-02T00:00:00Z|2', alerts: 0 });
  const a = await pull(db, null, 'me');
  tables.events.shift();
  db.status.events = '2026-10-02T00:00:00Z|1';
  const b = await pull(db, a.mirror, 'me');
  assert.deepEqual(Object.keys(b.mirror.events), ['ebileta:2']);
});

test('a row deleted while another was added (same count) is dropped too', async () => {
  const req = (id, at) => ({ id, user_id: 'me', event_key: 'ebileta:1', sec: '1', qty: 2, updated_at: at });
  const tables = { events: [ev('ebileta:1', 1, '2026-10-01T00:00:00Z')], requests: [req('r1', '2026-10-01T00:00:00Z'), req('r2', '2026-10-01T01:00:00Z')], devices: [], members: [], alerts: [] };
  const db = fakeDb(tables, { events: '2026-10-01T00:00:00Z|1', requests: '2026-10-01T01:00:00Z|2', alerts: 0 });
  const a = await pull(db, null, 'me');
  assert.deepEqual(Object.keys(a.mirror.requests).sort(), ['r1', 'r2']);
  /* r1 deleted on another device, r3 added: still two rows, a newer max */
  tables.requests = [req('r2', '2026-10-01T01:00:00Z'), req('r3', '2026-10-02T00:00:00Z')];
  db.status.requests = '2026-10-02T00:00:00Z|2';
  db.calls.length = 0;
  const b = await pull(db, a.mirror, 'me');
  assert.deepEqual(Object.keys(b.mirror.requests).sort(), ['r2', 'r3']);
  assert.ok(db.calls.some(c => c.table === 'requests' && c.filter && c.filter.gt), 'still only the newer rows, plus the ids');
});

/* an incremental pull of an idCol table drops the ids that are gone from
 * m[spec.field]: without the field it threw "Cannot convert undefined or
 * null to object" and the whole sync failed until a full one */
test('every spec whose deleted rows are dropped (idCol) names a field of the mirror', () => {
  const m = emptyMirror();
  for (const spec of SPECS.filter(s => s.idCol)) {
    assert.ok(spec.field, `${spec.name}: idCol without field`);
    assert.ok(m[spec.field] && typeof m[spec.field] === 'object', `${spec.name}: emptyMirror() has no ${spec.field}`);
  }
});

test('a scan stored by a PC (and one deleted meanwhile) syncs without a full pull', async () => {
  const vg = (id, at) => ({ id, vg_event_id: '123', event_key: null, name: 'x', start_text: '', scanned_at: at, signed_in: true,
    complete: true, shown: 10, total: 10, listings: 5, currency: 'EUR', saved_by: 'u', created_at: at });
  const tables = { vg_scans: [vg(1, '2026-12-01T00:00:00Z'), vg(2, '2026-12-01T01:00:00Z')], devices: [], members: [], alerts: [] };
  const db = fakeDb(tables, { vgScans: '2026-12-01T01:00:00Z|2', alerts: 0 });
  const a = await pull(db, null, 'me');
  assert.deepEqual(Object.keys(a.mirror.vgScans).sort(), ['1', '2']);
  /* a new scan stored: one more row */
  tables.vg_scans.push(vg(3, '2026-12-02T00:00:00Z'));
  db.status.vgScans = '2026-12-02T00:00:00Z|3';
  db.calls.length = 0;
  const b = await pull(db, a.mirror, 'me');
  assert.deepEqual(Object.keys(b.mirror.vgScans).sort(), ['1', '2', '3']);
  assert.ok(db.calls.some(c => c.table === 'vg_scans' && c.filter && c.filter.gt), 'only the newer rows');
  /* scan 1 gone (rolled up) while scan 4 was stored: same count, newer max */
  tables.vg_scans = [vg(2, '2026-12-01T01:00:00Z'), vg(3, '2026-12-02T00:00:00Z'), vg(4, '2026-12-03T00:00:00Z')];
  db.status.vgScans = '2026-12-03T00:00:00Z|3';
  const c = await pull(db, b.mirror, 'me');
  assert.deepEqual(Object.keys(c.mirror.vgScans).sort(), ['2', '3', '4']);
});

test('new alerts are reported once, and only after the first pull', async () => {
  const tables = { devices: [], members: [], alerts: [{ id: 5, user_id: 'me', type: 'low', title: 'Running low', message: 'x', created_at: '2026-10-01T00:00:00Z' }] };
  const db = fakeDb(tables, { alerts: 5 });
  const a = await pull(db, null, 'me');
  assert.equal(a.newAlerts.length, 0);
  tables.alerts.unshift({ id: 6, user_id: 'me', type: 'gone', title: 'No longer fillable', message: 'y', created_at: '2026-10-01T01:00:00Z' });
  db.status.alerts = 6;
  const b = await pull(db, a.mirror, 'me');
  assert.deepEqual(b.newAlerts.map(x => x.id), [6]);
  const c = await pull(db, b.mirror, 'me');
  assert.equal(c.newAlerts.length, 0);
});

test('an account that is not on the team is told so', async () => {
  const db = fakeDb({}, {});
  db.rpc = async () => ({ member: false });
  await assert.rejects(pull(db, null, 'me'), e => e.notMember === true);
});

test('selling for someone: marks come with the rows, handovers and the held_* views in maps of their own; a database without them syncs the rest', async () => {
  const lot = { id: 'p1', user_id: 'u-a', account_id: 'a1', qty: 2, bought_on: '2026-11-01', for_user: 'u-b', for_name: '', updated_at: '2026-11-02T00:00:00Z' };
  const tables = {
    devices: [], members: [], alerts: [],
    sales: [{ sale_id: 'S1', user_id: 'me', tickets: 2, for_user: null, for_name: 'Uncle Tom', updated_at: '2026-11-03T00:00:00Z' }],
    handovers: [{ id: 'h1', user_id: 'me', to_user: null, to_name: 'Uncle Tom', given_on: '2026-11-20', amount_all: '14800', fee_all: '200', notes: '', created_by: 'me', created_at: '2026-11-20T10:00:00Z' }],
    handover_items: [{ handover_id: 'h1', user_id: 'me', ref: 's:S1', to_key: 'n:uncletom', lek: '15000' }],
    held_lots: [lot],
    held_tickets: [{ id: 't1', user_id: 'u-a', purchase_id: 'p1', page: 1, for_user: null, for_name: '' }],
    held_links: [{ listing_id: 'L1', ticket_id: 't1', user_id: 'u-a' }, { listing_id: 'L1', ticket_id: 'gone', user_id: 'u-a' }],
    held_listings: [{ listing_id: 'L1', user_id: 'u-a', tickets: 1, status: 'Active', for_user: null, for_name: '' }],
    held_sales: [{ sale_id: 'S9', user_id: 'u-a', tickets: 1, banked_all: '9000', banked_on: '2026-11-08', named: 1, for_user: null, for_name: '' }]
  };
  const status = { sales: '2026-11-03T00:00:00Z|1', handovers: 'x|1', handoverItems: 'x|1', heldLots: 'x|1', heldTickets: 'x|1', heldLinks: 'x|2', heldListings: 'x|1', heldSales: 'x|1', alerts: 0 };
  const a = await pull(fakeDb(tables, status), null, 'me');
  const m = a.mirror;
  assert.deepEqual([m.sales.S1.forUser, m.sales.S1.forName], [null, 'Uncle Tom']);
  assert.deepEqual([m.handovers.h1.toName, m.handovers.h1.amountAll, m.handovers.h1.feeAll], ['Uncle Tom', 14800, 200]);
  assert.deepEqual(m.handoverItems, [{ handoverId: 'h1', userId: 'me', ref: 's:S1', toKey: 'n:uncletom', lek: 15000 }]);
  assert.deepEqual([m.heldLots.p1.forUser, Object.keys(m.heldTickets), m.heldListings.L1.tickets, m.heldSales.S9.bankedAll], ['u-b', ['t1'], 1, 9000]);
  assert.equal(Object.keys(m.purchases).length, 0, 'a lot held for you is never one of yours');
  /* the old database: none of it, and nothing fails */
  const old = await pull(fakeDb({ devices: [], members: [], alerts: [] }, { alerts: 0 }), null, 'me');
  assert.deepEqual([old.mirror.handovers, old.mirror.heldLots], [{}, {}]);
});
