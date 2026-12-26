<script>
  /* The Notes button (the extension's docs/plans/whats-new-and-notes.md §6):
   * bottom right on every page, above the tab bar, with the count of open
   * notes assigned to you. App.svelte hides it under a sheet and on the map. */
  import Icon from './Icon.svelte';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';

  let { tabbar = true } = $props();
  const count = $derived(store.view ? store.view.notesMine : 0);
</script>

<button class="notes-fab" class:low={!tabbar} type="button" aria-label={count ? `Notes, ${count} assigned to you` : 'Notes'}
  title="Notes: bugs, issues, ideas and your own notes" onclick={() => router.openSheet({ kind: 'notes', page: location.hash || '#/' })}>
  <Icon name="edit" size={22} />
  {#if count}<span class="count">{count > 99 ? '99+' : count}</span>{/if}
</button>

<style>
  .notes-fab {
    position: fixed; z-index: 25; right: calc(14px + var(--safe-r));
    bottom: calc(var(--tabbar-h) + var(--safe-b) + 14px);
    width: 52px; height: 52px; border-radius: 50%; border: 0;
    display: grid; place-items: center;
    background: var(--accent); color: #fff; border: 2px solid var(--bg);
  }
  /* tablets and up: Notes is in the sidebar */
  @media (min-width: 768px) { .notes-fab { display: none; } }
  .notes-fab.low { bottom: calc(var(--safe-b) + 14px); }
  .notes-fab:active { transform: scale(.96); }
  .count {
    position: absolute; top: -3px; right: -3px; min-width: 22px; height: 22px; padding: 0 5px; border-radius: 11px;
    background: var(--bad); color: #fff; border: 2px solid var(--bg); font-size: 12px; font-weight: 700; line-height: 18px; text-align: center;
  }
</style>
