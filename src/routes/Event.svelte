<script>
  import Page from '../ui/Page.svelte';
  import Icon from '../ui/Icon.svelte';
  import RequestList from '../ui/RequestList.svelte';
  import Banners from '../ui/Banners.svelte';
  import StadiumMap from '../ui/StadiumMap.svelte';
  import DateTile from '../ui/DateTile.svelte';
  import EventCover from '../ui/EventCover.svelte';
  import BuysCard from '../ui/BuysCard.svelte';
  import StockCard from '../ui/StockCard.svelte';
  import LastSales from '../ui/LastSales.svelte';
  import SoldCharts from '../ui/SoldCharts.svelte';
  import NamesCheck from '../ui/NamesCheck.svelte';
  import { tribunesOf, onTribune } from '../lib/names.js';
  import { venueFor } from '../lib/venues.js';
  import { PERIODS, inPeriod, bySection, offMap as soldOffMap } from '../lib/sold.js';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router, href } from '../lib/router.svelte.js';
  import { setArchived, deleteEvent, setStagePin, setEventListScan, setEventScanDevice, listScanPages, setPriceWatch, requestPriceUpdate, askLastSale } from '../lib/actions.js';
  import { listScore } from '../lib/vgview.js';
  import MarketChip from '../ui/MarketChip.svelte';
  import { untrack } from 'svelte';
  import { ago, clock, plural, fromToday, longDay, when } from '../lib/fmt.js';
  import { asksFor, isOpen, askLine } from '../lib/lastsaleask.js';

  let { key } = $props();
  let q = $state('');
  let showAllSectors = $state(false);

  const v = $derived(store.view);
  const ev = $derived(v ? v.events.find(e => e.key === key) : null);
  /* made with New event: no ticket site, so no requests and no scans */
  const hand = $derived(!!ev && !ev.hasSite);
  const mine = $derived(v ? v.requests.filter(r => r.eventKey === key) : []);
  const open = $derived(mine.filter(r => !r.done));
  const done = $derived(mine.filter(r => r.done));

  /* the requests: filtered by status */
  const TONES = [
    { key: 'bad', label: 'Short' }, { key: 'low', label: 'Low' },
    { key: 'ok', label: 'OK' }, { key: 'none', label: 'Not scanned' }, { key: 'bought', label: 'Bought' }
  ];
  let only = $state('all');
  const tally = $derived(Object.fromEntries(TONES.map(t => [t.key, open.filter(r => r.tone === t.key).length])));
  const present = $derived(TONES.filter(t => tally[t.key]));
  const shown = $derived(only === 'all' ? open : open.filter(r => r.tone === only));

  /* ---------------- tabs under the map ----------------
   * Requests, Buy and Sectors one at a time instead of one long page. The
   * strip sticks under the top bar; switching tabs while it is stuck brings
   * the new tab in from its top. The last tab is remembered on this phone. */
  const TAB_KEY = 'sk.eventTab';
  let tab = $state((() => { try { return localStorage.getItem(TAB_KEY) || 'requests'; } catch (e) { return 'requests'; } })());
  let strip = $state();
  let anchor = $state();
  function pick(k) {
    if (k === tab) return;
    const sc = strip && strip.closest('.scroll');
    const stuckAt = strip ? parseFloat(getComputedStyle(strip).top) + (sc ? sc.getBoundingClientRect().top : 0) : 0;
    const stuck = !!strip && strip.getBoundingClientRect().top <= stuckAt + 1;
    tab = k;
    try { localStorage.setItem(TAB_KEY, k); } catch (e) { /* this visit only */ }
    if (stuck && sc && anchor) requestAnimationFrame(() => { sc.scrollTop += anchor.getBoundingClientRect().top - stuckAt; });
  }
  /* bring the tabs to the top, stuck under the bar (Map them) */
  function toTabs() {
    const sc = strip && strip.closest('.scroll');
    if (!sc || !anchor) return;
    const stuckAt = parseFloat(getComputedStyle(strip).top) + sc.getBoundingClientRect().top;
    sc.scrollTo({ top: sc.scrollTop + anchor.getBoundingClientRect().top - stuckAt, behavior: 'smooth' });
  }
  /* the tab shown: an event with no ticket site has no Requests tab */
  const cur = $derived(hand && tab === 'requests' ? 'buy' : tab);
  const TABS = $derived(ev ? [['requests', 'Requests', open.length], ['buy', 'Buy', ev.buys.total], ['sectors', 'Sectors', ev.sectors.length], ['sold', 'Sold', ev.lastSales.length]]
    .filter(([k]) => !(hand && k === 'requests')) : []);
  /* a filter whose last request went away falls back to all */
  $effect(() => { if (only !== 'all' && !tally[only]) only = 'all'; });
  const venue = $derived(venueFor(ev, store.maps));
  /* phase 3: a ticket-site event this hand-made one looks like (the same
   * venue and day, or the same viagogo event), said on its page */
  const twin = $derived.by(() => {
    if (!v || !ev || !hand) return null;
    for (const e of v.events) {
      if (!e.hasSite || e.archived) continue;
      const hit = SK.events.lookAlikes(e, [ev])[0];
      if (hit) return SK.events.lookAlikeText(e, ev, hit.why);
    }
    return null;
  });

  /* the Sold tab: a period, the sectors, the map of what sold where in them, then the list */
  let soldPeriod = $state('all');                 // all | today | week
  const soldInPeriod = $derived(ev ? inPeriod(ev.lastSales, soldPeriod) : []);
  /* the per-sector filter (core lastsales.js): every sector this event sold in,
   * with the tickets sold in it in the period; several can be on, none is all */
  let soldSecs = $state({ key: '', keys: [] });   // the picked sectors, of this event only
  const soldSectors = $derived.by(() => {
    if (!ev) return [];
    const now = Object.fromEntries(SK.lastSales.sectorsIn(soldInPeriod).map(s => [s.key, s.tickets]));
    return SK.lastSales.sectorsIn(ev.lastSales).map(s => ({ ...s, tickets: now[s.key] || 0 }));
  });
  const soldPicked = $derived(soldSecs.key === key ? soldSecs.keys.filter(k => soldSectors.some(s => s.key === k)) : []);
  const soldList = $derived(SK.lastSales.inSectors(soldInPeriod, soldPicked));
  /* the sales as a list or as charts (src/ui/SoldCharts.svelte), remembered on this phone */
  const SOLD_VIEW_KEY = 'sk.soldView';
  let soldView = $state((() => { try { return localStorage.getItem(SOLD_VIEW_KEY) === 'charts' ? 'charts' : 'list'; } catch (e) { return 'list'; } })());
  function setSoldView(k) {
    soldView = k;
    try { localStorage.setItem(SOLD_VIEW_KEY, k); } catch (e) { /* private mode: not remembered */ }
  }
  function toggleSoldSector(k) {
    const next = new Set(soldPicked);
    if (next.has(k)) next.delete(k); else next.add(k);
    soldSecs = { key, keys: [...next] };
  }
  /* tickets and sales per section: the tracked sector's code, else viagogo's own name */
  const soldBySection = $derived(bySection(soldList));
  const soldTickets = $derived(soldList.reduce((n, s) => n + (Number(s.tickets) || 0), 0));
  /* sold in a section the map does not draw (a tribune name is drawn on its group) */
  const offMap = $derived(soldOffMap(soldList, venue).filter(s => !onTribune(ev, s)).length);
  const myListings = $derived(v ? v.listings.filter(l => l.eventKey === key) : []);
  /* tribune names (several sectors, core/names.js): your listings and the sales on each, drawn on its group */
  const listedGroups = $derived(tribunesOf(ev, myListings));
  const soldGroups = $derived(tribunesOf(ev, soldList));

  /* ---------------- Get last sale now ----------------
   * As the extension drawer's button. The phone cannot ask viagogo (only a
   * PC's browser may, with its viagogo cookies), so a press asks a PC to
   * (askLastSale -> last_sale_asks): the one doing the team's last-sales
   * scan, else any PC taking part. The ask and viagogo's answer come back
   * through the sync, every 5 s while one is open; a new sale lands in the
   * list below as any other. Anyone's ask of the last 10 minutes is shown. */
  const lsIds = $derived(store.mirror && store.mirror.events[key] ? SK.features.vgIds(store.mirror.events[key]).map(String) : []);
  let lsPressing = $state(false);
  const lsAsks = $derived(asksFor(store.mirror && store.mirror.lastSaleAsks, lsIds, store.now));
  const lsWaiting = $derived(lsAsks.some(a => isOpen(a, store.now)));
  const lsLine = a => askLine(a, { now: store.now, many: lsIds.length > 1, devices: store.mirror && store.mirror.devices });
  $effect(() => {
    if (!lsWaiting) return;
    const t = setInterval(() => { store.syncNow().catch(() => {}); }, 5000);
    return () => clearInterval(t);
  });
  async function lsPress() {
    lsPressing = true;
    try {
      await askLastSale(key);
      store.toast('Asked: a PC asks viagogo for the latest sale now. The answer shows in the Sold tab.');
    } catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { lsPressing = false; }
  }

  /* sectors: the searched ones, else the ones with free seats or wanted */
  const sectors = $derived.by(() => {
    if (!ev) return [];
    const needle = SK.util.normKey(q);
    let list = ev.sectors;
    if (needle) list = list.filter(s => SK.util.normKey(`${s.code} ${s.name}`).includes(needle));
    else if (!showAllSectors && !hand) list = list.filter(s => s.wanted || (s.summary && s.summary.available > 0));
    return list.slice().sort((a, b) => (b.wanted - a.wanted) || ((b.summary?.available || 0) - (a.summary?.available || 0)) || String(a.code).localeCompare(String(b.code), 'en', { numeric: true }));
  });

  /* the stage (docs/plans/listing-score.md 7): Passed / Undo passed, for the whole team */
  let pinning = $state(false);
  async function pin(passed) {
    pinning = true;
    try {
      await setStagePin(key, passed);
      store.toast(passed ? `#${ev.num} ${ev.info.name} is Passed, for the whole team` : `#${ev.num} ${ev.info.name} is no longer Passed`);
    } catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { pinning = false; }
  }
  /* the score stored with its newest viagogo scan */
  const stored = $derived(ev && ev.vgScans ? listScore(ev.vgScans) : null);
  const storedPlus = $derived(!!(ev && ev.vgScans && ev.vgScans.latest && ev.vgScans.latest.summary && ev.vgScans.latest.summary.score && ev.vgScans.latest.summary.score.plus));

  /* ---------------- Price watch ----------------
   * The extension's docs/plans/price-watch.md: your price watch PC compares
   * your viagogo listings here with the cheapest competitors in their
   * section and tells you when one is ahead. Yours only. Here: on or off,
   * how often, its line, each listing's latest comparison and Update price. */
  const PW = SK.pricewatch;
  let pwBusy = $state('');
  const pwValue = $derived(ev && ev.priceWatch ? (!ev.priceWatch.ticked ? 'off' : ev.priceWatch.own ? String(ev.priceWatch.every) : '') : 'off');
  async function pwSet(val) {
    pwBusy = 'set';
    try {
      const on = val !== 'off';
      await setPriceWatch(key, on, on ? (val === '' ? null : Number(val)) : undefined);
      const pc = v.priceWatch && v.priceWatch.device;
      store.toast(!on ? `Price watch off for #${ev.num}` : !pc ? 'Price watch on: pick your price watch PC in Settings → Price watch to start it' : `Price watch on: ${pc.name} compares your listings here`);
    } catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { pwBusy = ''; }
  }
  async function pwPress(l) {
    pwBusy = l.id;
    try {
      await requestPriceUpdate(l.cmp.id);
      store.toast(`Asked: listing ${l.id} to ${PW.cash(Number(l.cmp.suggest), l.cmp.currency)}. Your price watch PC changes it now.`);
    } catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { pwBusy = ''; }
  }
  const pwAhead = c => (!c ? 'not compared yet' : !c.ahead_n ? `cheapest in ${c.section} · ${PW.cash(Number(c.own_shown), c.currency)} shown`
    : `${plural(c.ahead_n, 'listing')} ahead · cheapest ${PW.cash(Number(c.best ? c.best.shown : 0), c.currency)} vs your ${PW.cash(Number(c.own_shown), c.currency)}`);

  /* ---------------- automatic scans ----------------
   * The extension's docs/plans/listing-scans.md: PCs scan the event's
   * viagogo and StubHub pages in a background tab on a schedule. Here: how
   * often (its own, or the team's), what the scans read (D4, D5, D16, D27),
   * and which of its pages are on the schedule (D35: a page joins once
   * someone scans it by hand in the PC drawer). */
  const LS = SK.listScan;
  let lsBusy = $state(false);
  let picking = $state(null);            // the sectors being picked (a Set of codes), or null
  let pickQ = $state('');
  let enrolled = $state(null);           // listScanPages' answer, null until read
  let enrolledFailed = $state(false);
  const pagesSig = $derived(ev && ev.listScan ? ev.listScan.pages.map(p => p.market + ':' + p.ids.join(',')).join('|') : '');
  $effect(() => {
    const k = key;
    if (!pagesSig) { enrolled = []; return; }
    let gone = false;
    enrolledFailed = false;
    untrack(() => listScanPages(k)
      .then(x => { if (!gone) enrolled = x; })
      .catch(() => { if (!gone) { enrolled = null; enrolledFailed = true; } }));
    return () => { gone = true; };
  });
  const enrolledOf = (market, id) => (enrolled ? enrolled.find(p => p.market === market && p.id === id) || null : null);
  const everyValue = $derived(ev && ev.listScan ? (ev.listScan.setting.every === null ? 'team' : String(ev.listScan.setting.every)) : 'team');
  const scopeShown = $derived(picking ? 'picked' : ev && ev.listScan ? ev.listScan.setting.scope : 'all');
  const scopeOption = k => (k === 'picked' ? (ev.listScan.setting.scope === 'picked' ? `Picked sectors (${ev.listScan.setting.codes.length})` : 'Pick sectors…') : LS.SCOPE_LABELS[k]);
  function lsSaid(s) {
    const min = LS.minutesOf({ extra: { listScan: s } }, v.settings);
    if (!min) return `Automatic scans of #${ev.num} are off`;
    return `Automatic scans of #${ev.num}: ${LS.everyText(min, s.every === null)} · ${s.scope === 'picked' ? `${s.codes.length} picked` : LS.SCOPE_LABELS[s.scope].toLowerCase()}`;
  }
  async function lsSave(change) {
    lsBusy = true;
    try {
      const s = await setEventListScan(key, change);
      store.toast(lsSaid(s));
      return true;
    } catch (e) { store.toast(e.message, { tone: 'bad' }); return false; } finally { lsBusy = false; }
  }
  const setEvery = val => lsSave({ every: val === 'team' ? null : Number(val) });
  /* the PC that runs them (the extension's docs/plans/scan-devices.md P11) */
  async function setPc(id) {
    lsBusy = true;
    try {
      const r = await setEventScanDevice(key, id);
      const pc = r.device ? (ev.listScan.pcs || []).find(p => p.id === r.device) : null;
      store.toast(!r.device ? `Automatic scans of #${ev.num} are back with the team's PCs`
        : `Automatic scans of #${ev.num} run on ${pc ? pc.label.split(' · ')[0] : 'that PC'}${pc && !pc.can ? ": it can't scan now, so the team's PCs do until it can" : ''}`);
    } catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { lsBusy = false; }
  }
  function setScope(k) {
    if (k === 'picked') { openPick(); return; }
    picking = null;
    lsSave({ scope: k });
  }
  function openPick() {
    pickQ = '';
    picking = new Set(ev.listScan.setting.scope === 'picked' ? ev.listScan.setting.codes.map(c => SK.util.normKey(c)) : []);
  }
  function togglePick(codes, on) {
    const n = new Set(picking);
    for (const c of codes) { const k = SK.util.normKey(c); if (on) n.add(k); else n.delete(k); }
    picking = n;
  }
  async function savePick() {
    const codes = ev.sectors.filter(s => picking.has(SK.util.normKey(s.code))).map(s => s.code);
    if (!codes.length) { store.toast('Pick at least one sector.', { tone: 'bad' }); return; }
    if (await lsSave({ scope: 'picked', codes })) picking = null;
  }
  /* the sectors to pick from, by their venue's stand (no stand last) */
  const standOf = $derived(ev ? LS.standsOf(ev, ev.venue) : {});
  const pickGroups = $derived.by(() => {
    if (!picking || !ev) return [];
    const k = SK.util.normKey(pickQ);
    const by = new Map();
    for (const s of ev.sectors) {
      if (k && !SK.util.normKey(`${s.code} ${s.name}`).includes(k)) continue;
      const st = standOf[s.code] || '';
      if (!by.has(st)) by.set(st, []);
      by.get(st).push(s);
    }
    const num = (a, b) => String(a).localeCompare(String(b), 'en', { numeric: true });
    return [...by.entries()].sort(([a], [b]) => (a ? 0 : 1) - (b ? 0 : 1) || num(a, b))
      .map(([stand, list]) => ({ stand, list: list.sort((a, b) => num(a.code, b.code)) }));
  });

  async function archive() {
    try {
      await setArchived(key, !ev.archived);
      store.toast(ev.archived ? 'Event archived' : 'Event back in the list');
    } catch (e) { store.toast(e.message, { tone: 'bad' }); }
  }

  /* Delete: only while nobody on the team has an open request, a lot, a
   * listing or a sale on it (schema.sql delete_event); else it says what is
   * there and offers Archive (for you only) */
  let inUse = $state('');
  let deleting = $state(false);
  async function remove() {
    if (!confirm(`Delete #${ev.num} ${ev.info.name} for the whole team?`)) return;
    deleting = true;
    inUse = '';
    try {
      const name = `#${ev.num} ${ev.info.name}`;
      const res = await deleteEvent(key);
      if (res.deleted === false) { inUse = SK.events.inUseText(res); return; }
      store.toast(`${name} deleted`);
      router.back('#/events');
    } catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { deleting = false; }
  }
</script>

<Page title={ev ? ev.info.name : 'Event'} subtitle={ev ? `[${ev.num}] · ${ev.siteLabel}` : ''}
  back={() => router.back('#/events')} wide>
  {#snippet actions()}
    {#if ev}
      {#if ev.url}<a class="icon-btn" href={ev.url} target="_blank" rel="noopener" aria-label="Open on {ev.siteLabel}"><Icon name="external" /></a>{/if}
      <button class="icon-btn" onclick={() => router.openSheet({ kind: 'event', eventKey: key })} aria-label="Edit event"><Icon name="edit" /></button>
      {#if !hand}<button class="icon-btn" onclick={() => router.go(href.add(key))} aria-label="Add a request"><Icon name="plus" /></button>{/if}
    {/if}
  {/snippet}

  <Banners />

  {#if !v}
    <div class="skeleton"></div>
  {:else if !ev}
    <div class="empty"><p>This event is no longer tracked.</p><a class="btn" href="#/events">All events</a></div>
  {:else}
    <!-- a wide page: what to act on (the requests, buying, sections, sales) in
         the main column; the map, stored scans, scan settings and price watch
         beside it. On a phone the side follows the main column. -->
    <div class="evp">
    <div class="evp-main">
    <!-- when and where, split from the site's title -->
    <!-- its picture behind (2026-12-23: the team's, or its type's art), as on its Events card -->
    <div class="facts" title={ev.title}>
      <EventCover url={ev.imageUrl} kind={ev.kind} />
      <span class="facts-shade"></span>
      <button class="pic-btn" type="button" onclick={() => router.openSheet({ kind: 'eventImage', eventKey: key })}
        aria-label="Set this event's picture" title="Set this event's picture"><Icon name="image" size={16} /> <span>Picture</span></button>
      <DateTile time={ev.time} size="lg" />
      <div class="facts-body">
        <b class="when">{ev.time !== null ? longDay(ev.time) : 'No date yet'}</b>
        {#if ev.info.time || ev.time !== null}
          <span class="line"><Icon name="clock" size={15} />
            {#if ev.info.time}<b class="hm">{ev.info.time}</b>{/if}
            {#if ev.time !== null}<span class="rel" class:past={/ago|yesterday/.test(fromToday(ev.time))}>{fromToday(ev.time)}</span>{/if}
          </span>
        {/if}
        {#if ev.tba && !ev.info.time}<span class="line"><Icon name="clock" size={15} />time TBA</span>{/if}
        {#if ev.info.venue}<span class="line venue"><Icon name="pin" size={15} /><span>{ev.info.venue}</span></span>{/if}
        {#if ev.venue && ev.venue.tz !== SK.events.DEFAULT_TZ}<span class="muted small">local time, {ev.venue.tz}</span>{/if}
        {#if ev.status !== 'scheduled'}<span><span class="pill bad">{ev.statusLabel}</span></span>{/if}
      </div>
    </div>

    <div class="chips">
      {#if ev.vgEventId}<a class="chip sell" href={'https://www.viagogo.com/E-' + ev.vgEventId} target="_blank" rel="noopener" title="This event's page on viagogo">viagogo event <Icon name="external" size={14} /></a>{/if}
      {#if ev.sellUrl}<a class="chip sell" href={ev.sellUrl} target="_blank" rel="noopener" title="viagogo's own Sell page for this event">Sell on viagogo <Icon name="external" size={14} /></a>{/if}
      {#if ev.shSellUrl}<a class="chip sell" href={ev.shSellUrl} target="_blank" rel="noopener" title="StubHub's own Sell page for this event">Sell on StubHub <Icon name="external" size={14} /></a>{/if}
      <!-- Features per event: your checklist (watch seats, alerts, viagogo reminder and pushes) -->
      <button class="chip feat" class:on={ev.features && ev.features.any} type="button" onclick={() => router.openSheet({ kind: 'features', eventKey: key })}
        title="Your features on this event: watch its seats, its alerts, the viagogo reminder and pushes">{#if ev.features && ev.features.any}<Icon name="check" size={14} />{/if} Features</button>
      {#each ev.links.filter(l => l.href && !(l.market === 'viagogo' && l.id === ev.vgEventId)) as l (l.market + l.id + l.url)}
        <a class="chip" href={l.href} target="_blank" rel="noopener">{SK.events.MARKETS[l.market]}{l.id ? ` ${l.id}` : ''} <Icon name="external" size={14} /></a>
      {/each}
      {#if ev.ticketUrl}<a class="chip" href={ev.ticketUrl} target="_blank" rel="noopener" title="Where the tickets are sold first">Original tickets <Icon name="external" size={14} /></a>{/if}
      {#if hand}
        <span class="chip">{ev.kindLabel} · no ticket site</span>
      {:else}
        <span class="chip"><Icon name="refresh" size={14} /> {ev.lastScanAt ? `scanned ${ago(ev.lastScanAt)}` : 'never scanned'}{ev.lastScanBy ? ` by ${ev.lastScanBy}` : ''}</span>
        <span class="chip">{ev.autoEvery ? `auto-check every ${ev.autoEvery} min` : 'auto-check off'}</span>
        {#if ev.scanner}<span class="chip accent">{ev.scanner} is scanning</span>{/if}
      {/if}
    </div>
    {#if ev.features && ev.features.who}<p class="feat-line">{ev.features.who}</p>{/if}

    <!-- the stage, and the score stored with its newest viagogo scan (listing-score.md 7, 8) -->
    <div class="stage-line">
      <span class="muted">Stage</span> <b class="lane-{ev.lane}">{ev.laneLabel}</b>
      {#if hand}
        <button class="btn small" onclick={() => pin(!ev.pinned)} disabled={pinning}
          title={ev.pinned ? 'Back to the stage the team sees' : 'Passed, for the whole team: it stays so until a team listing appears or goes, or the event gets tracked'}>{ev.pinned ? 'Undo passed' : 'Passed'}</button>
      {/if}
      {#if stored !== null}
        <a class="chip score sc-{SK.score.band(stored)}" href={href.vg(ev.vgScans.vgEventId)} title="The score stored with its newest viagogo scan: open its scans">Score {SK.score.text(stored, storedPlus)}</a>
      {/if}
    </div>

    {#if ev.warnings.length}
      <div class="banner low"><span>{#each ev.warnings as w}<span class="warn-line">{w}</span>{/each}
        <button class="btn small" onclick={() => router.openSheet({ kind: 'event', eventKey: key })}>Edit event</button></span></div>
    {/if}
    {#if ev.namesWarning}
      <!-- the team's section names: viagogo names no sector is known for (the Sectors tab maps them) -->
      <div class="banner low names-warn"><span>{ev.namesWarning}: their listings count in no sector.
        <button class="btn small" onclick={() => { pick('sectors'); requestAnimationFrame(toTabs); }}>Map them</button></span></div>
    {/if}
    {#if ev.notes}<p class="notes">{ev.notes}</p>{/if}

    {#if ev.health && ev.health.failing}
      <div class="banner bad"><span><b>Scans failing since {clock(ev.health.firstFailAt)}</b>{ev.health.lastError || ''}</span></div>
    {/if}

    <div class="tab-anchor" bind:this={anchor}></div>
    <div class="tabs" bind:this={strip} role="tablist" aria-label="Event sections">
      {#each TABS as [k, label, n] (k)}
        <button role="tab" aria-selected={cur === k} class:on={cur === k} onclick={() => pick(k)}>{label}{#if n}<span class="num">{n}</span>{/if}</button>
      {/each}
    </div>

    {#if cur === 'requests'}
      {#if present.length > 1}
        <div class="filters" role="group" aria-label="Show requests by status">
          <button class:on={only === 'all'} onclick={() => (only = 'all')}>All <span class="num">{open.length}</span></button>
          {#each present as t (t.key)}
            <button class="{t.key}" class:on={only === t.key} onclick={() => (only = only === t.key ? 'all' : t.key)}>
              {t.label} <span class="num">{tally[t.key]}</span>
            </button>
          {/each}
        </div>
      {/if}
      {#if shown.length}<RequestList list={shown} />{/if}
      {#if !open.length}
        <a class="add-card" href={href.add(key)}><Icon name="plus" size={20} /> Add a request</a>
      {/if}
      {#if ev.teamOpen > ev.open}
        <p class="muted small">Teammates have {plural(ev.teamOpen - ev.open, 'open request')} here too ({ev.otherOwners.join(', ')}).</p>
      {/if}
      {#if done.length}
        <h2 class="section-title">Done · {done.length}</h2>
        <RequestList list={done} label="Done requests" />
      {/if}
    {:else if cur === 'buy'}
      <StockCard {ev} />
      <BuysCard {ev} />

      <!-- what a ticket costs in each sector: Add purchase fills its price from here -->
      <div class="group prices">
        <button class="row" onclick={() => router.openSheet({ kind: 'prices', eventKey: key })}>
          <span class="grow"><span class="title">Price list</span>
            <span class="sub">{ev.sectors.filter(s => s.price).length} of {ev.sectors.length} sectors priced</span></span>
          <Icon name="chev" size={18} />
        </button>
      </div>
    {:else if cur === 'sold'}
      <!-- viagogo's "just sold" toasts for this event, saved by the extension on its sell pages -->
      <h2 class="section-title">Last sales on viagogo{ev.lastSales.length ? ` · ${ev.lastSales.length}` : ''}</h2>
      {#if lsIds.length}
        <div class="ls-ask">
          <button class="btn small primary" onclick={lsPress} disabled={lsPressing || lsWaiting || !store.online || store.demo}
            title="A PC asks viagogo for this event's latest sale now: saved if it is new, skipped if it is the one already saved">
            {lsPressing ? 'Asking…' : lsWaiting ? 'Asking viagogo…' : 'Get last sale now'}</button>
          {#each lsAsks as a (a.id)}
            {@const line = lsLine(a)}
            <p class="small ls-line {line.tone}">{line.text}</p>
          {/each}
        </div>
      {/if}
      {#if ev.lastSales.length}
        <div class="filters" role="group" aria-label="Which sales">
          {#each PERIODS as [k, label] (k)}
            <button class:on={soldPeriod === k} onclick={() => (soldPeriod = k)}>{label}</button>
          {/each}
        </div>
        {#if soldSectors.length > 1}
          <div class="filters" role="group" aria-label="Sales per sector: pick one or more">
            <button class:on={!soldPicked.length} aria-pressed={!soldPicked.length} onclick={() => (soldSecs = { key, keys: [] })}>All sectors</button>
            {#each soldSectors as s (s.key)}
              {@const d = SK.layouts.display(s.section)}
              <button class:on={soldPicked.includes(s.key)} aria-pressed={soldPicked.includes(s.key)} class:dim={!s.tickets}
                title={`${d.title || s.section}: ${plural(s.tickets, 'ticket')} in this period · tap again to take it off; several can be on`}
                onclick={() => toggleSoldSector(s.key)}>{d.text || s.section} <span class="num">{s.tickets}</span></button>
            {/each}
          </div>
        {/if}
        {#if venue}
          <a class="sold-map" href={href.map(key, 'sold')} aria-label="Open the sales map: tap a section for its sales">
            <div class="pic"><StadiumMap {venue} event={ev} sold={soldBySection} groups={soldGroups} interactive={false} /></div>
            <div class="cap">
              <span><b>{plural(soldTickets, 'ticket')} in {plural(soldList.length, 'sale')}</b>
                <span class="muted small">Tickets sold per section, darker for more{offMap ? ` · ${offMap} not on the map` : ''} · tap to pick a section</span></span>
              <span class="legend" aria-hidden="true"><i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i></span>
            </div>
          </a>
        {/if}
      {/if}
      <div class="filters sold-view" role="group" aria-label="Show the sales as">
        <button class:on={soldView === 'list'} aria-pressed={soldView === 'list'} onclick={() => setSoldView('list')}>List</button>
        <button class:on={soldView === 'charts'} aria-pressed={soldView === 'charts'} onclick={() => setSoldView('charts')}>Charts</button>
      </div>
      {#if soldView === 'charts'}
        <SoldCharts sales={soldList} all={ev.lastSales} toUsd={v.toUsd} />
      {:else if ev.lastSales.length && !soldList.length}
        <p class="muted small sold-note">No sale {soldPicked.length ? `in ${soldPicked.length === 1 ? 'this sector' : 'these sectors'} ` : ''}in this period.</p>
      {:else}
        <LastSales sales={soldList} />
      {/if}
      {#if ev.lastSales.length}
        <p class="muted small sold-note">The time is when the sale was first read. {soldView === 'charts' ? 'Prices are per ticket, in dollars: tap a dot, a bar or a sector for its figures; the List shows every sale.' : 'The price is the one viagogo showed for the sale, with what each ticket comes to under it.'}</p>
      {/if}
    {:else}
      <div class="sectors-tab">
        <NamesCheck {ev} />
        <input class="input" type="search" placeholder="Find a sector (E106, tribuna…)" bind:value={q} enterkeyhint="search" />
        <div class="group sectors grid-rows">
          {#each sectors as s (s.id)}
            <button class="row" onclick={() => router.openSheet({ kind: 'sector', eventKey: key, sectorId: s.id })}>
              <span class="code">{s.code}</span>
              <span class="grow">
                <span class="sub">{s.name !== s.code ? s.name : ''}</span>
              </span>
              {#if s.wanted}<span class="pill accent num">{s.wanted} wanted</span>{/if}
              <span class="free num {s.summary ? (s.summary.available ? 'ok' : 'muted') : 'muted'}">
                {s.summary ? (s.summary.unmapped ? 'no map' : `${s.summary.available} free`) : '—'}
              </span>
            </button>
          {:else}
            <div class="row muted small">{q ? 'No sector matches.' : hand ? 'Its venue has no sections yet: add them under Settings → Venues.' : 'No sector with free seats in the last scans.'}</div>
          {/each}
        </div>
        {#if !q && !hand}
          <button class="btn small linkish" onclick={() => (showAllSectors = !showAllSectors)}>
            {showAllSectors ? 'Only sectors with seats' : `Show all ${ev.sectors.length} sectors`}
          </button>
        {/if}
      </div>
    {/if}

    </div>
    <aside class="evp-side" aria-label="The event's map, stored scans and settings">
    {#if venue}
      <a class="stadium" href={href.map(key)} aria-label="Open the {venue.name} map">
        <div class="pic"><StadiumMap {venue} event={ev} requests={mine} listings={myListings} groups={listedGroups} interactive={false} /></div>
        <div class="cap"><span><b>{venue.name}</b><span class="muted small">Free seats, your requests and listings by section</span></span><span class="open">Open map <Icon name="chev" size={16} /></span></div>
      </a>
    {/if}

    <!-- the team's stored scans of its viagogo and StubHub pages (from the PC drawers), and their daily records -->
    {#if ev.vgScans || ev.shScans}
      <div class="group vgscans">
        {#each [ev.vgScans, ev.shScans].filter(Boolean) as g (g.key)}
          <a class="row" href={href.vg(g.key)}>
            <span class="grow"><span class="title">{g.platform} listings</span>
              <span class="sub">{#if g.latest}stored {when(g.latest.at)} · {plural(g.latest.listings, 'listing')}{g.scans.length > 1 ? ' · what changed since the one before' : ''}{:else}{plural(g.days.length, 'daily record')}{/if}</span></span>
            <Icon name="chev" size={18} />
          </a>
        {/each}
      </div>
    {/if}

    <!-- automatic scans: how often PCs scan its viagogo and StubHub pages, and what they read -->
    {#if ev.listScan && ev.listScan.pages.length}
      {@const L = ev.listScan}
      <details class="group autoscan fold">
        <summary class="as-head">
          <b>Automatic scans</b>
          <span class="muted small">{ev.status === 'cancelled' ? 'not while cancelled' : L.every ? L.everyText : 'off'}{L.lastAt ? ` · last stored ${ago(L.lastAt)}${L.lastBy ? ' by ' + L.lastBy : ''}` : ''}</span>
        </summary>
        <div class="as-two">
          <label class="field"><span>How often</span>
            <select class="input" value={everyValue} onchange={e => setEvery(e.currentTarget.value)} disabled={lsBusy}>
              <option value="team">Team default ({LS.everyText(LS.teamMinutes(v.settings))})</option>
              {#each LS.EVERY_CHOICES as n (n)}<option value={String(n)}>{n ? LS.everyText(n).replace(/^every/, 'Every') : 'Off'}</option>{/each}
            </select></label>
          <label class="field"><span>What they read</span>
            <select class="input" value={scopeShown} onchange={e => setScope(e.currentTarget.value)} disabled={lsBusy}>
              {#each LS.SCOPES as k (k)}<option value={k}>{scopeOption(k)}</option>{/each}
            </select></label>
        </div>
        <label class="field" title="The PC that runs them, in a background tab (shared with the team). Its 'Take part in scheduled listing scans' switch must be on. While it is offline (15 min) or can't scan, the team's PCs take over and its owner is told."><span>Which PC scans</span>
          <select class="input" value={L.device || ''} onchange={e => setPc(e.currentTarget.value)} disabled={lsBusy}>
            <option value="">The team's PCs (none picked)</option>
            {#each L.pcs as p (p.id)}<option value={p.id}>{p.label}</option>{/each}
            {#if L.device && !L.pcs.some(p => p.id === L.device)}<option value={L.device}>A PC no longer on the list</option>{/if}
          </select></label>
        {#if L.pc && L.pc.text && L.every}
          <p class="small as-line" class:as-warn={L.pc.mode === 'takeover'}>{L.pc.mode === 'takeover' ? L.pc.text : `Scans run ${L.pc.text}`}</p>
        {/if}
        {#if L.setting.scope === 'picked' && !picking}
          <p class="small as-line">{SK.listScan.scopeText({ kind: 'picked', codes: L.setting.codes })} <button class="btn small" onclick={openPick} disabled={lsBusy}>Sectors…</button></p>
        {/if}
        {#if L.setting.scope === 'stands' && !L.stands}
          <p class="small muted as-line">Its venue has no stands yet: give its sections their stands in the venue (Settings → Venues) for this to read anything.</p>
        {/if}
        {#if picking}
          <div class="as-pick">
            {#if !ev.sectors.length}
              <p class="small muted">This event has no sectors to pick: give its venue its sections first.</p>
            {:else}
              <input class="input" type="search" placeholder="Search a sector" bind:value={pickQ} />
              <div class="as-list">
                {#each pickGroups as g (g.stand)}
                  {@const all = g.list.every(s => picking.has(SK.util.normKey(s.code)))}
                  <label class="as-stand"><input type="checkbox" checked={all} onchange={e => togglePick(g.list.map(s => s.code), e.currentTarget.checked)} /> {g.stand || 'No stand'} <span class="muted">({g.list.length})</span></label>
                  {#each g.list as s (s.id)}
                    <label class="as-sec"><input type="checkbox" checked={picking.has(SK.util.normKey(s.code))} onchange={e => togglePick([s.code], e.currentTarget.checked)} /> <b>{s.code}</b>{#if s.name && s.name !== s.code} <span class="muted">{s.name}</span>{/if}</label>
                  {/each}
                {:else}
                  <p class="small muted">No sector matches "{pickQ.trim()}".</p>
                {/each}
              </div>
            {/if}
            <div class="as-actions">
              <span class="muted small grow">{plural(picking.size, 'sector')} picked</span>
              <button class="btn small" onclick={() => (picking = null)} disabled={lsBusy}>Cancel</button>
              <button class="btn small primary" onclick={savePick} disabled={lsBusy || !ev.sectors.length}>Save</button>
            </div>
          </div>
        {/if}
        {#each L.pages as p (p.market)}
          {#each p.ids as id (id)}
            {@const en = enrolledOf(p.market, id)}
            <div class="as-page">
              <MarketChip market={p.market} />
              <span class="grow">
                <span>{id} · {p.why ? `skipped: ${p.why}` : p.text}</span>
                <span class="muted small">{en ? (en.enrolled ? `on the schedule since ${when(en.since)}` : 'Not on the schedule yet: scan it once by hand in the extension to start') : enrolledFailed ? 'Whether it is on the schedule could not be read' : ''}</span>
              </span>
            </div>
          {/each}
        {/each}
      </details>
    {/if}

    <!-- Price watch (yours): your listings here against the cheapest competitors in their section -->
    {#if ev.priceWatch}
      {@const P = ev.priceWatch}
      <div class="group autoscan pricewatch">
        <div class="as-head">
          <b>Price watch</b>
          <span class="muted small">yours only</span>
        </div>
        <label class="field" title="Your price watch PC compares your viagogo listings here with the cheapest competitors in their section, tells you when one is ahead, and offers Update price (Settings → Price watch)"><span>Price watch</span>
          <select class="input" value={pwValue} onchange={e => pwSet(e.currentTarget.value)} disabled={!!pwBusy || !store.online}>
            <option value="off">Off</option>
            <option value="">On · every {PW.settingsOf(v.settings).everyMin} min (your setting)</option>
            {#each PW.EVERY_CHOICES as n (n)}<option value={String(n)}>On · every {n} min</option>{/each}
          </select></label>
        {#if P.line}<p class="small as-line" class:as-warn={P.state === 'waiting'}>{P.line}</p>{/if}
        {#if P.ticked}
          {#each P.listings as l (l.id)}
            <div class="as-page">
              <span class="grow">
                <span>{l.section || '—'} · {l.id} · {PW.cash(Number(l.price), l.currency)} listed</span>
                <span class="muted small">{pwAhead(l.cmp)}{l.cmp ? ` · ${when(Date.parse(l.cmp.at))}` : ''}{l.job && (l.job.status === 'queued' || l.job.status === 'running') ? ` · updating to ${PW.cash(Number(l.job.to_price), l.job.currency)}…` : l.job && l.job.status === 'failed' && l.cmp && String(l.job.comparison_id) === String(l.cmp.id) ? ` · update failed: ${PW.reasonText(l.job.reason)}` : ''}</span>
              </span>
              {#if l.button}<button class="btn small primary" onclick={() => pwPress(l)} disabled={!!pwBusy || !store.online}>{l.button}</button>{/if}
            </div>
          {/each}
        {/if}
      </div>
    {/if}

    {#if hand}
      <!-- phase 3: merge it into the ticket-site event a PC has added -->
      {#if twin}<div class="banner low twin"><span>{twin}</span></div>{/if}
      <button class="btn block merge" onclick={() => router.openSheet({ kind: 'merge', from: key })}><Icon name="ticket" size={18} /> Same as a tracked event…</button>
    {/if}
    {#if inUse}<div class="banner low in-use"><span>{inUse}</span></div>{/if}
    <button class="btn block archive" onclick={archive}><Icon name="archive" size={18} /> {ev.archived ? 'Unarchive' : 'Archive for me'}</button>
    <button class="btn block danger remove" onclick={remove} disabled={deleting}><Icon name="trash" size={18} /> {deleting ? 'Deleting…' : 'Delete event'}</button>
    </aside>
    </div>
  {/if}
</Page>

<style>
  /* the hero: the event's picture blurred and darkened under when and where */
  .facts {
    position: relative; isolation: isolate; overflow: hidden; min-height: 150px;
    display: flex; align-items: center; gap: 14px; margin-top: 14px; padding: 18px 16px;
    background: #0d0f14; border-radius: 12px; color: #fff; text-shadow: 0 1px 3px rgba(0, 0, 0, .6);
  }
  .facts :global(.cover) { z-index: -2; filter: blur(4px) brightness(.5) saturate(1.15); transform: scale(1.08); }
  .facts-shade { position: absolute; inset: 0; z-index: -1; background: linear-gradient(90deg, rgba(0, 0, 0, .45), rgba(0, 0, 0, .1)); }
  .facts :global(.tile) { background: rgba(20, 22, 28, .78); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .14), 0 2px 8px rgba(0, 0, 0, .35); text-shadow: none; }
  .facts :global(.tile .wd) { color: rgba(255, 255, 255, .7); }
  .facts .muted { color: rgba(255, 255, 255, .7); }
  .pic-btn {
    position: absolute; right: 10px; bottom: 10px; display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px;
    border: 0; border-radius: 99px; cursor: pointer; font: inherit; font-size: var(--fs-sm); font-weight: 600; text-shadow: none;
    color: #fff; background: rgba(0, 0, 0, .45); backdrop-filter: blur(6px);
  }
  .pic-btn:hover, .pic-btn:focus-visible { background: rgba(0, 0, 0, .7); }
  @media (max-width: 420px) { .pic-btn span { display: none; } }
  .facts-body { display: grid; gap: 4px; min-width: 0; padding-right: 40px; }
  .when { font-size: 17px; font-weight: 650; letter-spacing: -.01em; }
  .line { display: flex; align-items: center; gap: 6px; font-size: 15px; color: var(--muted); min-width: 0; }
  .facts .line { color: rgba(255, 255, 255, .82); }
  .facts .hm { color: #fff; }
  .facts .rel { color: #9cc0ff; }
  .facts .rel.past { color: rgba(255, 255, 255, .7); }
  .line :global(svg) { flex: none; }
  .hm { color: var(--ink); font-weight: 650; font-variant-numeric: tabular-nums; }
  .rel { color: var(--accent); font-weight: 600; }
  .rel.past { color: var(--muted); font-weight: 400; }
  .hm + .rel::before { content: '·'; color: var(--muted); margin-right: 6px; font-weight: 400; }
  .venue span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .stadium { display: block; margin-top: 14px; border-radius: var(--r-card); overflow: hidden; background: var(--panel); border: 1px solid var(--line); color: var(--ink); }
  .stadium:active { filter: brightness(.97); }
  .pic { height: 210px; background: var(--map-bg); padding: 6px; }
  .cap { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 14px; border-top: 1px solid var(--line); }
  .cap > span:first-child { display: grid; }
  .open { display: inline-flex; align-items: center; gap: 2px; color: var(--accent); font-weight: 650; font-size: 14px; white-space: nowrap; }
  .vgscans { margin-top: 12px; }
  .vgscans .title, .vgscans .sub { display: block; }
  .autoscan { margin-top: 12px; padding: 12px 14px; display: grid; gap: 10px; }
  .as-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; }
  .as-two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .as-line { margin: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; }
  .as-warn { color: var(--low); }
  .as-pick { display: grid; gap: 8px; border-top: 1px solid var(--line); padding-top: 10px; }
  .as-list { max-height: 320px; overflow: auto; display: grid; gap: 2px; }
  .as-stand { font-weight: 650; margin-top: 6px; display: flex; align-items: center; gap: 6px; }
  .as-sec { display: flex; align-items: center; gap: 6px; padding-left: 18px; font-size: 14px; }
  .as-actions { display: flex; align-items: center; gap: 8px; }
  .as-actions .grow { flex: 1; }
  .as-page { display: flex; align-items: flex-start; gap: 8px; font-size: 14px; border-top: 1px solid var(--line); padding-top: 8px; }
  .as-page .grow { display: grid; flex: 1; min-width: 0; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
  .stage-line { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin: 12px 2px 0; font-size: 14px; }
  .stage-line .lane-review, .stage-line .lane-passed { color: var(--muted); }
  .chip.score { font-weight: 700; }
  .chip.score.sc-bad { color: var(--bad); }
  .chip.score.sc-ok { color: var(--low); }
  .chip.score.sc-good { color: var(--ok); }
  .chip { display: inline-flex; align-items: center; gap: 5px; padding: 5px 10px; border-radius: 99px; background: var(--panel); font-size: 13px; color: var(--muted); border: 1px solid var(--line); }
  .chip.accent { background: var(--accent-soft); color: var(--accent); }
  .chip.feat { border: 0; font: inherit; font-size: 13px; cursor: pointer; }
  .chip.feat.on { background: var(--accent-soft); color: var(--accent); font-weight: 650; }
  .feat-line { margin: 8px 2px 0; font-size: 13px; color: var(--muted); }
  .warn-line { display: block; }
  .warn-line + .btn, .warn-line:last-of-type + .btn { margin-top: 8px; }
  .names-warn { margin-top: 12px; }
  .names-warn .btn { margin-left: 6px; }
  .notes { margin: 12px 4px 0; white-space: pre-wrap; color: var(--muted); font-size: 14px; }
  .in-use { margin-top: 18px; }
  .twin { margin-top: 28px; }
  .merge { margin-top: 28px; }
  .twin + .merge { margin-top: 8px; }
  .merge + .in-use, .merge + .archive { margin-top: 8px; }
  .remove { margin-top: 8px; }
  .chip.sell { background: var(--accent); color: var(--bg); font-weight: 650; box-shadow: none; }
  .chip.sell:active { filter: brightness(.92); }
  /* the tabs under the map: stuck under the top bar while the page scrolls */
  .tabs {
    position: sticky; top: calc(48px + var(--safe-t)); z-index: 4;
    display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 3px;
    margin: 16px calc(-16px - var(--safe-r)) 12px calc(-16px - var(--safe-l));
    padding: 8px calc(16px + var(--safe-r)) 8px calc(16px + var(--safe-l));
    background: var(--bar); border-bottom: 1px solid var(--line);
    -webkit-backdrop-filter: saturate(180%) blur(20px); backdrop-filter: saturate(180%) blur(20px);
  }
  .tabs button {
    display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 38px;
    border: 0; border-radius: 10px; background: var(--softer); color: var(--muted);
    font: inherit; font-size: 15px; font-weight: 650; cursor: pointer; transition: background .2s, color .2s;
  }
  .tabs button .num { font-size: 12.5px; font-weight: 700; padding: 1px 7px; border-radius: 99px; background: var(--panel); color: var(--muted); }
  .tabs button.on { background: var(--ink); color: var(--bg); }
  .tabs button.on .num { background: var(--bg); color: var(--ink); }
  /* four tabs on a narrow phone: smaller, and the counts go first */
  @media (max-width: 420px) {
    .tabs button { font-size: 14px; gap: 4px; }
    .tabs button .num { padding: 1px 5px; font-size: 11.5px; }
  }
  @media (max-width: 370px) { .tabs button .num { display: none; } }
  .sold-note { margin-top: 8px; }
  .ls-ask { display: grid; justify-items: start; gap: 6px; margin: 0 0 12px; }
  .ls-ask .ls-line { margin: 0; color: var(--muted); }
  .ls-ask .ls-line.ok { color: var(--ok); }
  .ls-ask .ls-line.warn { color: var(--bad); }
  .sold-map { display: block; color: inherit; text-decoration: none; margin: 4px 0 12px; border-radius: var(--r-card); overflow: hidden; background: var(--panel); border: 1px solid var(--line); }
  .sold-map .pic { height: 240px; }
  .sold-map .cap span:first-child { display: grid; }
  .legend { display: inline-flex; gap: 3px; flex: none; }
  .legend i { width: 14px; height: 10px; border-radius: 2px; }
  .legend .h1 { background: color-mix(in srgb, var(--s-low) 35%, var(--sec-zero)); }
  .legend .h2 { background: color-mix(in srgb, var(--s-low) 65%, var(--sec-zero)); }
  .legend .h3 { background: color-mix(in srgb, var(--s-bad) 70%, var(--s-low)); }
  .legend .h4 { background: var(--s-bad); }
  .sectors-tab { display: grid; }
  .filters { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; margin: 0 0 10px; padding-bottom: 2px; }
  .filters::-webkit-scrollbar { display: none; }
  .filters button {
    flex: none; display: inline-flex; align-items: center; gap: 6px; min-height: 34px; padding: 0 12px;
    border: 0; border-radius: 99px; background: var(--panel); border: 1px solid var(--line);
    font: inherit; font-size: 14px; font-weight: 600; color: var(--ink); cursor: pointer;
  }
  .filters button .num { color: var(--muted); font-weight: 500; }
  .filters button.on { background: var(--ink); color: var(--bg); }
  .filters button.on .num { color: inherit; opacity: .7; }
  .filters button.dim:not(.on) { opacity: .5; }
  .filters button.bad.on { background: var(--badbg); color: var(--bad); box-shadow: inset 0 0 0 1.5px var(--bad); }
  .filters button.low.on { background: var(--lowbg); color: var(--low); box-shadow: inset 0 0 0 1.5px var(--low); }
  .filters button.ok.on { background: var(--okbg); color: var(--ok); box-shadow: inset 0 0 0 1.5px var(--ok); }
  .filters button.none.on { background: var(--nonebg); color: var(--none); box-shadow: inset 0 0 0 1.5px var(--none); }
  .filters button.bought.on { background: var(--boughtbg); color: var(--bought); box-shadow: inset 0 0 0 1.5px var(--bought); }
  .add-card { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 16px; border-radius: var(--r-card); border: 1.5px dashed var(--line); color: var(--accent); font-weight: 600; }
  .sectors { margin-top: 10px; }
  .prices { margin-top: 10px; }
  .prices .title, .prices .sub { display: block; }
  .code { font-weight: 700; min-width: 64px; }
  .free { font-weight: 600; font-size: 14px; }
  .linkish { margin-top: 10px; background: none; color: var(--accent); padding: 0; }
  .archive { margin-top: 28px; color: var(--muted); }

  /* with the sidebar the top bar no longer floats over the page: the strip sticks to the top, inside the gutter */
  @media (min-width: 768px) {
    .tabs { top: 0; margin-left: 0; margin-right: 0; padding-left: 0; padding-right: 0; background: var(--bg); }
  }
  /* the main column and the side (under it on a phone) */
  .evp { display: grid; gap: 0 var(--sp-5); align-items: start; }
  .evp-main, .evp-side { min-width: 0; }
  .evp-side { margin-top: 10px; }
  @container page (min-width: 1000px) {
    .evp { grid-template-columns: minmax(0, 1fr) minmax(320px, 380px); }
    .evp-side { margin-top: 0; }
    .tabs {
      top: 0; margin: 16px 0 12px; padding: 8px 0;
      background: var(--bg); -webkit-backdrop-filter: none; backdrop-filter: none;
    }
    .archive { margin-top: 16px; }
  }
  /* the automatic scans: settings, folded under their head line */
  .autoscan.fold { display: block; }
  .autoscan.fold[open] > .as-head { margin-bottom: 10px; }
  .autoscan.fold > :global(* + *) { margin-top: 10px; }
  .fold > summary { list-style: none; cursor: pointer; position: relative; padding-right: 24px; }
  .fold > summary::-webkit-details-marker { display: none; }
  .fold > summary::after {
    content: ''; position: absolute; right: 4px; top: 50%; width: 8px; height: 8px; margin-top: -6px;
    border-right: 2px solid var(--muted); border-bottom: 2px solid var(--muted); transform: rotate(45deg); transition: transform .2s;
  }
  .fold[open] > summary::after { transform: rotate(-135deg); margin-top: -2px; }
</style>
