/* Event pictures (2026-12-23): the team's picture on an event (events.image_url),
 * else its type's own art (src/lib/eventArt.js), as the Events cards and the
 * event's page show them. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { artFor, coverOf, ART_KINDS } from '../src/lib/eventArt.js';
import { toEvent } from '../src/lib/shapes.js';
import { buildView } from '../src/lib/model.js';
import { SK } from '../src/lib/sk.js';
import { demoMirror, ME } from '../src/lib/demo.js';

const NOW = Date.parse('2026-10-09T12:00:00Z');

test('every type has its own art; a type not known, and other, are the ticket', () => {
  assert.deepEqual([...ART_KINDS].sort(), SK.events.KINDS.map(k => k.key).sort(), 'one drawing for each type the form offers');
  const all = ART_KINDS.map(artFor);
  assert.equal(new Set(all).size, ART_KINDS.length, 'each is its own');
  for (const a of all) {
    assert.match(a, /^data:image\/svg\+xml;charset=utf-8,/);
    assert.match(decodeURIComponent(a.split(',').slice(1).join(',')), /^<svg [^>]*viewBox="0 0 400 300"/, '4:3, as the cards');
  }
  assert.equal(artFor('chess'), artFor('other'));
  assert.equal(artFor(undefined), artFor('other'));
  assert.equal(artFor('football'), artFor('football'), 'made once');
});

test('an event shows its own picture, else its type\'s art', () => {
  assert.equal(coverOf({ kind: 'concert', imageUrl: 'https://img.x/a.jpg' }), 'https://img.x/a.jpg');
  assert.equal(coverOf({ kind: 'concert', imageUrl: '' }), artFor('concert'));
  assert.equal(coverOf(null), artFor('other'));
});

test('the picture comes from the row into the view', () => {
  const m = demoMirror(NOW);
  const key = Object.keys(m.events)[0];
  const row = { key, num: 1, site: null, title: 'T', kind: 'festival', image_url: 'https://img.x/f.webp', venue_id: null, starts_on: '2027-01-01' };
  m.events[key] = Object.assign({}, m.events[key], { imageUrl: toEvent(row).imageUrl, kind: 'festival' });
  const ev = buildView(m, ME, { now: NOW }).events.find(e => e.key === key);
  assert.equal(ev.imageUrl, 'https://img.x/f.webp');
  assert.equal(ev.kind, 'festival');
  const none = buildView(demoMirror(NOW), ME, { now: NOW }).events[0];
  assert.equal(none.imageUrl, '', 'none set: the type\'s art');
});

test('the database\'s words for a bad picture, as the form says them', () => {
  assert.equal(SK.events.readable('bad_event: the image link must be a web address'), 'The image link must be a web address.');
});
