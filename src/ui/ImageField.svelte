<script>
  /* The event's picture box (2026-12-23), in Edit event and the picture
   * sheet: any picture's web address, tried as you type (a moment after you
   * stop), shown 4:3 as the Events card shows it. Not a web address: an
   * error, as SK.events.imageCheck says (Save refuses it). One that does not
   * load: a warning only, it saves anyway and the card shows the type's art
   * until it loads. Empty: the type's art. */
  import { SK } from '../lib/sk.js';
  import EventCover from './EventCover.svelte';

  let { value = $bindable(''), kind = 'other', label = 'Picture (a web address; empty: the type\'s art)' } = $props();

  const check = $derived(SK.events.imageCheck(value));
  /* what the preview tries: the typed address once it has stood still a moment */
  let tried = $state('');
  let status = $state('');           // '' | 'loading' | 'ok' | 'broken'
  $effect(() => {
    const url = check.errors.length ? '' : check.imageUrl;
    if (url === tried) return;
    status = url ? 'loading' : '';
    const t = setTimeout(() => { tried = url; }, url ? 450 : 0);
    return () => clearTimeout(t);
  });
</script>

<div class="field img-field">
  <label for="ev-image">{label}</label>
  <span class="line">
    <input id="ev-image" class="input" bind:value inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false"
      placeholder="https://… a picture from anywhere on the web" />
    {#if value}<button class="btn small" type="button" onclick={() => (value = '')} aria-label="Remove the picture" title="Remove: the type's art">✕</button>{/if}
  </span>
  <div class="preview" aria-hidden="true">
    {#key tried}
      <EventCover url={tried} {kind} onbroken={() => (status = 'broken')} onloaded={() => (status = 'ok')} />
    {/key}
    {#if status === 'loading'}<span class="tag">Trying it…</span>
    {:else if status === 'ok'}<span class="tag ok">Loads</span>
    {:else if !tried}<span class="tag">The type's art</span>{/if}
  </div>
  {#if check.errors.length}<div class="banner bad">{check.errors[0]}</div>
  {:else if status === 'broken'}<div class="banner low">This picture does not load: the link may be wrong, or its site may refuse to show it elsewhere. It saves anyway; until it loads the card shows the type's art.</div>{/if}
  {#each check.warnings as w}<div class="banner low">{w}</div>{/each}
</div>

<style>
  .img-field { display: grid; gap: 6px; }
  .line { display: flex; align-items: center; gap: 8px; }
  .line .input { flex: 1; min-width: 0; }
  .preview { position: relative; aspect-ratio: 4 / 3; width: min(100%, 280px); border-radius: var(--r-card); overflow: hidden; background: var(--softer); }
  .tag { position: absolute; left: 8px; bottom: 8px; padding: 2px 8px; border-radius: 99px; font-size: var(--fs-xs); font-weight: 600;
    background: rgba(0, 0, 0, .6); color: #fff; backdrop-filter: blur(6px); }
  .tag.ok { background: rgba(14, 119, 79, .85); }
</style>
