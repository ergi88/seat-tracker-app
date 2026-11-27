<script>
  /* One ticket's status (core/stages.js) as a pill, its badges after it:
   * "No PDF yet" (on sale or sold, the ticket not here yet) and "Take it
   * off" (sold, still on another active listing). */
  import { SK } from '../lib/sk.js';

  let { status, badges = [] } = $props();
  const S = SK.stages;
</script>

<span class="sp"><span class="pill {S.tone(status)}">{S.label(status)}</span>{#each badges as b (b)}<span class="pill badge {b}">{S.BADGES[b] || b}</span>{/each}</span>

<style>
  .sp { display: inline-flex; flex-wrap: wrap; gap: 4px; vertical-align: middle; }
  .badge { background: none; box-shadow: inset 0 0 0 1px currentColor; font-weight: 650; }
  .badge.no_pdf, .badge.not_received { color: var(--low); }
  .badge.take_off { color: var(--bad); }
</style>
