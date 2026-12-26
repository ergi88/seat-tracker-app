<script>
  /* The event's picture alone (2026-12-23): the picture button on an Events
   * card and on the event's page. Anyone on the team sets it, on both kinds
   * of event (actions.js setEventImage); Edit event has the same box. */
  import Sheet from '../ui/Sheet.svelte';
  import ImageField from '../ui/ImageField.svelte';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { setEventImage } from '../lib/actions.js';

  let { eventKey = null } = $props();
  const ev = $derived(eventKey && store.view ? store.view.events.find(e => e.key === eventKey) || null : null);
  // svelte-ignore state_referenced_locally
  let url = $state(ev ? ev.imageUrl : '');
  let busy = $state(false);
  const bad = $derived(SK.events.imageCheck(url).errors.length > 0);
  const same = $derived(!!ev && url.trim() === (ev.imageUrl || ''));

  async function save() {
    busy = true;
    try {
      const out = await setEventImage(eventKey, url);
      store.toast(out.event.imageUrl ? `Picture saved on #${ev.num}` : `#${ev.num} shows its type's art again`);
      router.closeSheet();
    } catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { busy = false; }
  }
</script>

{#if ev}
  <Sheet title={`Picture · #${ev.num} ${ev.info.name}`}>
    <div class="img-sheet">
      <ImageField bind:value={url} kind={ev.kind} label="Picture's web address (empty: the type's art)" />
      <p class="muted small">Copy a picture's address from anywhere on the web (right-click it, Copy image address). The app shows it from there; nothing is copied.</p>
      <div class="actions">
        <button class="btn" type="button" onclick={() => router.closeSheet()} disabled={busy}>Cancel</button>
        <button class="btn primary grow" type="button" onclick={save} disabled={busy || bad || same}>{busy ? 'Saving…' : url.trim() ? 'Save picture' : 'Use the type\'s art'}</button>
      </div>
    </div>
  </Sheet>
{/if}

<style>
  .img-sheet { display: grid; gap: 12px; }
  .img-sheet p { margin: 0; }
  .actions { display: flex; gap: 8px; }
  .actions .grow { flex: 1; }
</style>
