<script>
  /* New event and Edit event (both kinds): the form is ui/EventForm.svelte.
   * A new event opens its page once made; an edited one goes back to it.
   * Make this an event (phase 2): from, the viagogo event to fill it from;
   * purchases, the group's own lots to move onto it. */
  import Sheet from '../ui/Sheet.svelte';
  import Icon from '../ui/Icon.svelte';
  import EventForm from '../ui/EventForm.svelte';
  import { store } from '../lib/store.svelte.js';
  import { router, href } from '../lib/router.svelte.js';

  let { eventKey = null, from = null, purchases = [] } = $props();
  const ev = $derived(eventKey && store.view ? store.view.events.find(e => e.key === eventKey) || null : null);

  function saved(e) {
    if (eventKey) { router.closeSheet(); return; }
    router.closeSheet({ all: true });
    setTimeout(() => router.go(href.event(e.key)), 320);
  }
</script>

{#if store.view && (!eventKey || ev)}
  <Sheet title={ev ? `Edit event #${ev.num}` : from ? 'Make this an event' : 'New event'}>
    <EventForm event={ev} {from} {purchases} onsaved={saved} />
    {#snippet footer()}
      <button class="btn close" onclick={() => router.closeSheet()} aria-label="Close"><Icon name="down" size={18} /></button>
    {/snippet}
  </Sheet>
{/if}

<style>
  .close { flex: none; margin-left: auto; }
</style>
