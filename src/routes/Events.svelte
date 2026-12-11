<script>
  import Page from '../ui/Page.svelte';
  import Icon from '../ui/Icon.svelte';
  import Banners from '../ui/Banners.svelte';
  import DateTile from '../ui/DateTile.svelte';
  import { store } from '../lib/store.svelte.js';
  import { router, href } from '../lib/router.svelte.js';
  import { ago, plural, fromToday } from '../lib/fmt.js';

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
    /* the stage (listing-score.md 7): Coming up and No date by stage; Past as it is */
    const lanes = list => Object.fromEntries(['tracked', 'listed', 'holding', 'review', 'passed'].map(k => [k, list.filter(e => (e.lane || 'tracked') === k)]));
    return [
      { label: 'Coming up', list: live.filter(e => e.time !== null && e.time >= t0) },
      { label: 'Past', list: live.filter(e => e.time !== null && e.time < t0), flat: true },
      { label: 'No date', list: live.filter(e => e.time === null) }
    ].filter(s => s.list.length).map(s => Object.assign(s, { lanes: s.flat ? null : lanes(s.list) }));
  });
  /* Under review is folded, Passed last inside it; a search opens it */
  let unfolded = $state(new Set());
  const isOpen = k => !!q.trim() || unfolded.has(k);
  const fold = k => { const n = new Set(unfolded); n.has(k) ? n.delete(k) : n.add(k); unfolded = n; };

  /* the day is on the tile: here only how far it is. A hand-made event
   * (no ticket site) has no requests: its type, status, missing links */
  function sub(e) {
    const parts = [e.siteLabel];
    if (e.time !== null) parts.push(fromToday(e.time));
    if (!e.hasSite) {
      if (e.status !== 'scheduled') parts.push(e.statusLabel);
      return parts.join(' · ');
    }
    parts.push(e.open ? plural(e.open, 'open') : 'none open');
    if (e.otherOwners.length) parts.push('also ' + e.otherOwners.join(', '));
    return parts.join(' · ');
  }
</script>

<Page title="Events" subtitle={v ? plural(v.events.length, 'event') : ''}>
  {#snippet actions()}
    <button class="icon-btn" onclick={() => router.openSheet({ kind: 'event' })} aria-label="New event" title="New event (no ticket site)"><Icon name="plussq" /></button>
    <button class="icon-btn" onclick={() => router.go(href.add())} aria-label="Add a request"><Icon name="plus" /></button>
  {/snippet}

  <Banners />

  <label class="search">
    <Icon name="search" size={18} />
    <input class="input" type="search" placeholder="Search events" bind:value={q} enterkeyhint="search" />
  </label>

  <!-- the team's market scans list, right under the search -->
  {#if v && v.vgEvents.length}
    <div class="group vglink">
      <a class="row" href={href.vg()}>
        <span class="grow"><span class="title">Market scans</span>
          <span class="sub">the team's viagogo{v.vgEvents.some(g => g.market === 'stubhub') ? ' and StubHub' : ''} scans from the PC drawers, and daily records · {plural(v.vgEvents.length, 'event')}</span></span>
        <span class="chev"><Icon name="chev" size={18} /></span>
      </a>
    </div>
  {/if}

  {#if !v}
    <div class="skeleton"></div><div class="skeleton"></div>
  {:else if !live.length && !archived.length}
    <div class="empty"><div class="big">📅</div><p>{q ? 'No event matches.' : 'No events yet. Track one from its page on a PC, or make one with New event.'}</p>
      {#if !q}<button class="btn primary" onclick={() => router.openSheet({ kind: 'event' })}><Icon name="plus" size={18} /> New event</button>{/if}</div>
  {:else}
    {#each sections as sec (sec.label)}
    {#if sections.length > 1 || sec.label !== 'Coming up'}<h2 class="section-title">{sec.label}</h2>{/if}
    {#if !sec.lanes}
      <div class="group list">{#each sec.list as e (e.key)}{@render evRow(e)}{/each}</div>
    {:else}
      {@const ln = sec.lanes}
      {@const others = ln.listed.length + ln.holding.length + ln.review.length + ln.passed.length}
      {#if ln.tracked.length}
        {#if others}<h3 class="lane-title">Tracked</h3>{/if}
        <div class="group list">{#each ln.tracked as e (e.key)}{@render evRow(e)}{/each}</div>
      {/if}
      {#each [['listed', 'Listed'], ['holding', 'Holding']] as [k, label] (k)}
        {#if ln[k].length}
          <h3 class="lane-title">{label}</h3>
          <div class="group list">{#each ln[k] as e (e.key)}{@render evRow(e)}{/each}</div>
        {/if}
      {/each}
      {#if ln.review.length || ln.passed.length}
        <button class="lane-title toggle" onclick={() => fold(sec.label)} aria-expanded={isOpen(sec.label)}>
          Under review ({ln.review.length}){ln.passed.length ? ` · Passed (${ln.passed.length})` : ''} {isOpen(sec.label) ? '▾' : '▸'}
        </button>
        {#if isOpen(sec.label)}
          {#if ln.review.length}<div class="group list">{#each ln.review as e (e.key)}{@render evRow(e)}{/each}</div>{/if}
          {#if ln.passed.length}
            <h4 class="lane-sub">Passed</h4>
            <div class="group list">{#each ln.passed as e (e.key)}{@render evRow(e)}{/each}</div>
          {/if}
        {/if}
      {/if}
    {/if}
    {/each}

    {#snippet evRow(e)}
        <a class="row ev" href={href.event(e.key)}>
          <DateTile time={e.time} />
          <span class="grow">
            <span class="title"><span class="dot {e.open ? e.tone : ''}"></span><span class="num">[{e.num}]</span> {e.info.name}</span>
            {#if e.info.time || e.info.venue}
              <span class="where">
                {#if e.info.time}<b>{e.info.time}</b>{/if}
                {#if e.info.venue}<span class="venue"><Icon name="pin" size={13} />{e.info.venue}</span>{/if}
              </span>
            {/if}
            <span class="sub">{sub(e)}</span>
            {#if e.hasSite}
            <span class="sub tiny">
              {e.lastScanAt ? `scanned ${ago(e.lastScanAt)}` : 'never scanned'}{e.autoEvery ? ` · every ${e.autoEvery} min` : ' · auto-check off'}
              {#if e.health && e.health.failing}<b class="bad"> · scans failing</b>{/if}
            </span>
            {:else}
            <span class="sub tiny">no ticket site{e.links.length ? ` · ${plural(e.links.length, 'link')}` : ''}{#if e.warnings.length && !e.links.some(l => l.market === 'viagogo')}<b class="low"> · no viagogo link</b>{/if}</span>
            {/if}
          </span>
          <span class="chev"><Icon name="chev" size={18} /></span>
        </a>
    {/snippet}

    {#if archived.length}
      <button class="section-title toggle" onclick={() => (showArchived = !showArchived)}>
        Archived ({archived.length}) {showArchived ? '▾' : '▸'}
      </button>
      {#if showArchived}
        <div class="group">
          {#each archived as e (e.key)}
            <a class="row ev" href={href.event(e.key)}>
              <DateTile time={e.time} />
              <span class="grow"><span class="title"><span class="num">[{e.num}]</span> {e.info.name}</span><span class="sub">{sub(e)}</span></span>
              <span class="chev"><Icon name="chev" size={18} /></span>
            </a>
          {/each}
        </div>
      {/if}
    {/if}
  {/if}
</Page>

<style>
  .vglink { margin-bottom: 14px; }
  .search { position: relative; display: block; margin: 14px 0 12px; color: var(--muted); }
  .search :global(svg) { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); }
  .search .input { padding-left: 38px; background: var(--softer); border-color: transparent; }
  .row .title, .row .sub, .row .where { display: block; }
  .ev { align-items: flex-start; padding-top: 12px; padding-bottom: 12px; color: var(--ink); }
  .ev .chev { align-self: center; }
  .ev .title { display: flex; align-items: center; gap: 7px; font-size: 16.5px; letter-spacing: -.01em; }
  .ev .title .dot { width: 8px; height: 8px; }
  .num { color: var(--muted); font-weight: 500; font-variant-numeric: tabular-nums; }
  .where { display: flex; align-items: center; gap: 8px; margin: 2px 0 1px; font-size: 14px; min-width: 0; white-space: nowrap; }
  .where b { font-weight: 650; font-variant-numeric: tabular-nums; flex: none; }
  .venue { display: inline-flex; align-items: center; gap: 3px; color: var(--muted); min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .venue :global(svg) { flex: none; }
  .toggle { border: 0; background: none; padding: 0; cursor: pointer; }
  /* the stage's headings inside Coming up and No date */
  .lane-title { display: block; margin: 14px 4px 6px; font-size: 13px; font-weight: 650; color: var(--muted); text-transform: none; }
  .lane-sub { margin: 10px 4px 6px; font-size: 12px; font-weight: 600; color: var(--muted); }
</style>
