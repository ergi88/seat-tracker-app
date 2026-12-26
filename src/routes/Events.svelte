<script>
  /* Events (2026-12-23: a grid of cards, no longer a list). Each card is the
   * event's picture (ui/EventCover: the team's, or its type's art), blurred
   * and darkened, with its day in the corner and its name, time, venue and
   * open requests over it; a ribbon when postponed or cancelled; the picture
   * button sets its picture (EventImageSheet). 2 across on a phone, 3 on a
   * tablet, 4 on a desktop, 5 on a very wide screen.
   * Kept from the list: the search, the market scans link, Coming up and No
   * date by stage (Under review folded, Passed last inside it); Past and
   * Archived come last, greyed. */
  import Page from '../ui/Page.svelte';
  import Icon from '../ui/Icon.svelte';
  import Banners from '../ui/Banners.svelte';
  import DateTile from '../ui/DateTile.svelte';
  import EventCover from '../ui/EventCover.svelte';
  import { store } from '../lib/store.svelte.js';
  import { router, href } from '../lib/router.svelte.js';
  import { plural } from '../lib/fmt.js';

  let q = $state('');
  let showArchived = $state(false);
  const v = $derived(store.view);
  /* by number, title, venue, site; and type, venue's city and other spellings, status (SK.events.searchText); and its stage */
  const match = e => !q.trim() || `${e.num} ${e.title} ${e.info.name} ${e.info.venue} ${e.siteLabel} ${e.date} ${e.search || ''} ${e.laneLabel || ''}`.toLowerCase().includes(q.trim().toLowerCase());
  const live = $derived(v ? v.events.filter(e => !e.archived && match(e)) : []);
  const archived = $derived(v ? v.events.filter(e => e.archived && match(e)) : []);
  /* already nearest first (model.js byNearest): cut it where the past starts */
  const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const sections = $derived.by(() => {
    const t0 = startOfToday();
    /* the stage (listing-score.md 7): Coming up and No date by stage; Past as it is, greyed and last */
    const lanes = list => Object.fromEntries(['tracked', 'listed', 'holding', 'review', 'passed'].map(k => [k, list.filter(e => (e.lane || 'tracked') === k)]));
    return [
      { label: 'Coming up', list: live.filter(e => e.time !== null && e.time >= t0) },
      { label: 'No date', list: live.filter(e => e.time === null) },
      { label: 'Past', list: live.filter(e => e.time !== null && e.time < t0), flat: true }
    ].filter(s => s.list.length).map(s => Object.assign(s, { lanes: s.flat ? null : lanes(s.list) }));
  });
  /* Under review is folded, Passed last inside it; a search opens it */
  let unfolded = $state(new Set());
  const isOpen = k => !!q.trim() || unfolded.has(k);
  const fold = k => { const n = new Set(unfolded); n.has(k) ? n.delete(k) : n.add(k); unfolded = n; };

  /* the card's last line: open requests on a ticket-site event, else its type */
  const openText = e => (e.hasSite ? (e.open ? `${e.open} open` : 'none open') : e.kindLabel);
</script>

<Page title="Events" subtitle={v ? plural(v.events.length, 'event') : ''} wide>
  {#snippet actions()}
    <button class="icon-btn" onclick={() => router.openSheet({ kind: 'event' })} aria-label="New event" title="New event (no ticket site)"><Icon name="plussq" /></button>
    <button class="icon-btn" onclick={() => router.go(href.add())} aria-label="Add a request"><Icon name="plus" /></button>
  {/snippet}

  <Banners />

  <!-- the search, and the team's market scans list beside it (under it on a phone) -->
  <div class="toolbar">
    <label class="search grow">
      <Icon name="search" size={18} />
      <input class="input" type="search" placeholder="Search events" bind:value={q} enterkeyhint="search" />
    </label>
    {#if v && v.vgEvents.length}
      <div class="group vglink">
        <a class="row" href={href.vg()}>
          <Icon name="chart" size={18} />
          <span class="grow"><span class="title">Market scans</span>
            <span class="sub">the team's viagogo{v.vgEvents.some(g => g.market === 'stubhub') ? ' and StubHub' : ''} scans from the PC drawers, and daily records · {plural(v.vgEvents.length, 'event')}</span></span>
          <span class="chev"><Icon name="chev" size={18} /></span>
        </a>
      </div>
    {/if}
  </div>

  {#if !v}
    <div class="grid"><div class="skeleton card-sk"></div><div class="skeleton card-sk"></div></div>
  {:else if !live.length && !archived.length}
    <div class="empty"><div class="big">📅</div><p>{q ? 'No event matches.' : 'No events yet. Track one from its page on a PC, or make one with New event.'}</p>
      {#if !q}<button class="btn primary" onclick={() => router.openSheet({ kind: 'event' })}><Icon name="plus" size={18} /> New event</button>{/if}</div>
  {:else}
    {#each sections as sec (sec.label)}
    {#if sections.length > 1 || sec.label !== 'Coming up'}<h2 class="section-title">{sec.label}</h2>{/if}
    {#if !sec.lanes}
      <div class="grid">{#each sec.list as e (e.key)}{@render card(e, true)}{/each}</div>
    {:else}
      {@const ln = sec.lanes}
      {@const others = ln.listed.length + ln.holding.length + ln.review.length + ln.passed.length}
      {#if ln.tracked.length}
        {#if others}<h3 class="lane-title">Tracked</h3>{/if}
        <div class="grid">{#each ln.tracked as e (e.key)}{@render card(e)}{/each}</div>
      {/if}
      {#each [['listed', 'Listed'], ['holding', 'Holding']] as [k, label] (k)}
        {#if ln[k].length}
          <h3 class="lane-title">{label}</h3>
          <div class="grid">{#each ln[k] as e (e.key)}{@render card(e)}{/each}</div>
        {/if}
      {/each}
      {#if ln.review.length || ln.passed.length}
        <button class="lane-title toggle" onclick={() => fold(sec.label)} aria-expanded={isOpen(sec.label)}>
          Under review ({ln.review.length}){ln.passed.length ? ` · Passed (${ln.passed.length})` : ''} {isOpen(sec.label) ? '▾' : '▸'}
        </button>
        {#if isOpen(sec.label)}
          {#if ln.review.length}<div class="grid">{#each ln.review as e (e.key)}{@render card(e)}{/each}</div>{/if}
          {#if ln.passed.length}
            <h4 class="lane-sub">Passed</h4>
            <div class="grid">{#each ln.passed as e (e.key)}{@render card(e)}{/each}</div>
          {/if}
        {/if}
      {/if}
    {/if}
    {/each}

    <!-- one event: its picture, blurred and darkened, the words over it.
         dim: past or archived, greyed. -->
    {#snippet card(e, dim = false)}
      <div class="card" class:dim title={e.title}>
        <a class="card-link" href={href.event(e.key)}>
          <EventCover url={e.imageUrl} kind={e.kind} />
          <span class="shade"></span>
          <span class="top"><DateTile time={e.time} size="sm" /></span>
          <span class="body">
            <span class="name">{e.info.name}</span>
            {#if e.info.time || e.info.venue}
              <span class="where">
                {#if e.info.time}<b>{e.info.time}</b>{/if}
                {#if e.info.venue}<span class="venue"><Icon name="pin" size={12} /><span>{e.info.venue}</span></span>{/if}
              </span>
            {/if}
            <span class="open">
              {#if e.hasSite && e.open && !dim}<span class="dot {e.tone}"></span>{/if}{openText(e)}
              {#if e.health && e.health.failing && !dim}<b class="fail">· scans failing</b>{/if}
            </span>
          </span>
        </a>
        {#if e.status !== 'scheduled'}<span class="ribbon {e.status}">{e.statusLabel}</span>{/if}
        <button class="pic-btn" type="button" onclick={() => router.openSheet({ kind: 'eventImage', eventKey: e.key })}
          aria-label="Picture of #{e.num} {e.info.name}" title="Set this event's picture"><Icon name="image" size={16} /></button>
      </div>
    {/snippet}

    {#if archived.length}
      <button class="section-title toggle" onclick={() => (showArchived = !showArchived)}>
        Archived ({archived.length}) {showArchived ? '▾' : '▸'}
      </button>
      {#if showArchived}
        <div class="grid">{#each archived as e (e.key)}{@render card(e, true)}{/each}</div>
      {/if}
    {/if}
  {/if}
</Page>

<style>
  .vglink { flex: 1 1 100%; }
  .vglink .row > :global(svg) { color: var(--accent); flex: none; }
  .search { position: relative; display: block; margin: 0; color: var(--muted); }
  .search :global(svg) { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); }
  .search .input { padding-left: 38px; background: var(--softer); border-color: transparent; }
  .row .title, .row .sub { display: block; }
  .toggle { border: 0; background: none; padding: 0; cursor: pointer; }
  /* the stage's headings inside Coming up and No date */
  .lane-title { display: block; margin: 14px 4px 6px; font-size: 13px; font-weight: 650; color: var(--muted); text-transform: none; }
  .lane-sub { margin: 10px 4px 6px; font-size: 12px; font-weight: 600; color: var(--muted); }

  /* a wide page: the market scans link beside the search, not a full row */
  @container page (min-width: 760px) {
    .vglink { flex: 0 1 460px; }
  }

  /* the grid: 2 across on a phone, 3 on a tablet, 4 on a desktop, 5 on a very wide screen */
  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  @container page (min-width: 600px) { .grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; } }
  @container page (min-width: 900px) { .grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; } }
  @container page (min-width: 1700px) { .grid { grid-template-columns: repeat(5, minmax(0, 1fr)); } }
  .card-sk { aspect-ratio: 4 / 3; height: auto; margin: 0; }

  /* one card: 4:3, the picture under everything, blurred and darkened */
  .card {
    position: relative; aspect-ratio: 4 / 3; border-radius: 12px; overflow: hidden; isolation: isolate;
    background: #0d0f14; box-shadow: 0 1px 2px rgba(0, 0, 0, .3), 0 6px 18px -8px rgba(0, 0, 0, .55);
    container: card / inline-size;
  }
  .card-link { position: absolute; inset: 0; display: flex; flex-direction: column; padding: 8px; color: #fff; text-decoration: none; }
  .card-link:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; border-radius: 12px; }
  .card :global(.cover) {
    filter: blur(3px) brightness(.5) saturate(1.15); transform: scale(1.1);
    transition: filter .3s var(--ease), transform .4s var(--ease);
  }
  .card:hover :global(.cover), .card:focus-within :global(.cover) { filter: blur(1.5px) brightness(.58) saturate(1.2); transform: scale(1.14); }
  .shade { position: absolute; inset: 0; background: radial-gradient(120% 90% at 50% 55%, rgba(0, 0, 0, .05), rgba(0, 0, 0, .45)); }
  .top, .body { position: relative; z-index: 1; }
  .top { display: flex; }
  .top :global(.tile) { background: rgba(20, 22, 28, .78); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .14), 0 2px 8px rgba(0, 0, 0, .35); }
  .top :global(.tile .wd) { color: rgba(255, 255, 255, .7); }
  .body {
    flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 3px; padding: 2px 4px 4px; text-align: center; text-shadow: 0 1px 3px rgba(0, 0, 0, .6);
  }
  .name {
    font-size: 15px; font-weight: 720; line-height: 1.2; letter-spacing: -.01em; max-width: 100%;
    display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere;
  }
  .where { display: flex; align-items: center; justify-content: center; gap: 6px; max-width: 100%; font-size: 12.5px; white-space: nowrap; color: rgba(255, 255, 255, .9); }
  .where b { flex: none; font-weight: 650; font-variant-numeric: tabular-nums; }
  .venue { display: inline-flex; align-items: center; gap: 2px; min-width: 0; }
  .venue > span { overflow: hidden; text-overflow: ellipsis; }
  .venue :global(svg) { flex: none; opacity: .85; }
  .open { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: rgba(255, 255, 255, .8); white-space: nowrap; max-width: 100%; }
  .open .dot { width: 7px; height: 7px; box-shadow: 0 0 0 2px rgba(0, 0, 0, .35); }
  .fail { color: #ff8a80; font-weight: 650; }

  /* postponed or cancelled: a ribbon across the corner */
  .ribbon {
    position: absolute; z-index: 2; top: 15px; right: -36px; width: 130px; transform: rotate(45deg);
    padding: 3px 0; text-align: center; font-size: 9.5px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase;
    color: #fff; background: var(--s-bad); box-shadow: 0 2px 6px rgba(0, 0, 0, .4); pointer-events: none;
  }
  .ribbon.postponed { background: var(--s-low); color: #1b1d22; }

  /* the picture button: always there on a touch screen, on hover with a mouse */
  .pic-btn {
    position: absolute; z-index: 2; right: 6px; bottom: 6px; width: 30px; height: 30px; display: grid; place-items: center;
    border: 0; border-radius: 99px; cursor: pointer; color: #fff; background: rgba(0, 0, 0, .45); backdrop-filter: blur(6px);
    opacity: .8; transition: opacity .2s, background .2s;
  }
  .pic-btn:hover, .pic-btn:focus-visible { opacity: 1; background: rgba(0, 0, 0, .7); }
  @media (hover: hover) and (pointer: fine) {
    .pic-btn { opacity: 0; }
    .card:hover .pic-btn, .card:focus-within .pic-btn { opacity: .85; }
  }

  /* past and archived: greyed */
  .dim { box-shadow: none; }
  .dim :global(.cover) { filter: blur(3px) brightness(.5) grayscale(1); }
  .dim:hover :global(.cover) { filter: blur(1.5px) brightness(.58) grayscale(1); }
  .dim .card-link { color: rgba(255, 255, 255, .72); }
  .dim .where, .dim .open { color: rgba(255, 255, 255, .6); }

  /* a small card (2 across on a phone): smaller words */
  @container card (max-width: 210px) {
    .card-link { padding: 6px; }
    .name { font-size: 13.5px; }
    .where { font-size: 11.5px; }
    .open { font-size: 11px; }
  }
  /* a big one: bigger words */
  @container card (min-width: 300px) {
    .card-link { padding: 10px; }
    .name { font-size: 17px; }
    .where { font-size: 13.5px; }
    .open { font-size: 12.5px; }
  }
</style>
