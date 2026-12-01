/* What the app may write. Scans, leases, health and the event lists
 * belong to the PCs doing the scanning, and "alert once" depends on
 * request_state being written only by them, with one exception: the
 * extension's own reset of a request's baseline after you change it.
 * Tickets, the listings they are on and their PDFs are written in one
 * place (lib/actions.js), and the PDFs only ever go to the "tickets" bucket.
 * So are deposits and the sales they paid, and reservations. The one write
 * to handled_commands is claiming a shared sale's alert, as a PC claims it;
 * shares and what teammates share go only through the database's functions.
 * The team's stored viagogo scans (vg_scans) and their daily records
 * (vg_scan_days) are stored by the PCs through save_vg_scan and rolled up
 * through compact_vg_day: the app never writes them straight, nor calls those
 * functions; delete_vg_scan (the newest only) is the one it may call (the
 * database refuses a straight write from anyone anyway). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const files = [];
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) { if (f !== 'shared') walk(p); }
    else if (/\.(js|svelte)$/.test(f)) files.push(p);
  }
})(fileURLToPath(new URL('../src', import.meta.url)));

/* shares and the shared_* views: only through the database's save_share,
 * drop_share and share_* functions */
const NEVER = ['scans', 'leases', 'event_health', 'catalog', 'catalog_sites', 'devices', 'fx_rates', 'events', 'members',
  'shares', 'shared_lots', 'shared_tickets', 'shared_links', 'shared_listings', 'shared_sales', 'shared_reservations',
  'vg_scans', 'vg_scan_days'];
const WRITE = /\.(insert|update|upsert|delete)\(/;
const ACTIONS = join('src', 'lib', 'actions.js');

function writesTo(table) {
  const out = [];
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    const re = new RegExp(`(?<!storage)\\.from\\('${table}'\\)([^;]*)`, 'g');
    let m;
    while ((m = re.exec(src))) if (WRITE.test(m[1])) out.push(`${f}: ${m[0].slice(0, 80)}`);
  }
  return out;
}

for (const t of NEVER) {
  test(`the app never writes ${t}`, () => assert.deepEqual(writesTo(t), []));
}

test('scans are stored and rolled up by the PCs alone: no file calls save_vg_scan or compact_vg_day; delete_vg_scan is the only scan function the app calls', () => {
  const calls = [];
  for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/\.rpc\(\s*['"`]([a-z_]*(?:vg_|market_scan)[a-z_]*)['"`]/g)) calls.push(m[1]);
  assert.deepEqual([...new Set(calls)], ['delete_vg_scan']);
});

test('handled_commands: only the claim of a shared sale\'s alert ("once:"), in lib/actions.js', () => {
  const w = writesTo('handled_commands');
  assert.equal(w.length, 1, 'one place claims');
  assert.ok(w[0].includes(ACTIONS));
  assert.match(w[0], /\.upsert\(\[\{ id: 'once:' \+/, 'an "alert once" claim, never a phone command');
});

test('request_state: only the baseline reset (a delete of one request\'s row)', () => {
  const w = writesTo('request_state');
  assert.equal(w.length, 1);
  assert.match(w[0], /\.delete\(\)\.eq\('request_id'/);
});

test('tickets and the listings they are on: written by lib/actions.js alone', () => {
  for (const t of ['tickets', 'listing_tickets']) {
    const w = writesTo(t);
    assert.ok(w.length > 0, `${t} is written somewhere`);
    assert.deepEqual(w.filter(x => !x.includes(ACTIONS)), [], `${t} is written only in ${ACTIONS}`);
  }
});

test('listings and sales (StubHub\'s, typed by hand): written by lib/actions.js alone', () => {
  for (const t of ['listings', 'sales']) {
    const w = writesTo(t);
    assert.ok(w.length > 0, `${t} is written somewhere`);
    assert.deepEqual(w.filter(x => !x.includes(ACTIONS)), [], `${t} is written only in ${ACTIONS}`);
  }
});

test('reservations: written by lib/actions.js alone', () => {
  const w = writesTo('reservations');
  assert.ok(w.length > 0, 'reservations is written somewhere');
  assert.deepEqual(w.filter(x => !x.includes(ACTIONS)), [], `reservations is written only in ${ACTIONS}`);
});

test('deposits and the sales they paid: written by lib/actions.js alone', () => {
  for (const t of ['deposits', 'deposit_sales']) {
    const w = writesTo(t);
    assert.ok(w.length > 0, `${t} is written somewhere`);
    assert.deepEqual(w.filter(x => !x.includes(ACTIONS)), [], `${t} is written only in ${ACTIONS}`);
  }
});

test('Storage: the "tickets" bucket only, and only from lib/actions.js', () => {
  const uses = [];
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    for (const m of src.matchAll(/\.storage\s*\.from\(\s*([^)]*)\)/g)) uses.push({ f, bucket: m[1].trim() });
  }
  assert.ok(uses.length > 0);
  assert.deepEqual(uses.filter(u => u.bucket !== "'tickets'").map(u => `${u.f}: ${u.bucket}`), []);
  assert.deepEqual([...new Set(uses.map(u => u.f))].map(f => f.split(sep).slice(-3).join(sep)), [ACTIONS]);
});
