<script>
  /* One section name (core/names.js; the extension's docs/plans/stubhub.md
   * D7): pick the sector it is, several for a tribune, or Not a section.
   * Unticked "Only for this event", it is the venue's name, read by every
   * event there. Save reads again, in the database, every saved listing,
   * sale and last sale with that name, everyone's. Delete takes it off the
   * list (a later scan that sees it brings it back, not mapped). */
  import Sheet from '../ui/Sheet.svelte';
  import Icon from '../ui/Icon.svelte';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { mapName, deleteName } from '../lib/actions.js';
  import { plural } from '../lib/fmt.js';

  let { eventKey = '', market = 'viagogo', label = '' } = $props();
  const N = SK.names;
  const v = $derived(store.view);
  const ev = $derived(v && eventKey ? v.events.find(e => e.key === eventKey) || null : null);
  const row = $derived(ev ? N.find(ev, label, market) : null);
  /* today's rules, for a name with no sector yet: what they would pick */
  const hint = $derived(ev ? N.match(label, ev.sectors, ev.site) : { codes: [], how: '' });

  // svelte-ignore state_referenced_locally
  let picked = $state(new Set(row && row.codes.length ? row.codes : hint.codes));
  // svelte-ignore state_referenced_locally
  let only = $state(!!(row && row.eventKey));
  let q = $state('');
  let busy = $state(false);

  const shown = $derived.by(() => {
    const needle = SK.util.normKey(q);
    const list = ev ? ev.sectors : [];
    return needle ? list.filter(s => SK.util.normKey(`${s.code} ${s.name || ''}`).includes(needle)) : list;
  });
  const toggle = code => { const next = new Set(picked); if (next.has(code)) next.delete(code); else next.add(code); picked = next; };
  const nowText = $derived(!row ? 'Not in the list yet: saving adds it.'
    : row.how === 'off' ? 'Now: Not a section.'
    : row.codes.length > 1 ? `Now: a tribune over ${N.codesText(row.codes)}.`
    : row.codes.length ? `Now: ${row.codes[0]}${row.how === 'picked' ? ' (picked by hand)' : ' (matched by its name)'}.`
    : 'Now: not mapped.');

  async function save(how) {
    if (how === 'picked' && !picked.size) { store.toast('Pick at least one sector, or press Not a section.', { tone: 'bad' }); return; }
    busy = true;
    try {
      const codes = ev.sectors.map(s => s.code).filter(c => picked.has(c));
      const r = await mapName(eventKey, label, how === 'off' ? [] : codes, how, { market, only });
      const n = r && r.rematched ? (r.rematched.listings || 0) + (r.rematched.sales || 0) + (r.rematched.lastSales || 0) : 0;
      store.toast(`${label} → ${how === 'off' ? 'Not a section' : N.codesText(codes)}${n ? ` · ${plural(n, 'saved item')} read again` : ''}`);
      router.closeSheet();
    } catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { busy = false; }
  }
  async function remove() {
    if (!confirm(`Take ${label} off the list? A later scan that sees it brings it back, not mapped.`)) return;
    busy = true;
    try { await deleteName(row.id); store.toast(`${label} deleted from the list`); router.closeSheet(); }
    catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { busy = false; }
  }
</script>

{#if v}
  <Sheet title={label || 'Section name'}>
    {#if !ev}
      <p class="muted">This event is no longer here: merged or deleted.</p>
    {:else}
      <p class="muted small">{N.marketLabel(market)}'s name on [{ev.num}] {ev.info.name}. {nowText}</p>
      {#if !ev.sectors.length}
        <p class="muted small">This event has no sectors to pick from: see the Sectors tab.</p>
      {:else}
        <p class="small pick-say">{picked.size ? `${plural(picked.size, 'sector')}: ${N.codesText(ev.sectors.map(s => s.code).filter(c => picked.has(c)))}` : 'Pick the sector it is — several for a tribune.'}</p>
        <input class="input" type="search" placeholder="Filter sectors" bind:value={q} />
        <div class="list" role="group" aria-label="Sectors">
          {#each shown as s (s.id)}
            <label class="sector" class:on={picked.has(s.code)}>
              <input type="checkbox" checked={picked.has(s.code)} onchange={() => toggle(s.code)} />
              <b>{s.code}</b>{#if s.name && s.name !== s.code}<span class="muted small">{s.name}</span>{/if}
            </label>
          {:else}
            <p class="muted small">No sector matches.</p>
          {/each}
        </div>
      {/if}
      {#if ev.venueId}
        <label class="only"><input type="checkbox" bind:checked={only} /> Only for this event
          <span class="muted small">(unticked, every event at {ev.venue ? ev.venue.name : 'the venue'} reads it)</span></label>
      {/if}
    {/if}
    {#snippet footer()}
      {#if row}<button class="btn danger" onclick={remove} disabled={busy || !store.online} aria-label="Delete name" title="Delete it from the list"><Icon name="trash" size={18} /></button>{/if}
      {#if ev}
        <button class="btn" onclick={() => save('off')} disabled={busy || !store.online} title="Parking, a package…: it stops counting as not mapped">Not a section</button>
        <button class="btn primary" onclick={() => save('picked')} disabled={busy || !store.online || !ev.sectors.length}>{busy ? 'Saving…' : 'Save'}</button>
      {/if}
      <button class="btn close" onclick={() => router.closeSheet()} aria-label="Close"><Icon name="down" size={18} /></button>
    {/snippet}
  </Sheet>
{/if}

<style>
  .pick-say { margin: 4px 2px 8px; font-weight: 600; }
  .list { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 4px 10px; max-height: 46vh; overflow: auto; margin-top: 8px; padding: 2px; }
  .sector { display: flex; align-items: center; gap: 6px; min-height: 36px; padding: 0 6px; border-radius: 8px; cursor: pointer; }
  .sector.on { background: var(--accent-soft); }
  .sector span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .only { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 12px; }
  .close { flex: none; margin-left: auto; }
</style>
