<script>
  /* One request, a row of a RequestList, its status as the stripe on the
   * left (as in the extension). Swipe right: done. Swipe left: delete
   * (asks first). Tap: the request's sheet. In a narrow list it takes
   * three lines; in a wide one (container query on the list) its parts
   * line up as the list's columns. */
  import { SK } from '../lib/sk.js';
  import { router } from '../lib/router.svelte.js';
  import { store } from '../lib/store.svelte.js';
  import { setDone } from '../lib/actions.js';

  let { r, showEvent = false } = $props();

  let dx = $state(0);
  let dragging = $state(false);
  let x0 = null, y0 = null, axis = null, moved = false;
  const TRIGGER = 88;

  const statusText = $derived(r.done ? 'DONE' : r.status === 'NOT SCANNED' ? 'NOT SCANNED' : r.status);
  const bought = $derived(!!r.bought && !r.done);
  const freeText = $derived(bought ? 'you have these · not tracked'
    : r.free === null || r.free === undefined ? (r.scanNote || 'no scan yet') : `${r.free} free · ${SK.util.plural(r.options, 'option')}`);
  const profit = $derived(r.profit && r.profit.total !== undefined && r.profit.total !== null ? r.profit : null);

  function down(e) {
    x0 = e.clientX; y0 = e.clientY; axis = null; moved = false;
  }
  function move(e) {
    if (x0 === null) return;
    const ddx = e.clientX - x0, ddy = e.clientY - y0;
    if (!axis && Math.hypot(ddx, ddy) > 8) axis = Math.abs(ddx) > Math.abs(ddy) ? 'x' : 'y';
    if (axis !== 'x') return;
    dragging = true; moved = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const before = Math.abs(dx) >= TRIGGER;
    dx = Math.max(-140, Math.min(140, ddx));
    if (!before && Math.abs(dx) >= TRIGGER) navigator.vibrate?.(10);
  }
  async function up() {
    if (x0 === null) return;
    x0 = null; dragging = false;
    const d = dx;
    dx = 0;
    if (d >= TRIGGER) {
      const { id, num, done: was } = r;
      try {
        await setDone(id, !was);
        store.toast(was ? `#${num} reopened` : `#${num} done`, {
          action: { label: 'Undo', run: () => setDone(id, was).catch(e => store.toast(e.message, { tone: 'bad' })) }
        });
      } catch (e) { store.toast(e.message, { tone: 'bad' }); }
    } else if (d <= -TRIGGER) {
      router.openSheet({ kind: 'deleteRequest', id: r.id });
    }
  }
  function open() {
    if (moved) { moved = false; return; }
    router.openSheet({ kind: 'request', id: r.id });
  }
</script>

<div class="wrap">
  <div class="under left" class:hot={dx >= TRIGGER} style:opacity={dx > 0 ? 1 : 0}>{r.done ? 'Reopen' : 'Done'}</div>
  <div class="under right" class:hot={dx <= -TRIGGER} style:opacity={dx < 0 ? 1 : 0}>Delete</div>
  <button class="card {r.done ? 'none' : r.tone}" class:dragging class:faded={r.done || (r.muffled && !bought)} class:ev={showEvent}
    style:transform="translateX({dx}px)"
    onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onclick={open}>
    <span class="no">#{r.num}</span>
    <span class="code">{r.code}{#if r.priceTag} <small class="muted">{r.priceTag}</small>{/if}</span>
    <span class="qty num">×{r.qty}</span>
    <span class="st"><span class="pill {r.done ? 'none' : r.tone}">{statusText}</span></span>
    <span class="free muted num">{freeText}{!bought && r.preview ? ' · preview' : ''}{!bought && r.pendingGone ? ' · checking' : ''}</span>
    <span class="money">
      {#if r.minProfit && r.minProfit.below}
        <span class="pill bad" title="Its listing's price is under the lowest that keeps your minimum profit">Below min −{SK.profit.pctText(r.minProfit.pct)}</span>
      {/if}
      {#if profit}
        <span class="num profit {profit.total >= 0 ? 'ok' : 'bad'}">{SK.profit.formatLek(profit.total, true)} {SK.profit.winRateText(profit.winRate)}</span>
      {/if}
    </span>
    {#if showEvent}<span class="evt muted">[{r.eventNum}] {r.eventTitle}</span>{/if}
    <span class="cl muted">{#if r.client}👤 {r.client}{/if}</span>
  </button>
</div>

<style>
  .wrap { position: relative; overflow: hidden; }
  .under {
    position: absolute; inset: 0; display: flex; align-items: center; padding: 0 22px;
    font-weight: 700; color: var(--on-fill); transition: background .15s;
  }
  .under.left { background: var(--s-none); justify-content: flex-start; }
  .under.right { background: var(--s-none); justify-content: flex-end; }
  .under.left.hot { background: var(--s-ok); }
  .under.right.hot { background: var(--s-bad); }

  /* narrow: three lines (number, sector, qty … status / free … money / event, client) */
  .card {
    position: relative; display: grid; width: 100%; text-align: left; cursor: pointer; color: var(--ink);
    grid-template-columns: auto auto auto minmax(0, 1fr) auto;
    grid-template-areas: "no code qty . st" "free free free free money" "evt evt evt cl cl";
    align-items: baseline; column-gap: 8px; row-gap: 3px;
    border: 0; background: var(--panel); padding: 11px 14px 11px 18px;
    transition: transform .3s var(--ease), background .15s;
    touch-action: pan-y;
  }
  .card.dragging { transition: none; }
  .card:hover, .card:active { background: var(--hover); }
  .card::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: var(--s-none); }
  .card.ok::before { background: var(--s-ok); }
  .card.low::before { background: var(--s-low); }
  .card.bad::before { background: var(--s-bad); }
  .card.bought::before { background: var(--s-bought); }
  .card.faded > * { opacity: .62; }

  .no { grid-area: no; color: var(--muted); font-weight: 600; font-size: 14px; }
  .code { grid-area: code; font-weight: 750; font-size: var(--fs-lg); white-space: nowrap; min-width: 0; }
  .code small { font-size: 13px; font-weight: 500; }
  .qty { grid-area: qty; font-weight: 600; }
  .st { grid-area: st; justify-self: end; }
  .free { grid-area: free; font-size: 13px; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .money { grid-area: money; display: flex; gap: 8px; align-items: baseline; justify-self: end; white-space: nowrap; font-size: 13px; }
  .profit { font-weight: 700; }
  .evt { grid-area: evt; font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  .cl { grid-area: cl; font-size: 12.5px; justify-self: end; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .cl:empty, .money:empty { display: none; }
  .card:not(.ev) { grid-template-areas: "no code qty . st" "free free free free money" "cl cl cl cl cl"; }
  .card:not(.ev) .cl { justify-self: start; }

  /* a wide list: one line, its columns (the same as RequestList's head) */
  @container reqs (min-width: 720px) {
    .card, .card:not(.ev) {
      grid-template-columns: var(--req-cols);
      grid-template-areas: "no code qty st free evt cl money";
      align-items: center; padding: 9px 14px 9px 18px; min-height: 48px;
    }
    .card:not(.ev) { grid-template-areas: "no code qty st free cl cl money"; }
    .st { justify-self: start; }
    .cl, .card:not(.ev) .cl { justify-self: start; }
    .cl:empty, .money:empty { display: block; }
    .free, .evt, .cl { font-size: 13.5px; }
  }
</style>
