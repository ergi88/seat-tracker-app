<script>
  /* Now: what needs you, at a glance. Key numbers on top (open requests,
   * what needs attention, tickets at risk of selling twice, sales in the
   * last two days), then the requests that need attention and your events.
   * The secondary lists (not scanned lately, just sold) sit in a side
   * column on wide screens and fold up on phones. */
  import Page from '../ui/Page.svelte';
  import Icon from '../ui/Icon.svelte';
  import RequestList from '../ui/RequestList.svelte';
  import Banners from '../ui/Banners.svelte';
  import DateTile from '../ui/DateTile.svelte';
  import LastSales from '../ui/LastSales.svelte';
  import { store } from '../lib/store.svelte.js';
  import { router, href } from '../lib/router.svelte.js';
  import { freshness, clock, ago, fromToday } from '../lib/fmt.js';
  import { setPinned } from '../lib/actions.js';
  import { media } from '../lib/media.svelte.js';
  import { SK } from '../lib/sk.js';

  const v = $derived(store.view);
  const muted = $derived(v && v.snoozeUntil > Date.now());
  const byEvent = $derived.by(() => {
    if (!v) return [];
    /* an open request of yours, or a Features box of yours ticked; none that
     * is over (its day is before today): the Events page still lists those */
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const gone = e => e.over || (e.time !== null && e.time < today.getTime());
    const list = v.events.filter(e => (e.open > 0 || e.yours) && !e.archived && !gone(e));
    /* the ones you pinned first, each part still nearest first */
    return list.filter(e => e.onTop).concat(list.filter(e => !e.onTop));
  });
  /* pin or unpin an event to the top of this list (for you only, on every device) */
  async function togglePin(e) {
    try {
      await setPinned(e.key, !e.onTop);
    } catch (err) { store.toast(err.message, { tone: 'bad' }); }
  }
  /* how your open requests stand, per event, and how many you have bought: the only numbers a card shows */
  const ZERO = { ok: 0, low: 0, bad: 0, none: 0, bought: 0 };
  const counts = $derived.by(() => {
    const out = {};
    for (const r of v ? v.open.concat(v.requests.filter(x => x.bought && !x.done)) : []) {
      const c = out[r.eventKey] || (out[r.eventKey] = Object.assign({}, ZERO));
      c[r.tone]++;
    }
    return out;
  });
  /* what viagogo's "just sold" toast showed in the last two days, any event */
  const RECENT_MS = 48 * 3600 * 1000;
  const justSold = $derived(v ? (v.lastSales || []).filter(s => Date.now() - s.firstSeen < RECENT_MS) : []);
  const soldTickets = $derived(justSold.reduce((n, x) => n + (Number(x.tickets) || 0), 0));
  const atRisk = $derived(v && v.vital ? v.vital.tickets : 0);
  /* "all can be filled" only when a scan says OK for every open request: an
   * unscanned or bought one is not in the attention list, but nobody knows
   * yet whether it can be filled */
  const notScanned = $derived(v ? v.open.filter(r => r.tone === 'none').length : 0);
  const allOk = $derived(!!v && v.open.length > 0 && v.open.every(r => r.tone === 'ok'));
  const attentionNote = $derived(!v ? ''
    : v.attention.length ? 'short, split or low'
    : !v.open.length ? 'nothing open'
    : notScanned ? `${notScanned} not scanned yet`
    : allOk ? 'all can be filled'
    : 'nothing short or low');
  const soon = t => t !== null && /today|tomorrow/.test(fromToday(t));
  const past = t => t !== null && /ago|yesterday/.test(fromToday(t));
</script>

<Page title="Now" subtitle={freshness(store)} wide>
  {#snippet actions()}
    <button class="icon-btn" onclick={() => router.openSheet({ kind: 'mute' })} aria-label={muted ? 'Muted' : 'Mute alerts'} title={muted ? 'Muted' : 'Mute alerts'}>
      <Icon name={muted ? 'belloff' : 'bell'} />
    </button>
    <button class="icon-btn phone-only" onclick={() => router.go(href.add())} aria-label="Add a request"><Icon name="plus" /></button>
    <a class="btn primary small wide-only" href={href.add()}><Icon name="plus" size={18} /> New request</a>
    <button class="icon-btn phone-only" onclick={() => router.go('#/settings')} aria-label="Settings"><Icon name="user" /></button>
  {/snippet}

  <Banners />

  {#if !v}
    <div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>
  {:else}
    {#if muted}
      <button class="banner info mute" onclick={() => router.openSheet({ kind: 'mute' })}>
        <Icon name="belloff" size={20} />
        <span><b>Alerts muted until {clock(v.snoozeUntil)}</b>Tap to change</span>
      </button>
    {/if}

    <!-- the key numbers -->
    <div class="box kpis now-kpis" role="group" aria-label="At a glance">
      <div class="kpi"><span class="k">Open requests</span><b class="v">{v.open.length}</b><span class="s">{byEvent.length ? SK.util.plural(byEvent.length, 'event') : 'no event coming'}</span></div>
      <div class="kpi" class:warn={v.attention.length} class:good={allOk}><span class="k">Need attention</span><b class="v" class:low={v.attention.length}>{v.attention.length}</b><span class="s">{attentionNote}</span></div>
      <a class="kpi" class:crit={atRisk} href="#/inventory"><span class="k">At risk of selling twice</span><b class="v" class:bad={atRisk}>{atRisk}</b><span class="s">{atRisk ? 'take them off now' : 'no ticket'}</span></a>
      <div class="kpi"><span class="k">Sold on viagogo, 48 h</span><b class="v">{soldTickets}</b><span class="s">{SK.util.plural(justSold.length, 'sale')}</span></div>
    </div>

    <div class="cols main-side now-cols">
      <div class="stack">
        <!-- nothing needs you: the number on top says so, no empty section -->
        {#if v.attention.length}
          <section aria-labelledby="h-att">
            <div class="sec-h"><h2 id="h-att">Needs attention</h2><span class="count">{v.attention.length}</span></div>
            <RequestList list={v.attention} showEvent label="Requests that need attention" />
          </section>
        {:else if !v.open.length}
          <div class="box calm"><span>No open requests.</span><a class="btn small primary" href={href.add()}>Add a request</a></div>
        {/if}

        {#if byEvent.length}
          <section aria-labelledby="h-ev">
            <div class="sec-h"><h2 id="h-ev">Your events</h2><span class="count">{byEvent.length}</span><span class="end"><a class="go small" href="#/events">All events</a></span></div>
            <!-- nearest first, the pinned ones on top; the event page has the rest -->
            <div class="box evs" role="list">
              <div class="evhead" aria-hidden="true"><span></span><span>Event</span><span>Starts</span><span>Scan</span><span>Your requests</span><span></span></div>
              {#each byEvent as e (e.key)}
                {@const c = counts[e.key] || ZERO}
                <div class="evrow {e.tone}" class:on-top={e.onTop} role="listitem">
                  <a class="evlink" href={href.event(e.key)}>
                    <DateTile time={e.time} />
                    <span class="nm">
                      <span class="name">{e.info.name}</span>
                      {#if e.features && e.features.who}<span class="feat">{e.features.who}</span>{/if}
                    </span>
                    <span class="when">
                      {#if e.time !== null}<span class="count" class:soon={soon(e.time)} class:past={past(e.time)}>{fromToday(e.time)}</span>{/if}
                      {#if e.info.time}<b class="num">{e.info.time}</b>{/if}
                    </span>
                    <span class="scan" class:bad={e.health && e.health.failing}>
                      {#if e.hasSite}{e.health && e.health.failing ? 'scans failing' : e.lastScanAt ? `scanned ${ago(e.lastScanAt)}` : 'never scanned'}
                      {:else}{e.kindLabel} · no ticket site{/if}
                    </span>
                    <span class="tally">
                      {#if c.bad}<span class="pill bad num">{c.bad} short</span>{/if}
                      {#if c.low}<span class="pill low num">{c.low} low</span>{/if}
                      {#if c.ok}<span class="pill ok num">{c.ok} ok</span>{/if}
                      {#if c.none}<span class="pill none num">{c.none} not scanned</span>{/if}
                      {#if c.bought}<span class="pill bought num">{c.bought} bought</span>{/if}
                    </span>
                  </a>
                  <button class="pin" class:on={e.onTop} onclick={() => togglePin(e)}
                    aria-label={e.onTop ? `Unpin ${e.info.name}` : `Pin ${e.info.name} to the top`} aria-pressed={e.onTop}
                    title={e.onTop ? 'Unpin' : 'Pin to the top'}>
                    <Icon name="tack" size={18} filled={e.onTop} />
                  </button>
                </div>
              {/each}
            </div>
          </section>
        {/if}
      </div>

      <div class="stack side">
        <!-- Features: your Scan reminders whose viagogo or StubHub event has no stored scan in 3 hours -->
        {#if v.stale && v.stale.length}
          <details class="box more" open={media.wide}>
            <summary><span class="dot low" aria-hidden="true"></span>Not scanned lately<span class="end">{v.stale.length}</span></summary>
            {#each v.stale as r (r.eventKey + r.market + r.vgEventId)}
              <div class="stale-row">
                <span class="stale-text">{r.text}</span>
                <a class="btn small" href={r.url} target="_blank" rel="noopener" title="On a PC, the drawer scans it by itself if its auto scan is on and nobody stored one in the last hour">Open on {r.market === 'stubhub' ? 'StubHub' : 'viagogo'} <Icon name="external" size={14} /></a>
              </div>
            {/each}
          </details>
        {/if}

        {#if justSold.length}
          <details class="more sold" open={media.wide}>
            <summary>Just sold on viagogo<span class="end">{SK.util.plural(justSold.length, 'sale')} · 48 h</span></summary>
            <LastSales sales={justSold} showEvent limit={8} />
          </details>
        {/if}
      </div>
    </div>
  {/if}
</Page>

<style>
  .mute { width: 100%; text-align: left; cursor: pointer; }
  .now-kpis { margin-bottom: var(--sp-5); }
  .now-kpis .kpi { min-height: 84px; }
  @media (max-width: 767.98px) {
    /* phones: the four numbers two by two */
    .now-kpis { grid-template-columns: 1fr 1fr; margin-bottom: var(--sp-4); }
    .now-kpis .kpi { min-height: 0; padding: 10px 12px; }
    .now-kpis .v { font-size: 20px; }
    .now-cols { gap: var(--sp-4); }
  }
  .calm { display: flex; gap: 10px; align-items: center; justify-content: space-between; padding: 14px 16px; font-weight: 600; color: var(--muted); }
  .go { font-weight: 650; }

  /* your events: rows in one box; a table when the box is wide */
  .evs { container: evs / inline-size; --ev-cols: 46px minmax(160px, 2fr) 124px minmax(110px, 1fr) minmax(140px, 1.4fr); }
  .evhead { display: none; }
  .evs > .evhead + * { border-top: 0; }
  .evrow { position: relative; display: flex; align-items: stretch; min-width: 0; }
  .evrow::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: var(--s-none); z-index: 1; }
  .evrow.ok::before { background: var(--s-ok); }
  .evrow.low::before { background: var(--s-low); }
  .evrow.bad::before { background: var(--s-bad); }
  .evrow.bought::before { background: var(--s-bought); }
  .evlink {
    flex: 1; min-width: 0; display: grid; color: var(--ink); text-decoration: none !important;
    grid-template-columns: 46px minmax(0, 1fr) auto; grid-template-areas: "date nm when" "date scan scan" "date tally tally";
    column-gap: 12px; row-gap: 3px; padding: 11px 4px 11px 16px; align-items: center;
  }
  .evlink:hover { background: var(--hover); }
  .evlink > :global(.tile) { grid-area: date; align-self: start; }
  .nm { grid-area: nm; display: grid; min-width: 0; }
  .name { font-size: var(--fs-md); font-weight: 700; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .feat { font-size: 12.5px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .when { grid-area: when; display: flex; gap: 8px; align-items: center; justify-self: end; white-space: nowrap; font-size: 13px; }
  .when b { font-weight: 650; }
  .count { font-size: 12.5px; font-weight: 700; color: var(--accent); white-space: nowrap; }
  .count.soon { padding: 2px 8px; border-radius: 4px; background: var(--accent); color: var(--accent-ink); }
  .count.past { color: var(--muted); font-weight: 500; }
  .scan { grid-area: scan; font-size: 13px; color: var(--muted); min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .scan.bad { color: var(--bad); font-weight: 650; }
  .tally { grid-area: tally; display: flex; flex-wrap: wrap; gap: 5px; }
  .tally:empty { display: none; }
  .pin {
    flex: none; width: 44px; display: grid; place-items: center; border: 0; background: none; color: var(--muted); cursor: pointer;
  }
  .pin:hover { background: var(--hover); color: var(--ink); }
  .pin.on { color: var(--accent); }

  @container evs (min-width: 700px) {
    .evhead {
      display: grid; grid-template-columns: var(--ev-cols) 44px; column-gap: 12px; padding: 8px 0 8px 16px; background: var(--panel-2);
      font-size: var(--fs-xs); font-weight: 700; letter-spacing: .04em; text-transform: uppercase; color: var(--muted);
    }
    .evs > .evhead + * { border-top: 1px solid var(--line); }
    .evlink { grid-template-columns: var(--ev-cols); grid-template-areas: "date nm when scan tally"; padding: 8px 0 8px 16px; min-height: 60px; }
    .evlink > :global(.tile) { align-self: center; }
    .when { justify-self: start; flex-direction: row-reverse; justify-content: flex-end; }
  }

  /* the side column's folded lists */
  .side :global(details.more > summary) { padding: 0 14px; }
  .sold { min-width: 0; }
  .sold > summary { padding: 0 2px !important; min-height: 32px !important; font-size: var(--fs-xs) !important; letter-spacing: .06em; text-transform: uppercase; color: var(--muted) !important; }
  .sold > summary:hover { background: none !important; color: var(--ink) !important; }
  .sold :global(.last) { margin-top: 6px; }
  @media (max-width: 767.98px) {
    /* phones: folded, a full row each */
    .sold { background: var(--panel); border: 1px solid var(--line); border-radius: var(--r-card); overflow: hidden; }
    .sold > summary { padding: 0 14px !important; min-height: var(--tap) !important; font-size: 14px !important; text-transform: none; letter-spacing: 0; color: var(--ink) !important; }
    .sold :global(.last) { margin: 0; border: 0; border-top: 1px solid var(--line); border-radius: 0; }
  }
  .stale-row { display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-top: 1px solid var(--line); }
  .stale-text { flex: 1; min-width: 0; font-size: 13.5px; line-height: 1.35; }
  .stale-row .btn { flex: none; }
</style>
