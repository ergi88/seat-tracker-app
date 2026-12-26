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
      <span class="siren" aria-hidden="true"><span class="ring"></span>!</span>
      <span class="txt">
        <b>DOUBLE SALE RISK</b>
        <small>Take {SK.util.plural(tickets, 'ticket')} off {where} now{sound ? '' : ' · tap to let it sound'}</small>
      </span>
      <span class="fix">{open ? 'Hide' : 'Fix now'}</span>
    </button>
  </div>
  {#if open}
    <div class="panel" style:top="{h}px">
      <VitalList {groups} onleave={() => (open = false)} />
    </div>
  {/if}
{/if}

<style>
  /* critical: the one notice that is never quiet. Deep red in the
   * palette's sand (4.7:1 at its lightest), a live ring, a slow pulse
   * (none with reduced motion) */
  .vital {
    position: fixed; top: 0; left: 0; right: 0; z-index: 55;
    padding: var(--safe-t) var(--safe-r) 0 var(--safe-l);
    background: var(--sev-crit); color: var(--sev-crit-ink);
    border-bottom: 1px solid var(--sev-crit-2);
    animation: pulse 1.6s ease-in-out infinite;
  }
  .bar {
    display: flex; align-items: center; gap: 12px; width: 100%;
    min-height: 52px; padding: 6px 16px; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer;
  }
  @media (min-width: 768px) { .bar { padding: 6px 24px; min-height: 48px; } }
  .siren {
    position: relative; flex: none; width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center;
    background: var(--sev-crit-ink); color: var(--sev-crit); font-weight: 900; font-size: 16px; line-height: 1;
  }
  .ring { position: absolute; inset: -4px; border-radius: 50%; border: 2px solid var(--sev-crit-ink); opacity: 0; animation: ring 1.6s ease-out infinite; }
  .txt { flex: 1; display: grid; line-height: 1.2; min-width: 0; }
  @media (min-width: 768px) { .txt { display: flex; align-items: baseline; gap: 12px; } }
  .txt b { font-size: 15px; letter-spacing: .04em; white-space: nowrap; }
  .txt small { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .fix {
    flex: none; padding: 7px 14px; border-radius: var(--r); background: var(--sev-crit-ink); color: var(--sev-crit);
    font-weight: 800; font-size: 14px;
  }
  .bar:focus-visible { outline: 2px solid var(--sev-crit-ink); outline-offset: -4px; }
  .panel {
    position: fixed; left: 0; right: 0; z-index: 55; max-width: 720px; margin: 0 auto;
    max-height: 70dvh; overflow-y: auto; overscroll-behavior: contain;
    padding: 10px 16px 14px; background: var(--panel); color: var(--ink);
    border: 2px solid var(--sev-crit); border-top: 0; border-radius: 0 0 var(--r-card) var(--r-card);
  }
  @media (min-width: 768px) { .panel { left: auto; right: 24px; width: min(720px, calc(100vw - var(--nav-w) - 48px)); } }
  @keyframes pulse { 0%, 100% { background: var(--sev-crit); } 50% { background: var(--sev-crit-2); } }
  @keyframes ring { 0% { transform: scale(.8); opacity: .9; } 100% { transform: scale(1.5); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .vital, .ring { animation: none; } }
</style>
