<script>
  /* Notes (the extension's docs/plans/whats-new-and-notes.md §6): bugs,
   * issues and ideas the team shares, and personal notes only you see.
   * Anyone assigns a shared note or marks it done (fixed in a version); only
   * its writer edits or deletes it. The database keeps those rules. */
  import Sheet from '../ui/Sheet.svelte';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { addNote, editNote, deleteNote, assignNote, setNoteDone } from '../lib/actions.js';
  import { notesView, defaultFilter, canEdit, fixedChoices, FILTERS, FILTER_LABEL, KINDS, KIND_LABEL } from '../lib/notes.js';
  import { ago } from '../lib/fmt.js';

  let { page = '' } = $props();
  const v = $derived(store.view);
  const me = $derived(v ? v.me : null);
  const notes = $derived(v ? v.notes : []);
  const team = $derived(v ? v.team : []);

  let filter = $state(null);
  const shownFilter = $derived(filter || defaultFilter(notes, me));
  const list = $derived(notesView(notes, me, shownFilter));
  const choices = $derived(fixedChoices(v ? v.whatsNew : []));

  let kind = $state('bug');
  let text = $state('');
  let assignee = $state('');
  let saving = $state(false);
  let showDone = $state(false);
  let closing = $state(null);          // the note being marked done: pick "Fixed in"
  let fixedIn = $state('');
  let editing = $state(null);          // { id, kind, text }
  let menu = $state(null);

  const fail = e => store.toast(e.message, { tone: 'bad' });
  const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

  async function save() {
    if (!text.trim() || saving) return;
    saving = true;
    try {
      await addNote({ kind, text, assignee: kind === 'personal' ? null : assignee || null, page });
      text = '';
      assignee = '';
      store.toast(kind === 'personal' ? 'Saved: only you see it' : 'Saved for the team');
    } catch (e) { fail(e); } finally { saving = false; }
  }
  const assign = (n, uid) => assignNote(n.id, uid || null).catch(fail);
  async function done(n) {
    try { await setNoteDone(n.id, true, fixedIn || null); closing = null; fixedIn = ''; } catch (e) { fail(e); }
  }
  const reopen = n => setNoteDone(n.id, false).catch(fail);
  async function saveEdit() {
    try { await editNote(editing.id, { kind: editing.kind, text: editing.text }); editing = null; } catch (e) { fail(e); }
  }
  async function remove(n) {
    menu = null;
    if (!confirm('Delete this note? It can\'t be brought back.')) return;
    try { await deleteNote(n.id); store.toast('Note deleted'); } catch (e) { fail(e); }
  }
  function openPage(hash) {
    router.closeSheet();
    setTimeout(() => router.go(hash), 0);
  }
</script>

<Sheet title="Notes">
  <div class="filters" role="tablist">
    {#each FILTERS as f (f)}
      <button type="button" class="fchip" class:on={shownFilter === f} onclick={() => (filter = f)}>{FILTER_LABEL[f]}{f === 'mine' && v && v.notesMine ? ` ${v.notesMine}` : ''}</button>
    {/each}
  </div>

  <div class="compose">
    <textarea class="input" rows="2" maxlength="4000" placeholder="Write a note…" bind:value={text}></textarea>
    <div class="compose-row">
      {#each KINDS as k (k)}
        <button type="button" class="kchip" class:on={kind === k} onclick={() => (kind = k)}>{KIND_LABEL[k]}</button>
      {/each}
    </div>
    <div class="compose-row">
      {#if kind !== 'personal'}
        <select class="input assign" bind:value={assignee} aria-label="Assign to">
          <option value="">Assign to nobody</option>
          {#each team as t (t.userId)}<option value={t.userId}>{t.me ? `${t.name} (you)` : t.name}</option>{/each}
        </select>
      {:else}
        <span class="muted small grow">Only you see a personal note.</span>
      {/if}
      <button type="button" class="btn small primary" disabled={!text.trim() || saving} onclick={save}>{saving ? 'Saving…' : 'Save'}</button>
    </div>
  </div>

  {#snippet card(n)}
    <div class="note" class:done={n.status === 'done'}>
      <div class="meta">
        <span class="pill {n.kind === 'bug' ? 'bad' : n.kind === 'personal' ? 'none' : 'accent'}">{KIND_LABEL[n.kind]}</span>
        <span class="muted small grow">{n.by} · {day(n.createdAt)}{n.appVersion ? ` · app ${n.appVersion}` : ''}{n.assigneeName ? ` → ${n.assigneeName}` : ''}</span>
        {#if canEdit(n, me)}
          <button type="button" class="more" aria-label="More" onclick={() => (menu = menu === n.id ? null : n.id)}>⋯</button>
        {/if}
      </div>
      {#if menu === n.id}
        <div class="menu">
          <button type="button" class="btn small" onclick={() => { editing = { id: n.id, kind: n.kind, text: n.text }; menu = null; }}>Edit</button>
          <button type="button" class="btn small danger out" onclick={() => remove(n)}>Delete</button>
        </div>
      {/if}
      {#if editing && editing.id === n.id}
        <textarea class="input" rows="3" maxlength="4000" bind:value={editing.text}></textarea>
        <div class="compose-row">
          {#each KINDS as k (k)}<button type="button" class="kchip" class:on={editing.kind === k} onclick={() => (editing.kind = k)}>{KIND_LABEL[k]}</button>{/each}
        </div>
        <div class="compose-row end">
          <button type="button" class="btn small" onclick={() => (editing = null)}>Cancel</button>
          <button type="button" class="btn small primary" disabled={!editing.text.trim()} onclick={saveEdit}>Save</button>
        </div>
      {:else}
        <p class="text">{n.text}</p>
      {/if}
      {#if n.page && n.page !== '#/'}<button type="button" class="link small" onclick={() => openPage(n.page)}>Written on {n.page}</button>{/if}
      {#if n.status === 'done'}
        <p class="muted small">Done{n.fixedIn ? ` · fixed in ${n.fixedIn.replace(/^extension/, 'Extension').replace(/^app/, 'App')}` : ''}{n.doneAt ? ` · ${ago(n.doneAt)}` : ''}</p>
      {/if}
      {#if n.kind !== 'personal' || n.status === 'open'}
        <div class="actions">
          {#if n.kind !== 'personal' && n.status === 'open'}
            <select class="input assign" value={n.assignee || ''} onchange={e => assign(n, e.currentTarget.value)} aria-label="Assign to">
              <option value="">Assign to nobody</option>
              {#each team as t (t.userId)}<option value={t.userId}>{t.me ? `${t.name} (you)` : t.name}</option>{/each}
            </select>
          {/if}
          {#if n.status === 'open' && closing !== n.id}
            <button type="button" class="btn small" onclick={() => { closing = n.id; fixedIn = ''; }}>Mark done</button>
          {:else if n.status === 'done'}
            <button type="button" class="btn small" onclick={() => reopen(n)}>Reopen</button>
          {/if}
        </div>
      {/if}
      {#if closing === n.id}
        <div class="compose-row">
          <select class="input assign" bind:value={fixedIn} aria-label="Fixed in">
            {#each choices as c (c.value)}<option value={c.value}>{c.value ? `Fixed in ${c.text}` : c.text}</option>{/each}
          </select>
          <button type="button" class="btn small" onclick={() => (closing = null)}>Cancel</button>
          <button type="button" class="btn small primary" onclick={() => done(n)}>Done</button>
        </div>
      {/if}
    </div>
  {/snippet}

  {#each list.open as n (n.id)}{@render card(n)}{:else}
    <p class="muted small empty">{shownFilter === 'mine' ? 'Nothing assigned to you.' : 'No notes here yet.'}</p>
  {/each}
  {#if list.done.length}
    <button type="button" class="link small fold" onclick={() => (showDone = !showDone)}>Done ({list.done.length}) {showDone ? '▾' : '▸'}</button>
    {#if showDone}{#each list.done as n (n.id)}{@render card(n)}{/each}{/if}
  {/if}
</Sheet>

<style>
  .filters, .compose-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .filters { margin-bottom: 10px; }
  .compose-row { margin-top: 8px; }
  .compose-row.end { justify-content: flex-end; }
  .compose { background: var(--panel); border: 1px solid var(--line); border-radius: var(--r-card); padding: 10px; margin-bottom: 12px; }
  .compose textarea, .note textarea { width: 100%; resize: vertical; }
  .fchip, .kchip { border: 1px solid var(--line); background: var(--bg); color: inherit; border-radius: 999px; padding: 4px 11px; font-size: 13px; }
  .fchip.on, .kchip.on { background: var(--accent-soft); border-color: var(--accent); color: var(--accent); font-weight: 600; }
  .assign { flex: 1; min-width: 0; min-height: 34px; font-size: 14px; }
  .grow { flex: 1; }
  .note { border-top: 1px solid var(--line); padding: 10px 0; }
  .note.done .text { color: var(--muted); }
  .meta { display: flex; gap: 6px; align-items: center; }
  .text { margin: 6px 0; white-space: pre-wrap; word-break: break-word; }
  .actions { display: flex; gap: 6px; align-items: center; margin-top: 4px; }
  .menu { display: flex; gap: 6px; margin: 6px 0; }
  .more { border: 0; background: none; color: var(--muted); font-size: 20px; line-height: 1; padding: 0 6px; }
  .link { border: 0; background: none; color: var(--accent); padding: 0; text-align: left; }
  .fold { margin-top: 10px; }
  .empty { padding: 8px 0; }
</style>
