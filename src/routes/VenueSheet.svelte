<script>
  /* New venue and Edit venue, every field: the sections editor and the
   * drawn map too (ui/VenueForm.svelte). Delete only while no event is at
   * it (the database refuses too). */
  import Sheet from '../ui/Sheet.svelte';
  import Icon from '../ui/Icon.svelte';
  import VenueForm from '../ui/VenueForm.svelte';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { deleteVenue } from '../lib/actions.js';
  import { plural } from '../lib/fmt.js';

  let { id = null } = $props();
  const v = $derived(id && store.mirror ? (store.mirror.venues || {})[id] || null : null);
  const at = $derived(v && store.view ? store.view.events.filter(e => e.venueId === v.id) : []);
  let busy = $state(false);

  async function remove() {
    if (!confirm(`Delete ${v.name}?`)) return;
    busy = true;
    try { await deleteVenue(v.id); store.toast(`${v.name} deleted`); router.closeSheet(); }
    catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { busy = false; }
  }
</script>

{#if store.view && (!id || v)}
  <Sheet title={v ? SK.events.venueLabel(v) : 'New venue'}>
    {#if v}
      <p class="muted small">{at.length ? `${plural(at.length, 'event')} here: ${at.slice(0, 4).map(e => `#${e.num} ${e.info.name}`).join(', ')}${at.length > 4 ? ` +${at.length - 4}` : ''}.` : 'No event is at this venue.'}</p>
    {/if}
    <VenueForm venue={v} full onsaved={() => router.closeSheet()} />
    {#snippet footer()}
      {#if v}<button class="btn danger" onclick={remove} disabled={busy || at.length > 0} aria-label="Delete venue"
        title={at.length ? 'Move its events to another venue first' : 'Delete venue'}><Icon name="trash" size={18} /></button>{/if}
      <button class="btn close" onclick={() => router.closeSheet()} aria-label="Close"><Icon name="down" size={18} /></button>
    {/snippet}
  </Sheet>
{/if}

<style>
  .close { flex: none; margin-left: auto; }
</style>
