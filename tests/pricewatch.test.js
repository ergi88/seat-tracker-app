/* Price watch (the extension's docs/plans/price-watch.md, 2026-12-17), as
 * the app gets it: the sync keeps your latest comparison per listing and
 * your last price updates (lib/shapes.js), and buildView (lib/model.js)
 * gives each event its Price watch block and each Competitor ahead alert
 * its Update button's state. The comparing itself is the extension's
 * core/pricewatch.js, tested there; the database's refusals in its
 * tests/db/schema.test.mjs. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildView } from '../src/lib/model.js';
import { demoMirror, ME } from '../src/lib/demo.js';
import { specOf, emptyMirror } from '../src/lib/shapes.js';

const NOW = Date.parse('2026-10-09T12:00:00Z');
const KEY = 'ebileta:2160';
const view = (m, s) => buildView(m, ME, { now: NOW, ...(s || {}) });
const evOf = v => v.events.find(e => e.key === KEY);
const alertOf = v => v.alerts.find(a => a.type === 'priceAhead');
const withSettings = (m, pw) => { m.profiles[ME] = Object.assign({}, m.profiles[ME], { settings: Object.assign({}, m.profiles[ME].settings, { priceWatch: pw }) }); return m; };

test('the sync: your latest comparison per listing (superseded ones left out) and your last 40 price updates, as the database has them', () => {
  const c = specOf('priceComparisons'), u = specOf('priceUpdates');
  assert.ok(c && c.table === 'price_comparisons' && c.optional && typeof c.replace === 'function', 'named as sync_status() names it, optional, fetched whole');
  assert.deepEqual(c.extra, { is: ['superseded_at', null] });
  assert.ok(u && u.table === 'price_updates' && u.optional && typeof u.replace === 'function');
  assert.deepEqual(u.extra, { order: ['id', false], limit: 40 });
  const m = emptyMirror();
  assert.deepEqual([m.priceCmp, m.priceJobs], [{}, {}]);
  c.replace(m, [{ id: 9, listing_id: '14000000001', own_real: 125, suggest: 119 }]);
  u.replace(m, [{ id: 3, listing_id: '14000000001', status: 'done' }]);
  assert.equal(m.priceCmp['14000000001'].own_real, 125, 'snake_case, as SK.pricewatch reads it');
  assert.equal(m.priceJobs['3'].status, 'done');
});

test('an event\'s Price watch: running on your PC, your listings with their comparison and Update button', () => {
  const v = view(demoMirror(NOW));
  const pw = evOf(v).priceWatch;
  assert.equal(pw.ticked, true);
  assert.equal(pw.state, 'running');
  assert.equal(pw.every, 15);
  assert.match(pw.line, /^Price watch · 2 listings in E106, W105 · on Office PC · next /);
  assert.deepEqual(pw.listings.map(l => [l.id, l.cmp && l.cmp.id, l.button]), [['20000000001', 501, 'Update to $76'], ['20000000002', 502, '']]);
  assert.equal(pw.jobs[0].status, 'done');
  assert.deepEqual(v.priceWatch.pcs.map(p => p.name), ['Office PC'], 'Settings lists your own PCs only');
  assert.deepEqual([v.priceWatch.device.name, v.priceWatch.device.online], ['Office PC', true]);
  assert.equal(v.events.find(e => e.key !== KEY && !(e.vgEventIds || []).length).priceWatch, null, 'no viagogo link: no Price watch');
});

test('waiting: no price watch PC set, or no active viagogo listing of yours on the event', () => {
  const v = view(withSettings(demoMirror(NOW), { device: '' }));
  assert.equal(evOf(v).priceWatch.state, 'waiting');
  assert.equal(evOf(v).priceWatch.line, 'Price watch · no price watch PC set — Settings');
  assert.equal(evOf(v).features.mine.priceWatch.fix, 'pricePc');
  const m = demoMirror(NOW);
  for (const l of Object.values(m.listings)) l.status = 'Sold';
  assert.equal(evOf(view(m)).priceWatch.state, 'waiting');
  assert.match(evOf(view(m)).features.mine.priceWatch.text, /no active viagogo listing/);
});

test('the Inbox\'s Update button: ready, out of date, under way, done, failed, over the max drop', () => {
  let m = demoMirror(NOW);
  assert.deepEqual(alertOf(view(m)).price, { cmpId: 501, state: 'ready', label: 'Update to $76', note: '' });

  m.priceCmp['20000000001'] = Object.assign({}, m.priceCmp['20000000001'], { id: 503 });
  assert.equal(alertOf(view(m)).price.state, 'stale', 'a newer comparison came');

  m = demoMirror(NOW);
  const job = o => Object.assign({ id: 8, user_id: ME, comparison_id: 501, listing_id: '20000000001', event_key: KEY, from_price: 84, to_price: 76, currency: 'USD' }, o);
  m.priceJobs[8] = job({ status: 'running' });
  assert.deepEqual(alertOf(view(m)).price, { cmpId: 501, state: 'running', label: 'Updating…', note: '$84 → $76' });
  assert.equal(evOf(view(m)).priceWatch.listings[0].button, '', 'no second press while it runs');
  m.priceJobs[8] = job({ status: 'done', read_back: 76 });
  assert.equal(alertOf(view(m)).price.state, 'done');
  m.priceJobs[8] = job({ status: 'failed', reason: 'changed' });
  assert.deepEqual([alertOf(view(m)).price.state, alertOf(view(m)).price.note], ['failed', 'its price changed on viagogo since the alert']);

  m = withSettings(demoMirror(NOW), { device: 'pc1', maxDrop: 0.05 });
  assert.equal(alertOf(view(m)).price.state, 'over', '$84 → $76 is 9.5%: over a 5% max drop');
});
