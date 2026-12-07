<script>
  /* The platform chip (the extension's docs/plans/stubhub.md phase 3, F3):
   * vg for viagogo, SH for StubHub. */
  import { SK } from '../lib/sk.js';
  let { market = 'viagogo' } = $props();
  const sh = $derived(market === 'stubhub');
</script>

<span class="mk" class:sh title={SK.market.marketLabel(market)}>{SK.market.marketChip(market)}</span>

<style>
  .mk { display: inline-block; min-width: 20px; padding: 0 5px; border-radius: 5px; font-size: 11px; font-weight: 750; line-height: 17px; text-align: center; vertical-align: 1px;
    background: color-mix(in srgb, #3f8f2a 18%, transparent); color: #2f6b1d; }
  .mk.sh { background: color-mix(in srgb, #5b3cc4 18%, transparent); color: #4b2fa6; }
  :global(:root[data-theme="dark"]) .mk { color: #8fd277; }
  :global(:root[data-theme="dark"]) .mk.sh { color: #b7a6f5; }
  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme="light"])) .mk { color: #8fd277; }
    :global(:root:not([data-theme="light"])) .mk.sh { color: #b7a6f5; }
  }
</style>
