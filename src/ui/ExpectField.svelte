<script>
  /* Expected payout (the extension's docs/plans/lot-review.md LR1–LR4): what
   * you expect the whole lot to pay out, in the lot's currency, typed after
   * Spent. Optional. The line under it says what that comes to: in lek at
   * the rate of the day it was bought (LR3), the profit against Spent, per
   * ticket and the times its cost. Locked once a ticket of the lot is sold:
   * the parent shows it as text then (LR4).
   *
   *   value     the amount typed ('' = none; bindable)
   *   currency  the lot's currency (its picker)
   *   qty       tickets in the lot
   *   costL     its Spent in lek (typed, or auto), or null
   *   day       'YYYY-MM-DD': the day it was bought (its rate) */
  import { decimal } from '../lib/decimal.js';
  import { store } from '../lib/store.svelte.js';
  import { lekOn } from '../lib/model.js';
  import { lek, money } from '../lib/fmt.js';

  let { value = $bindable(''), currency = 'ALL', qty = 1, costL = null, day = '' } = $props();

  const n = $derived(Number(value) > 0 ? Number(value) : null);
  const inL = $derived(n === null ? null : currency === 'ALL' ? n : lekOn(store.mirror, n, currency, day));
  const line = $derived.by(() => {
    if (n === null) return 'What you would be happy to get for the whole lot, after viagogo\'s fee. Optional; the lot review judges it against this.';
    const parts = [];
    if (currency !== 'ALL') parts.push(inL === null ? `no ${currency} rate saved for that day` : `≈ ${lek(inL)}`);
    if (inL !== null && Number(costL) > 0) parts.push(`${lek(inL - Number(costL), true)} profit`);
    const q = Math.max(1, Number(qty) || 1);
    if (q > 1) parts.push(`${money(n / q, currency)} per ticket`);
    if (inL !== null && Number(costL) > 0) parts.push(`×${(inL / Number(costL)).toFixed(1)} cost`);
    return parts.join(' · ');
  });
</script>

<div class="expect">
  <label class="field"><span>Expected payout · all {Math.max(1, Number(qty) || 1)} ticket{Math.max(1, Number(qty) || 1) === 1 ? '' : 's'} ({currency})</span>
    <input class="input num" type="text" inputmode="decimal" use:decimal bind:value placeholder="—" aria-describedby="expect-line" /></label>
  <small id="expect-line" class="note" class:set={n !== null}>{line}</small>
</div>

<style>
  .expect { display: grid; gap: 4px; margin: 0 0 12px; }
  .note { font-size: 12.5px; color: var(--muted); }
  .note.set { color: var(--ink); font-weight: 600; }
</style>
