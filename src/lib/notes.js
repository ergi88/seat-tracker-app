/* Notes (the extension's docs/plans/whats-new-and-notes.md §6): what each
 * filter of the Notes sheet shows, who may change what, the versions a bug
 * can be marked fixed in, the database's refusals in plain words, and the
 * app's changelog sent to the team's What's new once per version.
 * Pure: no store, no Supabase (lib/actions.js does the writing). */

export const KINDS = ['bug', 'issue', 'idea', 'personal'];
export const KIND_LABEL = { bug: 'Bug', issue: 'Issue', idea: 'Idea', personal: 'Personal' };
export const FILTERS = ['mine', 'all', 'bug', 'issue', 'idea', 'personal'];
export const FILTER_LABEL = { mine: 'Mine', all: 'All', bug: 'Bugs', issue: 'Issues', idea: 'Ideas', personal: 'Personal' };

/* a teammate's personal note never reaches this phone (the database keeps
 * it); if one ever did, it still never shows */
const visible = (n, me) => n && (n.kind !== 'personal' || n.userId === me);
const isMine = (n, me) => n.status === 'open' && n.kind !== 'personal' && n.assignee === me;

/* -> { open, done }, newest first */
export function notesView(notes, me, filter) {
  const pick = {
    mine: n => isMine(n, me),
    all: () => true,
    personal: n => n.kind === 'personal' && n.userId === me
  }[filter] || (n => n.kind === filter);
  const list = (notes || []).filter(n => visible(n, me) && pick(n)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return { open: list.filter(n => n.status !== 'done'), done: list.filter(n => n.status === 'done') };
}

/* the button's count: open notes assigned to me */
export const mineCount = (notes, me) => (notes || []).filter(n => visible(n, me) && isMine(n, me)).length;

export const defaultFilter = (notes, me) => (mineCount(notes, me) ? 'mine' : 'all');

export const canEdit = (note, me) => !!note && note.userId === me;

/* "Fixed in": every released version, newest first, or not released yet */
export function fixedChoices(whatsNew) {
  const name = p => (p === 'app' ? 'App' : 'Extension');
  return (whatsNew || []).map(e => ({ value: `${e.product} ${e.version}`, text: `${name(e.product)} ${e.version}` }))
    .concat([{ value: '', text: 'Not yet released' }]);
}

/* the database's refusals (supabase/schema.sql check_note) in plain words */
export function noteError(message) {
  const m = String(message || '');
  if (/only the writer/.test(m)) return 'Only the person who wrote it can change that.';
  if (/personal note cannot be assigned/.test(m)) return 'A personal note can\'t be assigned.';
  if (/team members only/.test(m)) return 'Assign notes to team members only.';
  if (/notes_body_check/.test(m)) return 'Write something first (up to 4000 characters).';
  return m;
}

/* the app's changelog into the team's What's new, once per version: the first
 * phone on a new version adds it; a failed send is not marked, so it is
 * tried again. deps: { version, entries, get(key), set(key, value), rpc(fn, args) } */
export async function publishOnce({ version, entries, get, set, rpc }) {
  const KEY = 'st.changelogSent';
  if (!entries || !entries.length || get(KEY) === version) return false;
  await rpc('changelog_add', { p_product: 'app', p_entries: entries });
  set(KEY, version);
  return true;
}
