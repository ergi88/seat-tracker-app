/* Notes and What's new in the app (the extension's docs/plans/
 * whats-new-and-notes.md §5, §6): which notes each filter shows, who may
 * change what, the versions a bug can be fixed in, and the changelog sent
 * once per version. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildView } from '../src/lib/model.js';
import { demoMirror, ME, MATE } from '../src/lib/demo.js';
import { toNote } from '../src/lib/shapes.js';
import { notesView, defaultFilter, canEdit, fixedChoices, mineCount, publishOnce, noteError, FILTERS } from '../src/lib/notes.js';

const NOW = new Date(2026, 11, 15, 12, 0).getTime();
const n = (id, o) => Object.assign({ id, userId: ME, kind: 'bug', text: id, assignee: null, status: 'open', fixedIn: null, createdAt: 0, updatedAt: 0 }, o);
const NOTES = [
  n('a', { userId: MATE, assignee: ME, createdAt: 3 }),
  n('b', { kind: 'idea', createdAt: 5 }),
  n('c', { kind: 'personal', createdAt: 4 }),
  n('d', { kind: 'issue', status: 'done', assignee: ME, createdAt: 6 }),
  n('e', { kind: 'personal', userId: MATE, createdAt: 7 })          // never reaches this phone; the database keeps it
];
const ids = v => ({ open: v.open.map(x => x.id), done: v.done.map(x => x.id) });

test('the filters: Mine is what is open and assigned to me; Personal is mine alone; newest first; done apart', () => {
  assert.deepEqual(FILTERS, ['mine', 'all', 'bug', 'issue', 'idea', 'personal']);
  assert.deepEqual(ids(notesView(NOTES, ME, 'mine')), { open: ['a'], done: [] });
  assert.deepEqual(ids(notesView(NOTES, ME, 'all')), { open: ['b', 'c', 'a'], done: ['d'] });
  assert.deepEqual(ids(notesView(NOTES, ME, 'bug')), { open: ['a'], done: [] });
  assert.deepEqual(ids(notesView(NOTES, ME, 'issue')), { open: [], done: ['d'] });
  assert.deepEqual(ids(notesView(NOTES, ME, 'personal')), { open: ['c'], done: [] }, 'a teammate\'s personal note never shows, even if it got here');
  assert.ok(!notesView(NOTES, ME, 'all').open.some(x => x.id === 'e'));
});

test('the sheet opens on Mine when something is assigned to me, else All', () => {
  assert.equal(defaultFilter(NOTES, ME), 'mine');
  assert.equal(defaultFilter(NOTES, MATE), 'all');
  assert.equal(mineCount(NOTES, ME), 1, 'the button\'s count: open, assigned to me');
  assert.equal(mineCount([n('x', { kind: 'personal', assignee: ME })], ME), 0);
});

test('only the writer edits or deletes a note', () => {
  assert.equal(canEdit(NOTES[0], ME), false);
  assert.equal(canEdit(NOTES[0], MATE), true);
  assert.equal(canEdit(null, ME), false);
});

test('Fixed in: the released versions, newest first, then not yet released', () => {
  const list = [{ product: 'extension', version: '7.18.0' }, { product: 'app', version: '1.0.0' }, { product: 'extension', version: '7.17.0' }];
  assert.deepEqual(fixedChoices(list), [
    { value: 'extension 7.18.0', text: 'Extension 7.18.0' }, { value: 'app 1.0.0', text: 'App 1.0.0' },
    { value: 'extension 7.17.0', text: 'Extension 7.17.0' }, { value: '', text: 'Not yet released' }]);
});

test('the database\'s refusals in plain words', () => {
  assert.equal(noteError('notes: only the writer can change that'), 'Only the person who wrote it can change that.');
  assert.equal(noteError('notes: a personal note cannot be assigned'), 'A personal note can\'t be assigned.');
  assert.equal(noteError('notes: assign notes to team members only'), 'Assign notes to team members only.');
  assert.equal(noteError('new row violates check constraint "notes_body_check"'), 'Write something first (up to 4000 characters).');
  assert.equal(noteError('something else'), 'something else');
});

test('a row from the database', () => {
  assert.deepEqual(toNote({ id: 'x', user_id: ME, kind: 'bug', body: 'Hi', assignee: MATE, status: 'done', fixed_in: 'app 1.0.0', done_by: MATE,
    done_at: '2026-12-15T10:00:00Z', page: '#/vg', app_version: '1.0.0', created_at: '2026-12-14T10:00:00Z', updated_at: '2026-12-15T10:00:00Z' }), {
    id: 'x', userId: ME, kind: 'bug', text: 'Hi', assignee: MATE, status: 'done', fixedIn: 'app 1.0.0', doneBy: MATE, doneAt: Date.parse('2026-12-15T10:00:00Z'),
    page: '#/vg', appVersion: '1.0.0', createdAt: Date.parse('2026-12-14T10:00:00Z'), updatedAt: Date.parse('2026-12-15T10:00:00Z') });
});

test('the view: notes with names, the count, What\'s new with the app\'s and the team\'s versions', () => {
  const v = buildView(demoMirror(NOW), ME, { now: NOW });
  assert.equal(v.notesMine, 1);
  const bug = v.notes.find(x => x.kind === 'bug');
  assert.equal(bug.by, 'Alex');
  assert.equal(bug.assigneeName, 'Sam');
  assert.ok(v.whatsNew.length >= 1);
  /* found by name: the app's own newest release may be dated after the demo's */
  const row = v.whatsNew.find(x => x.product === 'extension' && x.version === '7.18.0');
  assert.ok(row, 'the demo\'s row from the team');
  assert.ok(v.whatsNew.some(x => x.product === 'app'), 'the app\'s own versions');
  assert.deepEqual(row.fixed, [{ kind: 'bug', text: 'Price labels overlap on small phones', by: 'Alex' }]);
  assert.ok(v.team.some(t => t.userId === MATE), 'assignable: the team');
});

test('the changelog goes to the database once per version, and again after a failure', async () => {
  const kept = {};
  const calls = [];
  const deps = { version: '1.0.0', entries: [{ version: '1.0.0', date: '2026-12-15', items: [] }],
    get: k => kept[k] || null, set: (k, val) => { kept[k] = val; }, rpc: async (fn, args) => { calls.push([fn, args]); } };
  assert.equal(await publishOnce(deps), true);
  assert.equal(await publishOnce(deps), false);
  assert.deepEqual(calls, [['changelog_add', { p_product: 'app', p_entries: deps.entries }]]);
  const bad = Object.assign({}, deps, { version: '1.0.1', rpc: async () => { throw new Error('offline'); } });
  await assert.rejects(publishOnce(bad), /offline/);
  assert.equal(kept['st.changelogSent'], '1.0.0', 'not marked sent');
  assert.equal(await publishOnce(Object.assign({}, deps, { entries: [] })), false, 'nothing to send: an app not released yet');
});
