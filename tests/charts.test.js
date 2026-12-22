/* The Sold tab's charts: round axes, the price cap for a far-off sale,
 * the dates under the axis and the nearest dot to a tap. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { niceStep, niceTicks, priceCap, usdTick, usd, dayTick, dayLong, dayTicks, nearest, jitter } from '../src/lib/charts.js';

test('niceStep: 1, 2, 2.5 or 5 times a power of ten', () => {
  assert.equal(niceStep(100, 4), 25);
  assert.equal(niceStep(170, 4), 50);
  assert.equal(niceStep(8, 4), 2);
  assert.equal(niceStep(0, 4), 0.25, 'nothing: as for 1');
});

test('niceTicks: from 0 to a round top over the highest', () => {
  assert.deepEqual(niceTicks(170, 4), { top: 200, ticks: [0, 50, 100, 150, 200] });
  assert.deepEqual(niceTicks(100, 4), { top: 100, ticks: [0, 25, 50, 75, 100] }, 'a round highest is the top');
  assert.deepEqual(niceTicks(3, 4, true), { top: 3, ticks: [0, 1, 2, 3] }, 'counts step by whole numbers');
  assert.deepEqual(niceTicks(0, 4, true), { top: 1, ticks: [0, 1] }, 'no sales: an axis still');
});

test('priceCap: one far-off sale does not squash the rest', () => {
  const usual = Array.from({ length: 100 }, (_, i) => 40 + i);
  assert.equal(priceCap(usual), 139, 'no far-off sale: the highest');
  const capped = priceCap(usual.concat([2000]));
  assert.ok(capped > 139 && capped < 200, `stops a little over the rest (${capped})`);
  assert.equal(priceCap([]), 0);
  assert.equal(priceCap([null, 0, 50]), 50);
});

test('labels: dollars, days', () => {
  assert.equal(usdTick(1250.4), '$1,250');
  assert.equal(usd(54.2), '$54.20');
  assert.equal(dayTick(new Date(2026, 8, 1).getTime()), '1 Sep');
  assert.equal(dayLong(new Date(2026, 11, 1).getTime()), 'Tue 1 Dec');
});

test('dayTicks: about one date per 56 pixels, on a regular step', () => {
  assert.deepEqual(dayTicks(3, 300), [0, 1, 2]);
  assert.deepEqual(dayTicks(30, 300), [0, 6, 12, 18, 24]);
  assert.deepEqual(dayTicks(0, 300), []);
  assert.deepEqual(dayTicks(5, 10), [0], 'no room: the first day only');
});

test('nearest: the closest dot within reach, else none', () => {
  const pts = [{ x: 10, y: 10 }, { x: 50, y: 50 }, { x: 52, y: 50 }];
  assert.equal(nearest(pts, 12, 11), 0);
  assert.equal(nearest(pts, 53, 50), 2);
  assert.equal(nearest(pts, 200, 200), -1, 'out of reach');
  assert.equal(nearest([], 0, 0), -1);
});

test('jitter: the same spread for the same dot, inside the spread', () => {
  assert.equal(jitter(7, 10), jitter(7, 10));
  for (let i = 0; i < 50; i++) assert.ok(Math.abs(jitter(i, 10)) <= 5);
});
