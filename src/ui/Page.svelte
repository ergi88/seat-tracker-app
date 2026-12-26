<script>
  /* One screen. Phones: a large title that folds into the bar as you
   * scroll (iOS style), optional back button and actions, and pull to
   * refresh. Tablets and up: a toolbar on top (back, title, subtitle,
   * actions) and the page under it. wide: the page uses the window's
   * width (it lays itself out in columns); without it, a reading width. */
  import Icon from './Icon.svelte';
  import PcStatus from './PcStatus.svelte';
  import { store } from '../lib/store.svelte.js';

  let { title, subtitle = '', back = null, actions, aside, children, refresh = true, wide = false } = $props();

  let scroller = $state();
  let folded = $state(false);
  let pull = $state(0);
  let spinning = $state(false);
  let startY = null;
  let buzzed = false;
  const THRESHOLD = 70;

  function onScroll() { folded = scroller.scrollTop > 34; }

  function onTouchStart(e) {
    if (!refresh || scroller.scrollTop > 0 || spinning) return;
    startY = e.touches[0].clientY;
  }
  function onTouchMove(e) {
    if (startY === null) return;
    const dy = e.touches[0].clientY - startY;
    if (dy <= 0) { pull = 0; return; }
    pull = Math.min(110, dy * 0.5);
    if (pull >= THRESHOLD && !buzzed) { buzzed = true; navigator.vibrate?.(8); }
  }
  async function onTouchEnd() {
    if (startY === null) return;
    startY = null;
    buzzed = false;
    if (pull >= THRESHOLD) {
      spinning = true;
      pull = THRESHOLD * 0.7;
      try {
        const ok = await store.syncFull();
        store.toast(ok ? 'Up to date' : `Not synced: ${store.sync.error}`, { tone: ok ? '' : 'bad', ms: 1600 });
      } finally { spinning = false; pull = 0; }
    } else pull = 0;
  }
</script>

<div class="page" class:wide>
  <header class="bar" class:folded>
    <div class="bar-side">
      {#if back}
        <button class="icon-btn" onclick={back} aria-label="Back"><Icon name="back" /></button>
      {/if}
      <span class="phone-only"><PcStatus compact={!!back} /></span>
    </div>
    <div class="bar-title phone-only" aria-hidden={!folded}>{title}</div>
    <div class="dhead wide-only">
      <div class="dt"><h1>{title}</h1>{#if subtitle}<span class="muted small">{subtitle}</span>{/if}</div>
      {@render aside?.()}
    </div>
    <div class="bar-side right">{@render actions?.()}</div>
  </header>

  <!-- the touch handlers are pull-to-refresh, a gesture on top of normal scrolling -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="scroll" bind:this={scroller} onscroll={onScroll}
    ontouchstart={onTouchStart} ontouchmove={onTouchMove} ontouchend={onTouchEnd} ontouchcancel={onTouchEnd}>
    <!-- room under the bar, as an element rather than padding: browsers differ on whether
         padding counts for something sticky inside, and this way it never does -->
    <div class="under-bar phone-only" aria-hidden="true"></div>
    {#if refresh}
      <div class="ptr" style:height="{pull}px" class:spinning>
        <span style:transform="rotate({pull * 4}deg)" style:opacity={Math.min(1, pull / THRESHOLD)}><Icon name="refresh" size={20} /></span>
      </div>
    {/if}
    <div class="large phone-only">
      {#if aside}
        <!-- something small beside the big title, e.g. Now's counts -->
        <div class="title-row"><h1>{title}</h1>{@render aside()}</div>
      {:else}
        <h1>{title}</h1>
      {/if}
      {#if subtitle}<p class="muted small">{subtitle}</p>{/if}
    </div>
    <main class="content" id="main" tabindex="-1">{@render children?.()}</main>
  </div>
</div>

<style>
  .page { position: absolute; inset: 0; display: flex; flex-direction: column; }
  .bar {
    position: absolute; top: 0; left: 0; right: 0; z-index: 5;
    display: grid; grid-template-columns: 1fr auto 1fr; align-items: center;
    padding: var(--safe-t) calc(4px + var(--safe-r)) 0 calc(4px + var(--safe-l));
    height: calc(48px + var(--safe-t));
    background: transparent; border-bottom: 1px solid transparent;
    transition: background .2s, border-color .2s;
  }
  .bar.folded {
    background: var(--bar); border-color: var(--line);
    -webkit-backdrop-filter: saturate(160%) blur(18px); backdrop-filter: saturate(160%) blur(18px);
  }
  .bar-side { display: flex; align-items: center; gap: 6px; }
  .bar-side.right { justify-content: flex-end; }
  .bar-title {
    font-weight: 650; font-size: 17px; opacity: 0; transform: translateY(6px);
    transition: opacity .2s, transform .2s; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 56vw;
  }
  .folded .bar-title { opacity: 1; transform: none; }

  .scroll {
    flex: 1; overflow-y: auto; overflow-x: hidden; overscroll-behavior-y: contain; -webkit-overflow-scrolling: touch;
    /* phones: room for the tab bar and the Notes button over the last row */
    padding-bottom: calc(var(--tabbar-h) + var(--safe-b) + 84px);
  }
  .under-bar { height: calc(48px + var(--safe-t)); flex: none; }
  .large, .content {
    max-width: 760px; margin: 0 auto;
    padding-left: calc(var(--gutter) + var(--safe-l)); padding-right: calc(var(--gutter) + var(--safe-r));
  }
  .content { display: block; min-width: 0; outline: none; padding-top: 14px; container: page / inline-size; }
  .large h1 { margin: 2px 0 0; font-size: var(--fs-2xl); line-height: 1.15; font-weight: 750; letter-spacing: -.02em; }
  .large p { margin: 4px 0 0; }
  .title-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }

  .ptr { display: grid; place-items: center; overflow: hidden; color: var(--muted); transition: height .2s var(--ease); }
  .ptr.spinning span { animation: spin .8s linear infinite; opacity: 1 !important; }
  @keyframes spin { to { transform: rotate(360deg); } }

  /* tablets and up: a toolbar, then the page */
  @media (min-width: 768px) {
    .bar, .bar.folded {
      position: relative; flex: none; height: calc(64px + var(--safe-t)); padding: var(--safe-t) calc(var(--gutter) + var(--safe-r)) 0 calc(var(--gutter) - 8px);
      grid-template-columns: auto minmax(0, 1fr) auto; gap: 12px;
      background: var(--bg); border-bottom: 1px solid var(--line); -webkit-backdrop-filter: none; backdrop-filter: none;
    }
    .bar:not(:has(.icon-btn)) { padding-left: var(--gutter); }
    .dhead { display: flex; align-items: center; gap: 16px; min-width: 0; }
    .dt { display: flex; align-items: baseline; gap: 12px; min-width: 0; }
    .dt h1 { margin: 0; font-size: var(--fs-xl); font-weight: 750; letter-spacing: -.015em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .dt span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .bar-side.right { gap: 8px; }
    .scroll { padding-bottom: 40px; }
    .content { padding-top: 20px; }
    .wide .content { max-width: 1800px; }
  }
</style>
