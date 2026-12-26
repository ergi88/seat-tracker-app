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
 * functions; delete_vg_scan (any stored scan, the scan after it measured
 * again: the extension's docs/plans/listing-scans.md D36) is the one it may
 * call (the database refuses a straight write from anyone anyway).
 * Scheduled listing scans (listing-scans.md, 7.17.0): which pages the
 * schedule opens (vg_scan_enrolled) and the platforms' layouts
 * (platform_layouts, platform_event_layouts) are read only here: a PC
 * stores them (save_vg_scan, put_layout). An event's own setting goes in its
 * extra, through lib/actions.js like every event write.
 * The scan PC per event (docs/plans/scan-devices.md, 7.18.0): the PC picked
 * goes in the event's extra too (setEventScanDevice); what each PC can scan
 * (devices.scan) is written by its own heartbeat, never by the app.
 * Events and venues (2026-12-04): New event, Edit event and the venues are
 * written in lib/actions.js alone; an event is never deleted straight, only
 * through delete_event (it refuses while anyone has something on it).
 * Phase 2: what an event's viagogo links carry moves onto it only through
 * link_event_items, called from lib/actions.js alone (New event / Edit
 * event, after "Link and save").
 * Phase 3: a hand-made event is merged into a ticket-site event only
 * through merge_into_site_event, called from lib/actions.js alone (Same as a
 * tracked event…).
 * Selling for someone else (2026-12-05): whose a lot, a ticket, a listing or
 * a sale is (for_user / for_name) is written in lib/actions.js alone
 * (setWhose); the money passed on only through save_handover and
 * drop_handover, from there too; handovers, their items and the held_*
 * views (what a teammate sells for you) are never written straight.
 * Transfer (phase 2): a lot handed to a teammate for good moves only through
 * offer_transfer, cancel_transfer, decline_transfer and accept_transfer, and
 * the sweep of orphan PDFs asks file_in_use, all from lib/actions.js; the
 * transfers and the transfer_offers view are never written straight.
 * Features per event (2026-12-05): your own checklist row per event
 * (event_features) is written in lib/actions.js alone, and never deleted:
 * a row goes only with its event.
 * Section names (2026-12-05, the extension's docs/plans/stubhub.md phase 1):
 * section_names is never written straight; only map_section_name,
 * drop_section_name and add_section_names, from lib/actions.js, which read
 * again what a name covers; the rematch functions are never called.
 * Short sector names (2026-12-11, the extension's
 * docs/plans/sector-short-names.md S9): a venue's codes, and everything on
 * them, are renamed only through rename_venue_sections, called from
 * lib/actions.js alone (the venue form's Shorten names).
 * Price watch (2026-12-17, the extension's docs/plans/price-watch.md): the
 * comparisons and the price updates are written by your price watch PC
 * alone (save_price_comparisons, set_price_update); the app reads them and
 * asks for an update only through request_price_update, from lib/actions.js.
 * Minimum profit (2026-12-18, the extension's docs/plans/min-profit.md):
 * your own min_profits rows, written in lib/actions.js alone (setMinProfit).
 * Get last sale now (2026-12-22): the asks (last_sale_asks) are never
 * written straight; a press goes through ask_last_sale, from lib/actions.js
 * alone; only a PC takes an ask and answers it (claim_last_sale_ask,
 * finish_last_sale_ask).
 * Sync listings (2026-12-22, the extension's core/listingsync.js): the jobs
 * (listing_syncs) are never written straight; a press goes through
 * request_listing_sync, from lib/actions.js alone; only your PCs move a job
 * on (set_listing_sync).
 * Venue maps (2026-12-23, docs/plans/venue-maps.md in the extension): the
 * drawings (venue_maps) are read only; they come from the SQL editor. */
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
const NEVER = ['scans', 'leases', 'event_health', 'catalog', 'catalog_sites', 'devices', 'fx_rates', 'members',
  'shares', 'shared_lots', 'shared_tickets', 'shared_links', 'shared_listings', 'shared_sales', 'shared_reservations',
  'vg_scans', 'vg_scan_days', 'vg_scan_enrolled', 'platform_layouts', 'platform_event_layouts',
  'handovers', 'handover_items', 'held_lots', 'held_tickets', 'held_links', 'held_listings', 'held_sales',
  'transfers', 'transfer_offers', 'section_names', 'price_comparisons', 'price_updates', 'last_sale_asks', 'listing_syncs', 'venue_maps'];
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

test('Price watch: the app asks request_price_update from lib/actions.js alone, and never calls the PC\'s functions', () => {
  const calls = [];
  for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/\.rpc\(\s*['"`]([a-z_]*price[a-z_]*)['"`]/g)) calls.push([f.includes(ACTIONS) ? ACTIONS : f, m[1]]);
  assert.deepEqual(calls, [[ACTIONS, 'request_price_update']]);
});

test('Get last sale now: the app asks ask_last_sale from lib/actions.js alone, and never calls the PC\'s functions', () => {
  const calls = [];
  for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/\.rpc\(\s*['"`]([a-z_]*last_sale[a-z_]*)['"`]/g)) calls.push([f.includes(ACTIONS) ? ACTIONS : f, m[1]]);
  assert.deepEqual(calls, [[ACTIONS, 'ask_last_sale']]);
});

test('Sync listings: the app asks request_listing_sync from lib/actions.js alone, and never moves a job on', () => {
  const calls = [];
  for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/\.rpc\(\s*['"`]([a-z_]*listing_sync[a-z_]*)['"`]/g)) calls.push([f.includes(ACTIONS) ? ACTIONS : f, m[1]]);
  assert.deepEqual(calls, [[ACTIONS, 'request_listing_sync']]);
});

test('layouts are stored by the PCs alone: no file calls put_layout', () => {
  const calls = [];
  for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/\.rpc\(\s*['"`](put_layout)['"`]/g)) calls.push(`${f}: ${m[1]}`);
  assert.deepEqual(calls, []);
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

test('events and venues: written by lib/actions.js alone; an event is deleted only through delete_event', () => {
  for (const t of ['events', 'venues']) {
    const w = writesTo(t);
    assert.ok(w.length > 0, `${t} is written somewhere`);
    assert.deepEqual(w.filter(x => !x.includes(ACTIONS)), [], `${t} is written only in ${ACTIONS}`);
  }
  assert.deepEqual(writesTo('events').filter(x => /\.(delete|upsert)\(/.test(x)), [], 'events: insert and update only');
  const rpc = files.filter(f => /\.rpc\(\s*['"]delete_event['"]/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(rpc.map(f => f.split(sep).slice(-3).join(sep)), [ACTIONS]);
  /* phase 2: items move onto an event through link_event_items, from actions.js alone */
  const link = files.filter(f => /link_event_items/.test(readFileSync(f, 'utf8')) && !f.includes(sep + 'shared' + sep));
  assert.deepEqual(link.map(f => f.split(sep).slice(-3).join(sep)), [ACTIONS]);
  /* phase 3: a hand-made event goes into a ticket-site event through merge_into_site_event, from actions.js alone */
  const merge = files.filter(f => /merge_into_site_event/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(merge.map(f => f.split(sep).slice(-3).join(sep)), [ACTIONS]);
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

test('selling for someone: the marks are written in lib/actions.js alone, handovers only through save_handover / drop_handover from there', () => {
  const marks = files.filter(f => /for_user|for_name/.test(readFileSync(f, 'utf8')) && /\.(update|insert|upsert)\(/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(marks.map(f => f.split(sep).slice(-3).join(sep)), [ACTIONS]);
  for (const fn of ['save_handover', 'drop_handover']) {
    const rpc = files.filter(f => readFileSync(f, 'utf8').includes(`.rpc('${fn}'`));
    assert.deepEqual(rpc.map(f => f.split(sep).slice(-3).join(sep)), [ACTIONS], `${fn} is called from ${ACTIONS} alone`);
  }
});

test('transfer: a lot moves only through offer / cancel / decline / accept_transfer, and file_in_use is asked, from lib/actions.js alone', () => {
  for (const fn of ['offer_transfer', 'cancel_transfer', 'decline_transfer', 'accept_transfer', 'file_in_use']) {
    const rpc = files.filter(f => readFileSync(f, 'utf8').includes(`.rpc('${fn}'`));
    assert.deepEqual(rpc.map(f => f.split(sep).slice(-3).join(sep)), [ACTIONS], `${fn} is called from ${ACTIONS} alone`);
  }
});

test('section names: only through map / drop / add_section_names, from lib/actions.js alone; never a rematch function', () => {
  for (const fn of ['map_section_name', 'drop_section_name', 'add_section_names']) {
    const rpc = files.filter(f => readFileSync(f, 'utf8').includes(`.rpc('${fn}'`));
    assert.deepEqual(rpc.map(f => f.split(sep).slice(-3).join(sep)), [ACTIONS], `${fn} is called from ${ACTIONS} alone`);
  }
  assert.deepEqual(files.filter(f => /\.rpc\(\s*['"`]rematch_/.test(readFileSync(f, 'utf8'))), [], 'no file calls a rematch function');
});

test('short names: a venue\'s codes are renamed only through rename_venue_sections, from lib/actions.js alone', () => {
  const rpc = files.filter(f => /\.rpc\(\s*['"`]rename_venue_sections['"`]/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(rpc.map(f => f.split(sep).slice(-3).join(sep)), [ACTIONS], `rename_venue_sections is called from ${ACTIONS} alone`);
  const named = files.filter(f => /rename_venue_sections/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(named.map(f => f.split(sep).slice(-3).join(sep)), [ACTIONS], `nothing else names rename_venue_sections`);
});

test('features per event: your own row, written by lib/actions.js alone, never deleted', () => {
  const w = writesTo('event_features');
  assert.ok(w.length > 0, 'event_features is written somewhere');
  assert.deepEqual(w.filter(x => !x.includes(ACTIONS)), [], `event_features is written only in ${ACTIONS}`);
  assert.deepEqual(w.filter(x => /\.delete\(/.test(x)), [], 'never deleted: a row goes with its event');
});

test('minimum profit: your own rows, written by lib/actions.js alone', () => {
  const w = writesTo('min_profits');
  assert.ok(w.length > 0, 'min_profits is written somewhere');
  assert.deepEqual(w.filter(x => !x.includes(ACTIONS)), [], `min_profits is written only in ${ACTIONS}`);
});
