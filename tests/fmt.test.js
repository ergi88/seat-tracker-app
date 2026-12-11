/* A sale in a list: its event's date beside its name, when it sold (to the
 * minute), its seats and its numbers, written as the extension's sales
 * drawer writes them (content/sites/viagogo.js). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eventDate, eventDay, soldDate, saleEvent, saleSeats, saleRefs, secText, secTitle, codeText } from '../src/lib/fmt.js';
import { buildView } from '../src/lib/model.js';
import { demoMirror, ME } from '../src/lib/demo.js';
import { toSale } from '../src/lib/shapes.js';

const NOW = new Date(2026, 10, 29, 12, 0).getTime();          // 29 Nov 2026

test('an event\'s date: viagogo\'s own, with its time; the year only when it is not this one', () => {
  assert.equal(eventDate('2026-10-06T20:45:00', null, NOW), 'Tue 06 Oct 20:45');
  assert.equal(eventDate('2025-02-28T21:00:00', null, NOW), 'Fri 28 Feb 2025 21:00');
  assert.equal(eventDate('2026-10-06', null, NOW), 'Tue 06 Oct', 'a day with no time');
  assert.equal(eventDate('2026-10-06T00:00:00', null, NOW), 'Tue 06 Oct', 'midnight is a day with no time');
  assert.equal(eventDay('2026-10-06T20:45:00', null, NOW), 'Tue 06 Oct', 'for a tight row, the day alone');
  assert.equal(eventDay('', new Date(2025, 1, 28, 21, 0).getTime(), NOW), 'Fri 28 Feb 2025');
});

test('with no date from viagogo, the event\'s time; else viagogo\'s words; else nothing', () => {
  const t = new Date(2026, 11, 12, 20, 45).getTime();
  assert.equal(eventDate('', t, NOW), 'Sat 12 Dec 20:45');
  assert.equal(eventDate('Sat, 12 Dec • 8:45 PM', t, NOW), 'Sat 12 Dec 20:45', 'the time wins over words it was read from');
  assert.equal(eventDate('', new Date(2027, 0, 9).getTime(), NOW), 'Sat 09 Jan 2027', 'no time of day: the day alone');
  assert.equal(eventDate('Sat, 12 Dec • 8:45 PM', null, NOW), 'Sat, 12 Dec • 8:45 PM');
  assert.equal(eventDate('', null, NOW), '');
  assert.equal(eventDate(undefined, undefined, NOW), '');
});

test('when a sale sold: to the minute when viagogo said, else the day', () => {
  assert.equal(soldDate({ soldAt: '2026-10-04T08:17:16', soldOn: '2026-10-04' }, NOW), '04 Oct 08:17');
  assert.equal(soldDate({ soldAt: '', soldOn: '2026-10-04' }, NOW), '04 Oct', 'a sale read before its time was kept');
  assert.equal(soldDate({ soldOn: '2025-02-09' }, NOW), '09 Feb 2025');
  assert.equal(soldDate({}, NOW), '—');
  assert.equal(soldDate(null, NOW), '—');
});

test('a sale\'s event, seats and numbers', () => {
  const s = { id: '656096343', market: 'viagogo', listingId: '14123898111', requestNum: 42, eventTitle: 'Albania vs Finland', title: 'Albania vs Finland - Nations League',
    when: '2026-10-06T20:45:00', row: '5', seats: '11-12' };
  assert.equal(saleEvent(s, NOW), 'Albania vs Finland · Tue 06 Oct 20:45', 'the tracked event\'s name, its date beside it');
  assert.equal(saleEvent({ title: 'England vs France' }, NOW), 'England vs France', 'no date: the name alone');
  assert.equal(saleSeats(s), 'row 5 · seats 11-12');
  assert.equal(saleSeats({ seats: '1-4' }), 'seats 1-4');
  assert.equal(saleSeats({}), '');
  assert.equal(saleRefs(s), '#656096343 · listing 14123898111 · request #42');
  assert.equal(saleRefs({ id: '656096344' }), '#656096344', 'no listing, no request');
  assert.equal(saleRefs({ id: 'sh:44120', market: 'stubhub', listingId: 'sh:880001' }), 'StubHub order 44120 · listing 880001');
});

test('a sale keeps viagogo\'s sale time from the database, and none when it has not one', () => {
  assert.equal(toSale({ sale_id: '1', sold_on: '2026-10-04', sold_at: '2026-10-04T08:17:16' }).soldAt, '2026-10-04T08:17:16');
  assert.equal(toSale({ sale_id: '2', sold_on: '2026-10-04', sold_at: '' }).soldAt, '');
  assert.equal(toSale({ sale_id: '3', sold_on: '2026-10-04' }).soldAt, '', 'a database that has not run the newer schema.sql');
});

test("a platform's section name shows short everywhere, the name itself as the tooltip (owner 2026-12-11)", () => {
  assert.equal(secText('General Admission'), 'GA');
  assert.equal(secTitle('General Admission'), 'General Admission');
  assert.equal(secText('Section 104'), '104');
  assert.equal(secText('N101'), 'N101');
  assert.equal(secTitle('N101'), '', 'a short name has no tooltip');
  assert.equal(secText(''), '');
  /* a listing or lot: its sector's code; with none (the code is the platform's name) the short name */
  assert.equal(codeText('E106', 'Section 106'), 'E106');
  assert.equal(codeText('Floor General Admission', 'Floor General Admission'), 'GA');
  assert.equal(codeText('', 'Block A'), 'A');
  assert.equal(codeText('', ''), '');
});

test("the last sales carry their event's name and day, for 'Max Amini · Sat 26 Sep'", () => {
  const v = buildView(demoMirror(NOW), ME, { now: NOW });
  const matched = v.events.flatMap(e => e.lastSales).find(s => s.eventKey);
  assert.ok(matched, 'the demo has a last sale on a tracked event');
  const ev = v.events.find(e => e.key === matched.eventKey);
  assert.equal(matched.eventTitle, ev.info.name);
  assert.match(matched.eventDate, /^\d{4}-\d{2}-\d{2}$|^$/, 'its day, YYYY-MM-DD');
});
