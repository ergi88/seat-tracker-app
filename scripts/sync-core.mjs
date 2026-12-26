/* ------------------------------------------------------------------
 * Copies the extension's pure modules (no chrome.*, no DOM) into
 * src/shared/sk/, so the app judges requests, prices and profit with
 * exactly the same code as the extension.
 *
 *   node scripts/sync-core.mjs           copy, and write the hashes
 *   node scripts/sync-core.mjs --check   fail when a copy was edited by
 *                                        hand, or when the extension next
 *                                        door has a newer version
 *
 * The extension lives outside this repo (the repo is public and holds the
 * app only), so in CI only the hand-edit half of --check can run.
 *
 * Hashes are of the text with LF line ends: a Windows checkout
 * (core.autocrlf) has CRLF on disk, and that is not an edit.
 * ------------------------------------------------------------------ */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = resolve(ROOT, process.env.SK_EXTENSION || '../seat-tracker-extension');
const TARGET = join(ROOT, 'src/shared/sk');
const MANIFEST = join(TARGET, 'manifest.json');

/* load order matters: util first, registry before the site adapters */
export const FILES = [
  'core/config.js', 'core/util.js', 'core/events.js', 'core/features.js', 'core/rules.js', 'core/registry.js', 'core/settings.js',
  'core/profit.js', 'core/names.js', 'core/viagogo.js', 'core/team.js', 'core/sales.js', 'core/lastsales.js', 'core/market.js', 'core/stubhub.js', 'core/layouts.js', 'core/listscan.js', 'core/pricewatch.js', 'core/listingsync.js', 'core/face.js', 'core/score.js', 'core/stages.js',
  'core/whose.js', 'core/ticketalerts.js', 'core/update.js', 'core/changes.js', 'core/whatsnew.js', 'core/returns.js', 'core/reviews.js', 'core/maps.js',
  'sites/ebileta.js', 'sites/efinity.js', 'sites/posttick.js'
];

/* Venue drawings live in the database (venue_maps) and in the extension's
 * supabase/maps/, which is private: only Air Albania's is copied, for ?demo
 * and the tests (docs/plans/venue-maps.md VM16). */
export const DATA = ['supabase/maps/air-albania.json'];
const DATA_TARGET = join(ROOT, 'src/shared/maps');

const flat = f => f.replace('/', '-');
const copyOf = f => (DATA.includes(f) ? join(DATA_TARGET, f.split('/').pop()) : join(TARGET, flat(f)));
/* a file's text, LF line ends: what is copied and what is hashed */
const text = path => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
const hash = s => createHash('sha256').update(s, 'utf8').digest('hex');

function copy() {
  if (!existsSync(SOURCE)) {
    console.error(`No extension at ${SOURCE}. Set SK_EXTENSION to its folder.`);
    process.exit(1);
  }
  mkdirSync(TARGET, { recursive: true });
  mkdirSync(DATA_TARGET, { recursive: true });
  const files = {};
  for (const f of [...FILES, ...DATA]) {
    const src = text(join(SOURCE, f));
    writeFileSync(copyOf(f), src);
    files[f] = hash(src);
  }
  const version = /version:\s*'([^']+)'/.exec(readFileSync(join(SOURCE, 'core/config.js'), 'utf8'));
  writeFileSync(MANIFEST, JSON.stringify({ extensionVersion: version ? version[1] : '', files }, null, 2) + '\n');
  console.log(`Copied ${FILES.length + DATA.length} files from the extension ${version ? version[1] : ''}.`);
}

function check() {
  if (!existsSync(MANIFEST)) { console.error('No copies yet: run npm run sync-core.'); process.exit(1); }
  const { files } = JSON.parse(readFileSync(MANIFEST, 'utf8'));
  const problems = [];
  for (const f of [...FILES, ...DATA]) {
    const copyPath = copyOf(f);
    if (!files[f] || !existsSync(copyPath)) { problems.push(`${f}: missing, run npm run sync-core`); continue; }
    if (hash(text(copyPath)) !== files[f]) problems.push(`${f}: edited by hand. Change it in the extension, then run npm run sync-core`);
    const src = join(SOURCE, f);
    if (existsSync(src) && hash(text(src)) !== files[f]) problems.push(`${f}: the extension has a newer version, run npm run sync-core`);
  }
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log('Shared core is in step with the extension.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) check(); else copy();
}
