/* What the app may write. Scans, leases, health and the event lists
 * belong to the PCs doing the scanning, and "alert once" depends on
 * request_state being written only by them, with one exception: the
 * extension's own reset of a request's baseline after you change it.
 * Tickets, the listings they are on and their PDFs are written in one
 * place (lib/actions.js), and the PDFs only ever go to the "tickets" bucket.
 * So are deposits and the sales they paid, and reservations. */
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

const NEVER = ['scans', 'leases', 'event_health', 'catalog', 'catalog_sites', 'devices', 'handled_commands', 'fx_rates', 'events', 'members'];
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
