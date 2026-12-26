<script>
  /* What's new (the extension's docs/plans/whats-new-and-notes.md §5): every
   * version of the app and the extension, newest first: what changed, where,
   * who made it, and the bugs from Notes fixed in it. */
  import Page from '../ui/Page.svelte';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { markSeen } from '../lib/whatsnew.js';

  const W = SK.whatsnew;
  let which = $state('all');
  const list = $derived(W.filter(store.view ? store.view.whatsNew : [], which));
  markSeen();
</script>

<Page title="What's new" back={() => router.back('#/settings')} refresh={false} wide>
  <!-- text keeps a readable width; on a wide page each version's name sits left of its notes -->
  <div class="wn">
  <div class="filters">
    {#each [['all', 'All'], ['app', 'App'], ['extension', 'Extension']] as [key, label] (key)}
      <button type="button" class="fchip" class:on={which === key} onclick={() => (which = key)}>{label}</button>
    {/each}
  </div>
  {#each list as e (e.product + e.version)}
    <section class="entry">
      <h3>{W.heading(e)}</h3>
      <ul>
        {#each e.items as it, i (i)}
          <li><span class="pill accent where">{W.whereLabel(it.where)}</span>{it.text}{#if it.by}<span class="muted">{` · by ${it.by}`}</span>{/if}</li>
        {/each}
      </ul>
      {#if e.fixed.length}
        <p class="muted small">Fixed from Notes: {e.fixed.map(n => n.text + (n.by ? ` (${n.by})` : '')).join(' · ')}</p>
      {/if}
    </section>
  {:else}
    <p class="muted small">No version here yet.</p>
  {/each}
  </div>
</Page>

<style>
  .filters { display: flex; gap: 6px; margin: 4px 0 12px; }
  .fchip { border: 1px solid var(--line); background: var(--bg); color: inherit; border-radius: 999px; padding: 4px 11px; font-size: 13px; }
  .fchip.on { background: var(--accent-soft); border-color: var(--accent); color: var(--accent); font-weight: 600; }
  .entry { border-top: 1px solid var(--line); padding: 10px 0; }
  .entry h3 { margin: 0 0 6px; font-size: 16px; }
  .entry ul { margin: 0; padding-left: 18px; line-height: 1.5; }
  .where { margin-right: 6px; font-size: 11px; }
  .wn { max-width: 1080px; margin: 0 auto; }
  @container page (min-width: 860px) {
    .entry { display: grid; grid-template-columns: 220px minmax(0, 760px); column-gap: 32px; padding: 16px 0; }
    .entry h3 { grid-row: 1 / span 2; margin: 2px 0 0; font-size: 15px; }
    .entry > :global(*) { grid-column: 2; }
    .entry > h3 { grid-column: 1; }
    .entry p { margin: 8px 0 0; }
  }
</style>
