/* This repo keeps the rules of docs/plans/whats-new-and-notes.md §3.4–3.5
 * (in the extension's repo): every note in changes/ reads, the changelog is
 * well formed with package.json's version on top once released, a branch
 * that changes code adds a note, and the app never says it is the extension
 * (the database would judge it by the extension's required version). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SK } from '../src/lib/sk.js';
import { notesIn } from '../scripts/release.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const C = SK.changes;
const FORMAT = 'changes/<who>-<short-name>.md:\n---\ntype: feature        (or fix)\nwhere: app           (or extension, both, database)\nby: <your name>\n---\nOne to three plain sentences about what someone using Seat Tracker sees.';

test('every note in changes/ reads', () => {
  assert.doesNotThrow(() => notesIn(ROOT));
});

test('the changelog is well formed; its newest version is package.json\'s once the app is released', () => {
  const { product, entries } = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/changelog.json'), 'utf8'));
  assert.equal(product, 'app');
  assert.deepEqual(C.checkEntries(entries), []);
  const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
  if (entries.length) assert.equal(entries[0].version, version, 'only npm run release changes either');
  else assert.ok(SK.update.compare(version, '1.0.0') < 0, 'not released yet: below 1.0.0');
});

test('a branch that changes code adds a note', () => {
  const git = args => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const r = C.noteCheck(git);
  assert.ok(!r.missing, `This branch changes ${r.missing ? r.missing.slice(0, 8).join(', ') + (r.missing.length > 8 ? '…' : '') : ''} without a note. Add one:\n${FORMAT}`);
});

test('the app never says it is the extension (X-Client-Info)', () => {
  const supa = fs.readFileSync(path.join(ROOT, 'src/lib/supa.js'), 'utf8');
  assert.ok(!/seat-tracker-extension\//.test(supa) && !/clientInfo|X-Client-Info/i.test(supa),
    'src/lib/supa.js must keep supabase-js\'s own X-Client-Info: "seat-tracker-extension/…" makes the database compare the app\'s 1.x with the extension\'s required version');
});
