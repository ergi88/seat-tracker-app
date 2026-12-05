<script>
  /* Bought on (plan 2.6, 8.2): where a lot was bought. A seller of the list
   * (SK.events.SELLERS), or Other with its name typed; '' = not said. The
   * value is what the database keeps (purchases.bought_from). */
  import { SK } from '../lib/sk.js';

  let { value = $bindable('') } = $props();
  const E = SK.events;
  // svelte-ignore state_referenced_locally
  const c0 = E.sellerChoice(value);
  let choice = $state(c0.choice);
  let typed = $state(c0.typed);
  const set = () => { value = E.sellerValue(choice, typed); };
</script>

<label class="field"><span>Bought on</span>
  <select class="input" value={choice} onchange={e => { choice = e.currentTarget.value; set(); }}>
    <option value="">Not said</option>
    {#each E.SELLERS as s (s.key)}<option value={s.key}>{s.label}</option>{/each}
  </select></label>
{#if choice === 'other'}
  <label class="field"><span>Seller</span>
    <input class="input" value={typed} oninput={e => { typed = e.currentTarget.value; set(); }} maxlength="60" autocomplete="off" placeholder="the seller's name" /></label>
{/if}
