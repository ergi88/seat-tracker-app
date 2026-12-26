/* Get last sale now on the event page's Sold tab (2026-12-22), as the app
 * gets it: the sync keeps the team's asks (lib/shapes.js), and
 * lib/lastsaleask.js says what each one is doing, in the words of the
 * extension's drawer button (core/lastsales.js answerText). The PC's side is
 * the extension's bg/lastsalescan.js asks, tested there; the database's
 * rules in its tests/db/schema.test.mjs. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { specOf, emptyMirror } from '../src/lib/shapes.js';
import { asksFor, isOpen, askLine } from '../src/lib/lastsaleask.js';
import { SK } from '../src/lib/sk.js';

const NOW = Date.parse('2026-12-22T12:00:00Z');
const iso = ms => new Date(ms).toISOString();
const ask = extra => Object.assign({ id: 1, vg_event_id: '161613530', status: 'queued', created_at: iso(NOW - 20000) }, extra || {});

test('the sync: the team\'s asks of the last day, as the database has them', () => {
  const s = specOf('lastSaleAsks');
  assert.ok(s && s.table === 'last_sale_asks' && s.optional && typeof s.replace === 'function', 'named as sync_status() names it, optional, fetched whole');
  assert.deepEqual(s.extra, { order: ['id', false], limit: 50 });
  const m = emptyMirror();
  assert.deepEqual(m.lastSaleAsks, {});
  s.replace(m, [ask({ id: 4, status: 'done', result: 'sale' })]);
  assert.equal(m.lastSaleAsks['4'].vg_event_id, '161613530', 'snake_case');
});

test('the newest ask per viagogo event, of the last 10 minutes, anyone\'s', () => {
  const asks = {
    1: ask({ id: 1, created_at: iso(NOW - 8 * 60000), status: 'done', result: 'none' }),
    2: ask({ id: 2, created_at: iso(NOW - 60000), status: 'done', result: 'sale' }),
    3: ask({ id: 3, vg_event_id: '161600003', created_at: iso(NOW - 11 * 60000), status: 'done', result: 'same' }),
    4: ask({ id: 4, vg_event_id: '999999999' })
  };
  assert.deepEqual(asksFor(asks, ['161613530', 161600003], NOW).map(a => a.id), [2], 'the newer one; one past 10 minutes and another event\'s left out');
  assert.deepEqual(asksFor(null, ['161613530'], NOW), []);
});

test('waiting on a PC: 3 minutes to be taken, 5 to be answered, as the database times them out', () => {
  assert.equal(isOpen(ask(), NOW), true);
  assert.equal(isOpen(ask({ created_at: iso(NOW - 3 * 60000 - 1) }), NOW), false);
  assert.equal(isOpen(ask({ status: 'running', started_at: iso(NOW - 4 * 60000) }), NOW), true);
  assert.equal(isOpen(ask({ status: 'running', started_at: iso(NOW - 5 * 60000 - 1) }), NOW), false);
  assert.equal(isOpen(ask({ status: 'done', result: 'sale' }), NOW), false);
});

test('the ask in words: waiting, the PC asking, and the answer as the drawer says it', () => {
  const devices = [{ id: 'pc1', name: 'Office PC' }];
  assert.match(askLine(ask(), { now: NOW }).text, /^Waiting for a PC to ask viagogo/);
  assert.equal(askLine(ask({ status: 'running', device_id: 'pc1', started_at: iso(NOW) }), { now: NOW, devices }).text, 'Office PC is asking viagogo…');

  const sale = { section: 'Section 104', tickets: 2, price: 170, currency: 'USD' };
  const done = askLine(ask({ status: 'done', result: 'sale', sale, finished_at: iso(NOW) }), { now: NOW });
  assert.equal(done.tone, 'ok');
  assert.ok(done.text.endsWith(`New sale saved: 104 · 2 tickets · ${SK.lastSales.priceText(sale, (n, c) => SK.profit.formatMoney(n, c))}.`),
    'the section by its short name, the drawer\'s words: ' + done.text);

  const none = askLine(ask({ status: 'done', result: 'none', finished_at: iso(NOW) }), { now: NOW });
  assert.equal(none.tone, 'ok');
  assert.match(none.text, /viagogo has no sale to show for this event\.$/);

  const blocked = askLine(ask({ status: 'failed', result: 'blocked', blocked_until: iso(NOW + 3600000), finished_at: iso(NOW) }), { now: NOW });
  assert.equal(blocked.tone, 'warn');
  assert.match(blocked.text, /Not asked: viagogo's bot check is on until /);

  const gone = askLine(ask({ created_at: iso(NOW - 4 * 60000) }), { now: NOW });
  assert.equal(gone.tone, 'warn');
  assert.match(gone.text, /No PC answered\./, 'one no PC took: said so, before the database marks it');
  assert.match(askLine(ask({ status: 'failed', result: 'timeout' }), { now: NOW }).text, /No PC answered\./);

  assert.match(askLine(ask({ status: 'done', result: 'none' }), { now: NOW, many: true }).text, /viagogo 161613530: /, 'an event with several viagogo events says which');
});
