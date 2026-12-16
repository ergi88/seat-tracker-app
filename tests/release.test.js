/* The app's release (scripts/release.mjs, npm run release on main;
 * docs/plans/whats-new-and-notes.md §3.2): the version from the notes, the
 * first one 1.0.0, the entry on top of src/changelog.json, the notes gone.
 * A release that can't finish writes nothing; --check stops a deploy of main
 * that still has notes waiting. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { releaseIn, checkIn } from '../scripts/release.mjs';

const note = (type, where, by, text) => `---\ntype: ${type}\nwhere: ${where}\nby: ${by}\n---\n${text}\n`;
const PKG = '{\n  "name": "seat-tracker-app",\n  "private": true,\n  "version": "0.1.0",\n  "type": "module"\n}\n';
const LOCK = JSON.stringify({ name: 'seat-tracker-app', version: '0.1.0', lockfileVersion: 3, packages: { '': { name: 'seat-tracker-app', version: '0.1.0' }, 'node_modules/x': { version: '0.3.7' } } }, null, 2) + '\n';

function repo(notes) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sk-app-release-'));
  fs.mkdirSync(path.join(dir, 'src'));
  fs.mkdirSync(path.join(dir, 'changes'));
  fs.writeFileSync(path.join(dir, 'package.json'), PKG);
  fs.writeFileSync(path.join(dir, 'package-lock.json'), LOCK);
  fs.writeFileSync(path.join(dir, 'src/changelog.json'), JSON.stringify({ product: 'app', entries: [] }, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'changes/.gitkeep'), '');
  for (const [name, text] of Object.entries(notes)) fs.writeFileSync(path.join(dir, 'changes', name), text);
  return dir;
}
const read = (dir, f) => fs.readFileSync(path.join(dir, f), 'utf8');
const snapshot = dir => ['package.json', 'package-lock.json', 'src/changelog.json', ...fs.readdirSync(path.join(dir, 'changes')).map(f => 'changes/' + f)].map(f => [f, read(dir, f)]);

test('the first app release is 1.0.0 whatever the notes; then a fix is 1.0.1', () => {
  const dir = repo({ 'ergi-a.md': note('fix', 'app', 'Ergi', 'A fix.') });
  assert.equal(releaseIn(dir, { date: '2026-12-15' }).version, '1.0.0');
  assert.equal(read(dir, 'package.json'), PKG.replace('0.1.0', '1.0.0'), 'only the version changes');
  const lock = JSON.parse(read(dir, 'package-lock.json'));
  assert.equal(lock.version, '1.0.0');
  assert.equal(lock.packages[''].version, '1.0.0');
  assert.equal(lock.packages['node_modules/x'].version, '0.3.7', 'a dependency\'s version untouched');
  assert.deepEqual(JSON.parse(read(dir, 'src/changelog.json')), { product: 'app', entries: [
    { version: '1.0.0', date: '2026-12-15', items: [{ type: 'fix', where: 'app', by: 'Ergi', text: 'A fix.' }] }] });
  assert.deepEqual(fs.readdirSync(path.join(dir, 'changes')), ['.gitkeep']);
  fs.writeFileSync(path.join(dir, 'changes/ergi-b.md'), note('fix', 'app', 'Ergi', 'Another.'));
  assert.equal(releaseIn(dir, { date: '2026-12-16' }).version, '1.0.1');
  assert.deepEqual(JSON.parse(read(dir, 'src/changelog.json')).entries.map(e => e.version), ['1.0.1', '1.0.0']);
});

test('one malformed note: nothing written', () => {
  const dir = repo({ 'ergi-a.md': note('feature', 'app', 'Ergi', 'Good.'), 'ergi-b.md': note('feature', 'web', 'Ergi', 'Bad.') });
  const before = snapshot(dir);
  assert.throws(() => releaseIn(dir, { date: '2026-12-15' }), /ergi-b\.md: where must be/);
  assert.deepEqual(snapshot(dir), before);
});

test('no notes: nothing to release', () => {
  const dir = repo({});
  const before = snapshot(dir);
  assert.throws(() => releaseIn(dir, { date: '2026-12-15' }), /nothing to release/);
  assert.deepEqual(snapshot(dir), before);
});

test('--check fails with notes waiting and passes without', () => {
  const dir = repo({ 'ergi-a.md': note('feature', 'app', 'Ergi', 'Good.') });
  const waiting = checkIn(dir);
  assert.equal(waiting.ok, false);
  assert.match(waiting.message, /Unreleased notes in changes\/: run npm run release on main before pushing/);
  assert.deepEqual(checkIn(repo({})), { ok: true, message: 'no notes waiting' });
});
