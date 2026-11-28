<script>
  /* The double-sale alarm on every screen and every sheet: a red strip on
   * top for as long as a sold ticket is still on another active listing
   * (lib/model.js vitalOf). Tap it for the list and Done. While the app is
   * open it also buzzes and sounds, at once and every minute (lib/alarm.js);
   * the PCs push it to ntfy every minute besides. height: what it takes at
   * the top, so the screens and sheets move down under it (App.svelte). */
  import VitalList from './VitalList.svelte';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { ring, unlock, soundReady } from '../lib/alarm.js';

  let { height = $bindable(0) } = $props();

  const vital = $derived(store.view ? store.view.vital : null);
  const groups = $derived(vital ? vital.groups : []);
  /* primitives, so a sync that changes nothing rings nothing */
  const on = $derived(groups.length > 0);
  const keys = $derived(groups.map(g => `${g.key}:${g.items.map(a => a.ticket.id).join(',')}`).join('|'));
  const tickets = $derived(vital ? vital.tickets : 0);
  const where = $derived([...new Set(groups.map(g => (g.market === 'stubhub' ? 'StubHub' : 'viagogo')))].join(' and '));

  let open = $state(false);
  let sound = $state(soundReady());
  let h = $state(0);
  $effect(() => { height = on ? h : 0; });
  $effect(() => { if (!on) open = false; });

  async function letSound() { sound = await unlock(); }

  /* at once, whenever what is at risk changes, every minute, and on coming back to the app */
  $effect(() => {
    if (!on) return;
    void keys;
    const go = () => { if (!document.hidden) ring(); };
    go();
    const every = setInterval(go, 60000);
    document.addEventListener('visibilitychange', go);
    /* the first tap anywhere lets the sound out */
    const tap = () => { letSound(); };
    if (!sound) addEventListener('pointerdown', tap, { capture: true, once: true });
    return () => { clearInterval(every); document.removeEventListener('visibilitychange', go); removeEventListener('pointerdown', tap, { capture: true }); };
  });
</script>

{#if on}
  <div class="vital" bind:offsetHeight={h} role="alert" aria-live="assertive">
    <button class="bar" onclick={() => { letSound(); open = !open; }} aria-expanded={open}>
      <span class="siren" aria-hidden="true">🚨</span>
      <span class="txt">
        <b>DOUBLE SALE RISK</b>
        <small>Take {SK.util.plural(tickets, 'ticket')} off {where} now{sound ? '' : ' · tap to let it sound'}</small>
      </span>
      <span class="fix">{open ? 'Hide' : 'Fix'}</span>
    </button>
  </div>
  {#if open}
    <div class="panel" style:top="{h}px">
      <VitalList {groups} onleave={() => (open = false)} />
    </div>
  {/if}
{/if}

<style>
  .vital {
    position: fixed; top: 0; left: 0; right: 0; z-index: 55;
    padding: var(--safe-t) var(--safe-r) 0 var(--safe-l);
    /* one deep red in both themes: white text stays readable on it */
    background: #c62828; color: #fff;
    box-shadow: 0 2px 14px rgba(0, 0, 0, .25);
    animation: pulse 1.6s ease-in-out infinite;
  }
  .bar {
    display: flex; align-items: center; gap: 10px; width: 100%; max-width: 680px; margin: 0 auto;
    min-height: 52px; padding: 6px 16px; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer;
  }
  .siren { font-size: 22px; }
  .txt { flex: 1; display: grid; line-height: 1.2; min-width: 0; }
  .txt b { font-size: 15px; letter-spacing: .02em; }
  .txt small { font-size: 12.5px; opacity: .95; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .fix {
    flex: none; padding: 6px 14px; border-radius: 99px; background: #fff; color: #c62828;
    font-weight: 750; font-size: 14px;
  }
  .panel {
    position: fixed; left: 0; right: 0; z-index: 55; max-width: 680px; margin: 0 auto;
    max-height: 70dvh; overflow-y: auto; overscroll-behavior: contain;
    padding: 10px 16px 14px; background: var(--panel); color: var(--ink);
    border: 2px solid #c62828; border-top: 0; border-radius: 0 0 14px 14px;
    box-shadow: 0 12px 32px var(--shadow);
  }
  @keyframes pulse { 0%, 100% { background: #c62828; } 50% { background: #8e1b1b; } }
  @media (prefers-reduced-motion: reduce) { .vital { animation: none; } }
</style>
