<script>
  /* A sheet, opened the way the window suits (lib/media.svelte.js):
   *   phones: a bottom sheet. It slides up; drag the handle (or the
   *     header) down to close, or tap the dimmed page;
   *   tablets and up: a panel on the right over the page, or a dialog in
   *     the middle for the sheets that ask one thing (DIALOGS);
   *   from 1280px: the panel sits beside the page (App.svelte makes room),
   *     so the list it was opened from stays in view and usable.
   * Always: Esc closes, the phone's back gesture closes (the router put a
   * history entry under it), focus comes back to where it was. Over the
   * page (not docked), Tab stays inside the sheet. */
  import { onMount } from 'svelte';
  import Icon from './Icon.svelte';
  import { router } from '../lib/router.svelte.js';
  import { sheetMode } from '../lib/media.svelte.js';

  /* head: a strip under the title that never scrolls away (links, quick actions) */
  /* label: the dialog's name when the sheet draws its own heading instead of a title */
  /* fixed: always the full height, so switching tabs inside it never makes it jump */
  let { title = '', label = '', fixed = false, head, children, footer } = $props();

  const mode = $derived(sheetMode(router.sheet ? router.sheet.kind : ''));
  const modal = $derived(mode !== 'dock');

  let panel = $state();
  let dy = $state(0);
  let dragging = $state(false);
  let shown = $state(false);
  let start = null, lastY = 0, lastT = 0, speed = 0;
  /* After a finger tap the phone also sends a click to the same spot. When
   * that tap opened this sheet, the click lands on the scrim and would close
   * it straight away: the scrim ignores taps for a moment after opening. */
  const openedAt = performance.now();
  function scrimTap() { if (performance.now() - openedAt > 400) router.closeSheet(); }

  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  onMount(() => {
    requestAnimationFrame(() => { shown = true; });
    const onKey = e => {
      if (e.key === 'Escape') { router.closeSheet(); return; }
      /* over the page, Tab cycles inside the sheet */
      if (e.key === 'Tab' && modal && panel) {
        const all = [...panel.querySelectorAll(FOCUSABLE)].filter(x => x.offsetParent !== null);
        if (!all.length) return;
        const first = all[0], last = all[all.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    addEventListener('keydown', onKey);
    const prev = document.activeElement;
    panel?.focus({ preventScroll: true });
    return () => { removeEventListener('keydown', onKey); prev?.focus?.({ preventScroll: true }); };
  });

  function down(e) {
    if (mode !== 'bottom') return;
    if (e.button !== undefined && e.button !== 0) return;
    start = e.clientY; lastY = e.clientY; lastT = performance.now(); speed = 0;
    dragging = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }
  function move(e) {
    if (start === null) return;
    const now = performance.now();
    speed = (e.clientY - lastY) / Math.max(1, now - lastT);
    lastY = e.clientY; lastT = now;
    dy = Math.max(0, e.clientY - start);
  }
  function up() {
    if (start === null) return;
    start = null; dragging = false;
    const h = panel ? panel.offsetHeight : 600;
    if (dy > h * 0.3 || speed > 0.7) router.closeSheet();
    else dy = 0;
  }
  const transform = $derived(mode === 'bottom' ? (shown ? `translateY(${dy}px)` : 'translateY(100%)') : null);
</script>

{#if mode !== 'dock'}<div class="scrim" class:shown onclick={scrimTap} role="presentation"></div>{/if}
<div class="sheet {mode}" class:shown class:dragging class:fixed bind:this={panel} tabindex="-1" role="dialog" aria-modal={modal} aria-label={label || title}
  style:transform>
  <!-- dragging is a shortcut; Esc, the scrim, Back and the close button close the sheet too -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="grab" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>
    <span class="handle"></span>
    {#if title}<div class="head">{title}</div>{/if}
    <button class="icon-btn x" type="button" onclick={() => router.closeSheet()} aria-label="Close"><Icon name="close" size={20} /></button>
  </div>
  {#if head}<div class="strip">{@render head()}</div>{/if}
  <div class="body">{@render children?.()}</div>
  {#if footer}<div class="foot">{@render footer()}</div>{/if}
</div>

<style>
  .scrim {
    position: fixed; inset: 0; z-index: 40; background: var(--scrim);
    opacity: 0; transition: opacity .28s var(--ease);
  }
  .scrim.shown { opacity: 1; }
  .sheet {
    position: fixed; z-index: 41;
    display: flex; flex-direction: column;
    /* the page's own ground: what is in a sheet sits in boxes, as on a page */
    background: var(--bg); outline: none; border: 1px solid var(--line);
  }
  .sheet.dragging { transition: none; }
  .grab { position: relative; flex: none; }
  .handle { display: block; }
  .head { font-size: var(--fs-lg); font-weight: 700; }
  .x { display: none; color: var(--muted); }
  .x:hover { color: var(--ink); }
  .strip { flex: none; padding: 2px 16px 10px; border-bottom: 1px solid var(--line); }
  .body { overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; padding: 12px 16px 16px; }
  .foot { flex: none; padding: 10px 16px 12px; border-top: 1px solid var(--line); display: flex; gap: 10px; }

  /* phones: from the bottom */
  .bottom {
    left: 0; right: 0; bottom: 0; max-height: calc(100dvh - var(--safe-t) - 24px);
    border-width: 1px 0 0; border-radius: var(--r-sheet) var(--r-sheet) 0 0;
    transition: transform .34s var(--ease);
    padding-bottom: var(--safe-b);
  }
  .bottom.fixed { height: calc(100dvh - var(--safe-t) - 24px); }
  .bottom .grab { touch-action: none; cursor: grab; padding: 8px 16px 4px; }
  .bottom .handle { width: 38px; height: 5px; border-radius: 3px; background: var(--softer); margin: 0 auto 8px; }
  .bottom .head { text-align: center; padding-bottom: 6px; }

  /* tablets and up: a header with the title and Close */
  .panel, .dock, .dialog { transition: transform .26s var(--ease), opacity .2s; }
  .panel .handle, .dock .handle, .dialog .handle { display: none; }
  .panel .grab, .dock .grab, .dialog .grab {
    display: flex; align-items: center; gap: 8px; min-height: 56px; padding: 0 8px 0 20px; border-bottom: 1px solid var(--line);
  }
  .panel .head, .dock .head, .dialog .head { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .panel .x, .dock .x, .dialog .x { display: inline-grid; margin-left: auto; }
  .panel .body, .dock .body, .dialog .body { padding: 16px 20px 20px; }
  .panel .strip, .dock .strip, .dialog .strip { padding: 10px 20px; }
  .panel .foot, .dock .foot, .dialog .foot { padding: 12px 20px; }

  /* a panel on the right */
  .panel, .dock {
    top: var(--safe-t); right: 0; bottom: 0; width: min(560px, 92vw);
    border-width: 0 0 0 1px; transform: translateX(100%);
  }
  .panel.shown, .dock.shown { transform: none; }
  .fixed .body { flex: 1 1 auto; min-height: 0; }
  .panel .body, .dock .body { flex: 1 1 auto; }
  /* docked beside the page: as wide as the room App.svelte keeps for it */
  .dock { width: var(--dock-w); z-index: 30; }

  /* a dialog in the middle */
  .dialog {
    top: 50%; left: 50%; width: min(560px, calc(100vw - 48px)); max-height: min(86dvh, 820px);
    border-radius: var(--r-sheet); opacity: 0; transform: translate(-50%, -48%) scale(.98);
  }
  .dialog.shown { opacity: 1; transform: translate(-50%, -50%); }
  .dialog.fixed { height: min(86dvh, 820px); }
</style>
