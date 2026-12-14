/* ------------------------------------------------------------------
 * The app's release (docs/plans/whats-new-and-notes.md §3.2, in the
 * extension's repo): the notes in changes/ pick the next version (the first
 * release is 1.0.0), it goes into package.json and package-lock.json, the
 * version's entry goes on top of src/changelog.json, and the notes are
 * deleted. Every note is read and checked before anything is written.
 *
 *   npm run release              on main: release, commit "Release app <v>", tag app-v<v>
 *   npm run release -- --major   the same, raising the major number
 *   npm run release -- --check   fail when notes are waiting (the deploy runs it)
 *
 * Push main afterwards: that publishes the site.
 * ------------------------------------------------------------------ */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SK } from '../src/lib/sk.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const C = SK.changes;
const FLOOR = '1.0.0';
const CHANGELOG = 'src/changelog.json';
const VERSION_KEY = /("version"\s*:\s*")([^"]*)(")/;

const noteFiles = dir => {
  const folder = path.join(dir, 'changes');
  return fs.existsSync(folder) ? fs.readdirSync(folder).filter(f => f.endsWith('.md')).sort() : [];
};

/* the notes waiting in changes/, read and checked; throws naming every bad file */
export function notesIn(dir) {
  const notes = [];
  const errors = [];
  for (const f of noteFiles(dir)) {
    try { notes.push(C.parseNote(fs.readFileSync(path.join(dir, 'changes', f), 'utf8'), 'changes/' + f)); }
    catch (e) { errors.push(e.message); }
  }
  if (errors.length) throw new Error(errors.join('\n'));
  return notes;
}

/* Release what changes/ holds -> { version, entry, removed } */
export function releaseIn(dir, { date, major = false } = {}) {
  const pkgText = fs.readFileSync(path.join(dir, 'package.json'), 'utf8');
  const current = JSON.parse(pkgText).version;
  const notes = notesIn(dir);
  const version = C.nextVersion(current, notes, { major, floor: FLOOR });
  const entry = C.entryOf(version, date, notes);
  const log = JSON.parse(fs.readFileSync(path.join(dir, CHANGELOG), 'utf8'));
  const entries = [entry].concat(log.entries || []);
  const problems = C.checkEntries(entries);
  if (problems.length) throw new Error('The changelog would be wrong:\n' + problems.join('\n'));
  if (!VERSION_KEY.test(pkgText)) throw new Error('package.json has no "version"');
  const lockPath = path.join(dir, 'package-lock.json');
  const lock = fs.existsSync(lockPath) ? JSON.parse(fs.readFileSync(lockPath, 'utf8')) : null;

  fs.writeFileSync(path.join(dir, 'package.json'), pkgText.replace(VERSION_KEY, `$1${version}$3`));
  if (lock) {
    lock.version = version;
    if (lock.packages && lock.packages['']) lock.packages[''].version = version;
    fs.writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n');
  }
  fs.writeFileSync(path.join(dir, CHANGELOG), JSON.stringify({ product: 'app', entries }, null, 2) + '\n');
  const removed = notes.map(n => n.file);
  for (const f of removed) fs.unlinkSync(path.join(dir, f));
  return { version, entry, removed };
}

/* the deploy's check: main is published only with every note released */
export function checkIn(dir) {
  const n = noteFiles(dir).length;
  return n ? { ok: false, message: `Unreleased notes in changes/: run npm run release on main before pushing (${n} waiting).` }
    : { ok: true, message: 'no notes waiting' };
}

export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Tirane' }).format(new Date());

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();
  try {
    if (args.includes('--check')) {
      const r = checkIn(ROOT);
      console[r.ok ? 'log' : 'error'](r.message);
      process.exit(r.ok ? 0 : 1);
    }
    const branch = git('rev-parse', '--abbrev-ref', 'HEAD');
    if (branch !== 'main') throw new Error(`releases are made on main (this is ${branch}).`);
    const dirty = git('status', '--porcelain', '--', '.', ':!changes');
    if (dirty) throw new Error('commit or stash the changes first:\n' + dirty);
    const out = releaseIn(ROOT, { date: today(), major: args.includes('--major') });
    git('add', '-A', 'package.json', 'package-lock.json', CHANGELOG, 'changes');
    git('commit', '-q', '-m', `Release app ${out.version}`);
    git('tag', `app-v${out.version}`);
    console.log(`Released app ${out.version}: committed and tagged app-v${out.version}. Push main and the tag to publish it.`);
  } catch (e) {
    console.error('Stopped: ' + e.message);
    process.exit(1);
  }
}
