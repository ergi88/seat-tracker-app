<script>
  /* The double-sale alarm, one block per listing to fix (lib/model.js
   * vitalOf: the very list a PC pushes every minute): its tickets, how each
   * sold (or may have), the listing, and Done once you took them off it on
   * its market. Shown in the banner on every screen and on Inventory. */
  import Icon from './Icon.svelte';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { takenOff } from '../lib/actions.js';

  let { groups = [], onleave = null } = $props();
  const T = SK.ticketAlerts;
  const plural = (n, w) => SK.util.plural(n, w);
  let busy = $state('');

  const what = g => (g.items.length === 1 ? 'it' : plural(g.items.length, 'ticket'));
  async function done(g) {
    const where = g.market === 'stubhub' ? 'StubHub' : 'viagogo';
    if (!confirm(`Did you take ${what(g)} off ${T.listingName(g.listing)} on ${where}? Done takes ${g.items.length === 1 ? 'it' : 'them'} off that listing here too, and the alarm stops for ${g.items.length === 1 ? 'it' : 'them'}.`)) return;
    busy = g.key;
    try {
      const n = await takenOff(g.listing.id, g.items.map(a => a.ticket.id));
      store.toast(`${plural(n, 'ticket')} off ${T.listingName(g.listing)}`);
    } catch (e) { store.toast(e.message, { tone: 'bad', ms: 6000 }); }
    finally { busy = ''; }
  }
  function openListing(g) {
    onleave?.();
    router.swapSheet({ kind: 'listing', id: g.listing.id, tab: 'listing' });
  }
</script>

{#each groups as g (g.key)}
  <div class="grp">
    <div class="gh">
      <b>Take {what(g)} off {T.listingName(g.listing)}</b>
      <small>{g.name}{g.at ? ` · ${T.whenText(g.at)}` : ''}{g.listing.status ? ` · ${g.listing.status}` : ''}</small>
    </div>
    <ul>
      {#each g.items as a (a.key)}
        <li><b>{T.seatText(a)}</b> <span class:maybe={a.maybe}>{T.soldText(a)}</span></li>
      {/each}
    </ul>
    <div class="btns">
      {#if g.market === 'viagogo'}
        <a class="btn small" href={SK.util.viagogoUrl(g.listing.id)} target="_blank" rel="noopener"><Icon name="external" size={16} /> viagogo</a>
      {/if}
      <button class="btn small" onclick={() => openListing(g)}>Listing</button>
      <button class="btn small primary grow" onclick={() => done(g)} disabled={!!busy}>{busy === g.key ? 'Saving…' : 'Done: taken off'}</button>
    </div>
  </div>
{/each}

<style>
  .grp { display: grid; gap: 6px; padding: 10px 0; border-top: 1px solid var(--line); }
  .grp:first-child { border-top: 0; padding-top: 2px; }
  .gh { display: grid; gap: 1px; }
  .gh small { color: var(--muted); font-size: 12px; }
  ul { margin: 0; padding: 0 0 0 16px; display: grid; gap: 2px; font-size: 14px; }
  .maybe { color: var(--low); }
  .btns { display: flex; flex-wrap: wrap; gap: 8px; }
  .btns .grow { flex: 1 1 auto; }
</style>
