<script>
  /* Whose it is (selling for someone else, SK.whose; the extension's
   * docs/plans/selling-for-others.md): yours, a teammate's, or someone's
   * outside the team (a name; the names typed before are offered). On a
   * ticket of a lot that is someone else's: "As its lot", or "Mine" (yours
   * whatever the lot says). Picking calls onpick(who): null | 'mine' |
   * { user } | { name }; a name waits for Save. */
  import { untrack } from 'svelte';
  import { SK } from '../lib/sk.js';

  let { who = null, label = 'Whose', team = [], names = [], lotWho = null, ticket = false, disabled = false, onpick } = $props();
  const W = SK.whose;
  const choiceOf = w => (w === 'mine' ? 'mine' : !w ? '' : w.user ? 'u:' + w.user : 'name');
  const nameOf = w => (w && w !== 'mine' && w.name ? w.name : '');
  // svelte-ignore state_referenced_locally
  let choice = $state(choiceOf(who));
  // svelte-ignore state_referenced_locally
  let typed = $state(nameOf(who));
  /* the mark saved changed (here or on another device): show it */
  const whoKey = $derived(who === 'mine' ? 'mine' : W.keyOf(who));
  $effect(() => { void whoKey; untrack(() => { choice = choiceOf(who); typed = nameOf(who); }); });

  const names0 = $derived(Object.fromEntries(team.map(t => [t.userId, t.name])));
  const mates = $derived(team.filter(t => !t.me));
  const gone = $derived(!!(who && who !== 'mine' && who.user && !team.some(t => t.userId === who.user)));
  const listId = 'whose-' + Math.random().toString(36).slice(2, 9);

  function pick(c) {
    choice = c;
    if (c === 'name') return;                       // waits for a name and Save
    onpick?.(c === 'mine' ? 'mine' : c.startsWith('u:') ? { user: c.slice(2) } : null);
  }
  const canSave = $derived(!disabled && !!W.cleanName(typed) && !(who && who !== 'mine' && who.name && W.same(who, { name: typed }) && W.cleanName(typed) === who.name));
  const saveName = () => { const n = W.cleanName(typed); if (n) onpick?.({ name: n }); };
</script>

<label class="field"><span>{label}</span>
  <select class="input" value={choice} {disabled} onchange={e => pick(e.currentTarget.value)}>
    {#if ticket && lotWho}
      <option value="">As its lot ({W.labelOf(lotWho, names0)}'s)</option>
      <option value="mine">Mine</option>
    {:else}
      <option value="">Mine</option>
    {/if}
    {#each mates as t (t.userId)}<option value={'u:' + t.userId}>{t.name}'s</option>{/each}
    {#if gone}<option value={'u:' + who.user}>A former teammate's</option>{/if}
    <option value="name">Someone else's (outside the team)…</option>
  </select></label>
{#if choice === 'name'}
  <div class="name">
    <input class="input" list={listId} bind:value={typed} maxlength={W.NAME_MAX} autocomplete="off" placeholder="Their name" {disabled}
      onkeydown={e => { if (e.key === 'Enter' && canSave) saveName(); }} />
    <datalist id={listId}>{#each names as n (n)}<option value={n}></option>{/each}</datalist>
    <button class="btn small primary" onclick={saveName} disabled={!canSave}>Save</button>
  </div>
{/if}

<style>
  .name { display: flex; gap: 8px; align-items: center; margin-top: 6px; }
  .name .input { flex: 1; min-width: 0; }
  .name .btn { flex: none; }
</style>
