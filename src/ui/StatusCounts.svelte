<script>
  /* How many tickets stand at each status, in the stages' order
   * (core/stages.js), then the badges. With `to`, each one opens the
   * Tickets list on that status (to(stage) -> a link). */
  import { SK } from '../lib/sk.js';

  let { counts = {}, badges = {}, to = null } = $props();
  const S = SK.stages;
  const shown = $derived(S.KEYS.filter(k => counts[k] > 0));
</script>

{#if shown.length}
  <span class="sc num">
    {#each shown as k (k)}
      {#if to}<a class="pill {S.tone(k)}" href={to(k)}>{counts[k]} {S.label(k).toLowerCase()}</a>
      {:else}<span class="pill {S.tone(k)}">{counts[k]} {S.label(k).toLowerCase()}</span>{/if}
    {/each}
    {#each Object.keys(S.BADGES).filter(b => badges[b] > 0) as b (b)}
      <span class="pill badge {b}">{badges[b]} · {S.BADGES[b]}</span>
    {/each}
  </span>
{/if}

<style>
  .sc { display: flex; flex-wrap: wrap; gap: 4px; }
  a.pill { text-decoration: none; }
  .badge { background: none; box-shadow: inset 0 0 0 1px currentColor; font-weight: 650; }
  .badge.no_pdf, .badge.not_received { color: var(--low); }
  .badge.take_off { color: var(--bad); }
</style>
