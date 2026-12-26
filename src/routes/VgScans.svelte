<script>
  /* The team's stored event scans, viagogo's and StubHub's (the extension's
   * docs/plans/stubhub.md phase 2: StubHub scans are their own list, and a
   * listing gone is "removed", never sold). With no id: every event with a
   * stored scan or a daily record, filtered by platform. id: the group's
   * scanKey (viagogo's number, or sh-<StubHub's number>). With an id: the event's stored scans of
   * the last 7 days, as the PC drawer shows them — Listings (one scan, picked
   * in the list) with the drawer's filters, and Changes between the scans
   * ticked: two listing by listing, three or more side by side — and its
   * daily records (older days, rolled up on a PC). Scanning and storing
   * happen on a PC (viagogo's page can only be read there): on the team's
   * schedule in a background tab, or by hand. A scan may read some sectors
   * only (its scope chip); scans are compared on the sectors both read. Any
   * stored scan can be deleted, for the whole team (the scan after it has
   * its changes measured again). Only the scans shown or ticked are fetched
   * with their listings. The extension's docs/plans/team-scans.md and
   * docs/plans/listing-scans.md (D14, D36). */
  import Page from '../ui/Page.svelte';
  import Icon from '../ui/Icon.svelte';
  import { store } from '../lib/store.svelte.js';
  import { router, href } from '../lib/router.svelte.js';
  import { untrack } from 'svelte';
  import { money, plural, when, day, fromToday } from '../lib/fmt.js';
  import { QTYS, qtyLabel, SORTS, DIFF_KINDS, listingsOf, changesOf, timelineOf, sectorOf, qtyText, qtyWords, ordinal, currencyOf, daysTable, PLATS, mergedOf,
    scoreOf, teamListingsFor, listScore, sortGroups, namesShown, multText, faceInfo, listedText, multTitle } from '../lib/vgview.js';
  import MarketChip from '../ui/MarketChip.svelte';
  import { SK } from '../lib/sk.js';

  let { id = '' } = $props();

  const KEY = 'st:vgView';
  const DEFAULTS = { layout: 'sections', onlyMine: false, instant: false, sort: 'section', qty: 0, price: 0, stands: [], kind: 'all', onlyChanged: true, plat: 'all', minScore: 0, listSort: 'recent' };
  const read = () => { try { return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return Object.assign({}, DEFAULTS); } };
  let opts = $state(read());
  function set(changes) {
    opts = Object.assign({}, opts, changes);
    try { localStorage.setItem(KEY, JSON.stringify(opts)); } catch (e) { /* private mode */ }
  }
  let q = $state('');
  let tab = $state('listings');
  let shownId = $state('');              // the scan Listings shows (database id); '' = the newest
  let picked = $state(null);             // the scans Changes compares (database ids); null = the newest two
  let showAll = $state(false);           // the list shows every stored scan, not only the newest
  let allDays = $state(false);           // Daily records shows every day, not only the newest 14
  const DAYS_SHOWN = 14;
  let open = $state(new Set());          // sections opened
  const toggle = key => { const n = new Set(open); n.has(key) ? n.delete(key) : n.add(key); open = n; };
  const SHOWN = 8;

  const v = $derived(store.view);
  const group = $derived(v && id ? v.vgEvents.find(g => g.key === id) || null : null);
  /* StubHub's event: its own words (no instant download, nothing "sold") */
  const SH = $derived(!!group && group.market === 'stubhub');
  const PL = $derived(group ? group.platform : 'viagogo');
  /* the list: every platform, or one */
  let plat = $state('all');
  const hasSh = $derived(!!v && v.vgEvents.some(g => g.market === 'stubhub'));
  const listed = $derived(v ? v.vgEvents.filter(g => plat === 'all' || g.market === plat) : []);
  const ev = $derived(v && group && group.eventKey ? v.events.find(e => e.key === group.eventKey) || null : null);
  const bought = $derived(new Set(v ? v.listings.filter(l => l.state === 'bought' || l.reqStatus === 'BOUGHT').map(l => String(l.id)) : []));

  /* every stored scan, newest first, synced without its listings */
  const scans = $derived(group ? group.scans : []);
  const key = x => String(x.dbId);
  const shownMeta = $derived(scans.find(x => key(x) === shownId) || scans[0] || null);
  const pickedIds = $derived(picked ? picked.filter(k => scans.some(x => key(x) === k)) : scans.slice(0, 2).map(key));
  const togglePick = k => { picked = pickedIds.includes(k) ? pickedIds.filter(x => x !== k) : pickedIds.concat(k); };

  /* the listings of the scans shown or ticked, fetched once each */
  const rowsById = $derived(store.vgFull[id] || {});
  const need = $derived(tab === 'changes' ? (pickedIds.length > 1 ? pickedIds : []) : shownMeta ? [key(shownMeta)] : []);
  const missing = $derived(need.filter(k => !rowsById[k]));
  let loading = $state(false);
  let failed = $state('');
  $effect(() => {
    if (!missing.length || loading || failed) return;
    loading = true;
    failed = '';
    const ask = missing.slice();
    store.fetchVgScans(id, ask)
      .then(got => { if (ask.some(k => !got[k])) failed = 'A scan is no longer stored (deleted, or rolled up into a daily record).'; })
      .catch(e => { failed = e.message; })
      .finally(() => { loading = false; });
  });

  /* another scan shown or ticked: a failed fetch is tried again */
  $effect(() => { need.join(); failed = ''; });

  const scan = $derived(shownMeta ? rowsById[key(shownMeta)] || null : null);
  const compared = $derived(pickedIds.map(k => rowsById[k]).filter(Boolean).sort((a, b) => a.at - b.at));
  const ready = $derived(pickedIds.length > 1 && compared.length === pickedIds.length);
  const cur = $derived(currencyOf(scan || compared[compared.length - 1]));
  /* the listing score (docs/plans/listing-score.md), as the drawer shows it: worked out from
   * the tracked event's price list; with no tracked event, the score stored with the scan.
   * None on StubHub: its prices have neither viagogo's margin nor its cut (the drawer's scoreNow) */
  const S = $derived(scan && v && !SH ? scoreOf(scan, { ev, rates: (v.fx || {}).rates || {}, settings: v.settings.vgScore,
    teamListings: teamListingsFor(v, group.vgEventId, ev), scans, lastSales: ev ? ev.lastSales : null }) : null);
  const L = $derived(scan ? listingsOf(scan, Object.assign({}, opts, { q }, SH ? { instant: false } : {}), { ev, bought, market: group.market, score: S }) : null);
  const D = $derived(ready && compared.length === 2 ? changesOf(compared[0], compared[1], opts, { ev }) : null);
  const TL = $derived(ready && compared.length > 2 ? timelineOf(compared, opts, { ev }) : null);
  const short = ts => new Date(ts).toLocaleString(undefined, Object.assign({ day: 'numeric', month: 'short' }, SK.util.CLOCK));

  /* Both platforms (the extension's docs/plans/stubhub.md phase 3): the scan
   * shown here and the other platform's newest stored scan of the same event,
   * as one list in dollars; only when the event links both */
  const otherGroup = $derived(v && group && group.eventKey
    ? v.vgEvents.find(g => g.eventKey === group.eventKey && g.market !== group.market && g.latest) || null : null);
  const otherFull = $derived(otherGroup ? ((store.vgFull[otherGroup.key] || {})[String(otherGroup.latest.dbId)] || null) : null);
  let otherFailed = $state('');
  $effect(() => {
    if (tab !== 'both' || !otherGroup || otherFull || otherFailed) return;
    const k = otherGroup.key, dbId = String(otherGroup.latest.dbId);
    untrack(() => store.fetchVgScans(k, [dbId])
      .then(got => { if (!got[dbId]) otherFailed = 'Its newest scan is no longer stored.'; })
      .catch(e => { otherFailed = e.message; }));
  });
  const B = $derived(tab === 'both' && scan && otherFull
    ? mergedOf(scan, otherFull, { only: opts.plat, q, onlyMine: opts.onlyMine, sort: opts.sort }, { ev, toUsd: v.toUsd }) : null);
  /* the platforms' section names, short (sector-short-names.md S7), over
   * every name the scans here have, so a filter never changes how one reads */
  const nm = $derived(namesShown([scan, otherFull, ...compared].filter(Boolean).flatMap(x => (x.rows || []).map(r => r.label))));
  const usd = r => (r.usd === null ? money(r.price, r.currency) : money(r.usd, 'USD'));
  const STALE = 24 * 3600e3;

  const scanLine = x => `${plural(x.listings || (x.rows || []).filter(r => !r.sold && r.price > 0).length, 'listing')} · ${x.signedIn ? 'signed in' : 'signed out'}${x.complete ? '' : ' · partly read'}`;
  /* what a scan read (the extension's listing-scans plan T7): Everything, or
   * "Sectors with listings (4)"; its codes in the chip's title */
  const scopeChip = x => (SK.market.isScoped(x) ? `${SK.listScan.SCOPE_LABELS[x.scope.kind] || 'Some sectors'} (${(x.scope.codes || []).length})` : '');
  const scopeTitle = x => (SK.market.isScoped(x) ? SK.listScan.scopeText({ kind: x.scope.kind, codes: x.scope.codes || [] }) : '');
  /* compared on the sectors every scan read, when one read some only (D14) */
  const overlapText = (keys, list) => {
    const scoped = list.filter(x => SK.market.isScoped(x)).length;
    return `${scoped === list.length ? 'These scans read some sectors only' : `${scoped} of these scans read some sectors only`}: compared on the ${plural(keys.length, 'section')} every one read. A listing elsewhere is neither new nor removed.`;
  };
  const apart = (a, b) => {
    const min = Math.round(Math.abs(b - a) / 60000);
    if (min < 60) return `${min} min`;
    if (min < 48 * 60) return `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`;
    return `${Math.round(min / 1440)} days`;
  };
  const signed = (n, f) => (n > 0 ? '+' : n < 0 ? '−' : '±') + (f ? f(Math.abs(n)) : String(Math.abs(n)));
  /* the score's words and colours, the drawer's */
  const SCORE_MINS = [0, 50, 80, 90];
  const scoreText = (n, plus) => SK.score.text(n, plus);
  const band = n => (n === null || n === undefined ? '' : 'sc-' + SK.score.band(n));
  const secScore = s => (S && S.sections[s.key]) || null;
  const lstScore = r => (S && S.listings && S.listings[String(r.id)]) || null;
  const plusOf = g => !!(g.latest && g.latest.summary && g.latest.summary.score && g.latest.summary.score.plus);
  let scoreWhy = $state(false);
  const groupsShown = $derived(sortGroups(listed, opts.listSort));
  const price = n => money(n, cur);
  /* "12 → 10", or "12" when it did not move */
  const mv = (a, b, f = String) => { const t = x => (x === null || x === undefined ? '—' : f(x)); return a === b ? t(b) : `${t(a)} → ${t(b)}`; };
  const free = s => { const sec = ev && sectorOf(ev, s.label, group && group.market); return sec && sec.summary ? sec.summary.available : null; };
  /* a stored scan deleted, for the whole team: the scan after it has its
   * changes measured again against the one before (store.deleteVgScan) */
  let deleting = $state(false);
  async function delScan(x) {
    if (!x || !confirm(`Delete the stored scan of ${when(x.at)} (${x.by || 'a PC'}) for the whole team?`)) return;
    deleting = true;
    try {
      if (await store.deleteVgScan(x.dbId)) {
        if (shownId === key(x)) shownId = '';
        if (picked) picked = picked.filter(k => k !== key(x));
        store.toast('Deleted for the whole team');
      }
    } catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { deleting = false; }
  }

  /* the daily records, newest first */
  const days = $derived(group ? daysTable(group.days || []) : []);
  const dayMoney = r => (r.low === null || r.low === undefined ? '—' : money(r.low, r.currency));
  const dayLabel = d => new Date(d + 'T12:00:00Z').toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const pickStand = k => {
    const on = new Set(opts.stands || []);
    on.has(k) ? on.delete(k) : on.add(k);
    set({ stands: [...on] });
  };
</script>

<!-- a section in one scan of the timeline: its cheapest · how many listings, coloured where the cheapest moved -->
{#snippet cell(c, before)}
  <td class="num" class:c-down={!!before && before.cheapest !== null && !!c.listings && c.cheapest < before.cheapest}
    class:c-up={!!before && before.cheapest !== null && !!c.listings && c.cheapest > before.cheapest}
    title={c.listings ? `${plural(c.listings, 'listing')} · ${plural(c.tickets, 'ticket')}` : ''}>{c.listings ? `${price(c.cheapest)} · ${c.listings}` : '—'}</td>
{/snippet}

{#if !id}
  <Page title="Market scans" subtitle={v ? plural(listed.length, 'event') : ''} back={() => router.back('#/events')} wide>
    {#if !v}
      <div class="skeleton"></div>
    {:else if !v.vgEvents.length}
      <div class="empty"><div class="big">🎟️</div><p>No stored scan yet. On a PC, open the event on viagogo or StubHub and press Scan in the Seat Tracker drawer: the scan is stored for the team, and from then on PCs scan that page on the team's schedule (every hour unless changed), in a background tab. The team's stored scans of each event show here, and older days as daily records.</p></div>
    {:else}
      {#if hasSh}
        <div class="seg" role="radiogroup" aria-label="Which platform">
          {#each [['all', 'All'], ['viagogo', 'viagogo'], ['stubhub', 'StubHub']] as [k, label] (k)}
            <button role="radio" aria-checked={plat === k} class:on={plat === k} onclick={() => (plat = k)}>{label}</button>
          {/each}
        </div>
      {/if}
      <div class="filters">
        <select class="sort" value={opts.listSort || 'recent'} onchange={e => set({ listSort: e.currentTarget.value })} aria-label="Sort the events">
          <option value="recent">Sort: Newest scan</option>
          <option value="score">Sort: Best score</option>
        </select>
      </div>
      <div class="group list vgl">
        {#if groupsShown.length}<div class="th" aria-hidden="true"><span>Event</span><span>{hasSh ? 'Site' : ''}</span><span>Date</span><span>When</span><span>Scans</span><span>Newest</span><span>Listings</span><span>Days</span><span></span></div>{/if}
        {#each groupsShown as g (g.key)}
          {@const gs = listScore(g)}
          <a class="row" href={href.vg(g.key)}>
            <span class="grow">
              <span class="title">{g.eventNum ? `[${g.eventNum}] ` : ''}{g.name || g.platform + ' ' + g.vgEventId}{#if gs !== null}<span class="score {band(gs)}" title="The score stored with its newest scan">Score {scoreText(gs, plusOf(g))}</span>{/if}</span>
              <!-- its parts: one line split by dots on a phone, the table's cells on a wide page -->
              <span class="sub parts"><span>{hasSh ? g.platform : ''}</span><span>{g.time !== null ? day(g.time) : ''}</span><span>{g.time !== null ? fromToday(g.time) : ''}</span><span>{g.latest ? plural(g.scans.length, 'scan') : 'daily records only'}</span><span>{g.latest ? `newest ${when(g.latest.at)}` : ''}</span><span>{g.latest ? plural(g.latest.listings, 'listing') : ''}</span><span>{g.days.length ? plural(g.days.length, 'day') : ''}</span></span>
            </span>
            <Icon name="chev" size={18} />
          </a>
        {:else}
          <p class="empty-line muted">No stored scan on {plat === 'stubhub' ? 'StubHub' : 'viagogo'} yet.</p>
        {/each}
      </div>
      <p class="muted small note measure">Scanned and stored on a PC: by hand in the drawer at the bottom of the viagogo or StubHub event page, then on the team's schedule in a background tab. A scan may read some sectors only (the event's scan scope). StubHub's are its prices without fees, in their own list. Open an event to compare any two or more of its stored scans, and to see its daily records.</p>
    {/if}
  </Page>
{:else}
  <Page title={group ? group.name || PL + ' event' : 'Stored scans'} subtitle={group ? [PL, group.eventNum ? `[${group.eventNum}]` : '', group.start].filter(Boolean).join(' · ') : ''}
    back={() => router.back(ev ? href.event(ev.key) : href.vg())} wide>
    {#snippet actions()}
      {#if group}<a class="icon-btn" href={group.url} target="_blank" rel="noopener" aria-label={'Open on ' + PL}><Icon name="external" /></a>{/if}
    {/snippet}

    {#if !v}
      <div class="skeleton"></div>
    {:else if !group}
      <div class="empty"><div class="big">🎟️</div><p>No stored scan of this event. Press Scan once in the PC drawer on its viagogo or StubHub page: from then on PCs scan it on the team's schedule.</p></div>
    {:else}
      {#if scans.length}
      <div class="tabs" role="tablist">
        <button role="tab" class:on={tab === 'listings'} aria-selected={tab === 'listings'} onclick={() => (tab = 'listings')}>Listings{#if L}<span class="num">{L.totals.listings}</span>{/if}</button>
        <button role="tab" class:on={tab === 'changes'} aria-selected={tab === 'changes'} onclick={() => (tab = 'changes')}>Changes{#if D}<span class="num">{D.counts.all}</span>{:else if TL}<span class="num">{TL.scans.length} scans</span>{/if}</button>
        {#if otherGroup}<button role="tab" class:on={tab === 'both'} aria-selected={tab === 'both'} onclick={() => (tab = 'both')} title={`This scan and ${otherGroup.platform}'s newest, as one list`}>Both{#if B}<span class="num">{B.totals.listings}</span>{/if}</button>{/if}
      </div>
      {/if}

      <!-- a wide page: the stored scans on the left (the list), what the tab shows on the right -->
      <div class="vgd" class:solo={!scans.length}>
      {#if scans.length}
      <div class="vgd-side">

      <!-- the team's stored scans: Listings shows the one picked, Changes compares the ones ticked; × deletes one for the team -->
      <div class="group scans">
        {#each showAll ? scans : scans.slice(0, SHOWN) as x, i (x.id)}
          {@const on = tab === 'changes' ? pickedIds.includes(key(x)) : shownMeta === x}
          <div class="pickline">
            <button class="row pick" class:on class:tick={tab === 'changes'} onclick={() => (tab === 'changes' ? togglePick(key(x)) : (shownId = key(x)))} aria-pressed={on}>
              <span class="dot" aria-hidden="true"></span>
              <span class="grow">
                <span class="title">{i === 0 ? 'Newest · ' : ''}{when(x.at)}{#if scopeChip(x)}<span class="pill scope" title={scopeTitle(x)}>{scopeChip(x)}</span>{/if}</span>
                <span class="sub">{scanLine(x)}{x.by ? ` · ${x.by}` : ''}</span>
              </span>
            </button>
            <button class="del" onclick={() => delScan(x)} disabled={deleting || (!store.demo && !store.online)} aria-label="Delete this stored scan, for the whole team" title="Delete this stored scan, for the whole team">×</button>
          </div>
        {/each}
        {#if scans.length > SHOWN}
          <button class="row more" onclick={() => (showAll = !showAll)}>{showAll ? 'Show the newest only' : `Show all ${scans.length}`}</button>
        {/if}
      </div>
      <p class="muted small note">
        {plural(scans.length, 'stored scan')} of the team, the last 7 days, stored from the PC drawers.
        {tab === 'changes' ? `${pickedIds.length} ticked: tick two or more to compare.` : 'Tap one to see its listings.'}
        {#if tab === 'changes' && picked}<button class="link" onclick={() => (picked = null)}>Newest two</button>{/if}
      </p>
      </div>
      {/if}
      <div class="vgd-main">
      {#if !scans.length}
        <p class="empty-line muted">No scans stored in the last 7 days. PCs store one on the event's schedule once someone has scanned its page by hand in the drawer.</p>
      {:else}

      {#if tab === 'changes' && pickedIds.length < 2}
        <p class="empty-line muted">{scans.length === 1 ? 'One scan stored. Once another is stored, this shows what changed — new and removed listings, prices that moved, tickets.' : 'Tick two or more scans above to compare them.'}</p>
      {:else if tab === 'both'}
        {#if !scan || !otherFull || !B}
          {#if failed || otherFailed}<div class="banner bad"><span>{failed || otherFailed}</span></div>{:else}<div class="skeleton"></div><div class="skeleton"></div>{/if}
        {:else}
          <p class="small line src">
            {#each B.platforms as p (p.market)}
              <span class:stale={p.stale}><MarketChip market={p.market} /> {p.own ? 'this scan' : 'newest'} {when(p.at)}{p.stale ? ' — older than 24 h' : ''}</span>
            {/each}
          </p>
          <div class="seg" role="radiogroup" aria-label="Which platform">
            {#each PLATS as [k, label] (k)}
              <button role="radio" aria-checked={(opts.plat || 'all') === k} class:on={(opts.plat || 'all') === k} onclick={() => set({ plat: k })}>{label}</button>
            {/each}
          </div>
          <div class="tiles">
            <div><b class="num">{B.totals.sections}</b><span>sections</span></div>
            <div><b class="num">{B.totals.listings}</b><span>listings{B.totals.pairs ? ` (${B.totals.pairs} on both, once)` : ''}</span></div>
            <div><b class="num">{B.totals.tickets}</b><span>tickets</span></div>
            <div><b class="num">{Object.entries(B.totals.byMarket).map(([mk, x]) => `${SK.market.marketChip(mk)} ${x.listings}`).join(' · ') || '—'}</b><span>per platform</span></div>
          </div>
          <label class="search">
            <Icon name="search" size={18} />
            <input class="input" type="search" placeholder="Search a section or listing ID" bind:value={q} enterkeyhint="search" />
          </label>
          <div class="filters">
            <button class:on={opts.onlyMine} onclick={() => set({ onlyMine: !opts.onlyMine })}>My listings only</button>
            <select class="sort" value={['section', 'cheapest', 'listings'].includes(opts.sort) ? opts.sort : 'section'} onchange={e => set({ sort: e.currentTarget.value })} aria-label="Sort the sections">
              <option value="section">Sort: Section</option><option value="cheapest">Sort: Cheapest</option><option value="listings">Sort: Most listings</option>
            </select>
          </div>
          {#if B.shown.length}
            <div class="group">
              {#each B.shown as s (s.key)}
                {@const mine = s.rows.filter(r => r.mine)}
                {@const best = s.rows.find(r => r.anywhere)}
                <button class="sec" class:open={open.has('b:' + s.key)} onclick={() => toggle('b:' + s.key)} aria-expanded={open.has('b:' + s.key)}>
                  <span class="caret">›</span>
                  <span class="grow">
                    <span class="l1"><b title={nm(s.label).title}>{nm(s.label).text}</b>{#if !s.mapped}<span class="pill">not mapped · {SK.market.marketLabel(s.rows[0].market)}</span>{/if}</span>
                    <span class="l2">{#each Object.entries(s.markets) as [mk, x] (mk)}<span class="per"><MarketChip market={mk} /> {x.cheapestUsd === null ? money(x.cheapest, x.currency) : money(x.cheapestUsd, 'USD')} · {x.listings}</span>{/each}{#each mine as r (r.market + r.id)}<span class="per">you {ordinal(r.rank)} on <MarketChip market={r.market} /></span>{/each}</span>
                  </span>
                  <b class="num cheap">{#if best}<MarketChip market={best.market} /> {money(best.usd, 'USD')}{:else}—{/if}</b>
                </button>
                {#if open.has('b:' + s.key)}
                  <div class="ladder">
                    {#each s.rows as r, i (r.market + r.id + ':' + i)}
                      <div class="lr" class:mine={r.mine} class:twin={!r.counted} class:stale={r.market !== group.market && Date.now() - r.at > STALE}>
                        <MarketChip market={r.market} />
                        <b class="num" title={`${money(r.price, r.currency)} as shown on ${SK.market.marketLabel(r.market)}${r.usd === null ? ' (no rate for that day)' : ''}`}>{usd(r)}</b>
                        <span class="grow" title={s.mapped && r.label !== s.label ? nm(r.label).title : ''}>{[s.mapped && r.label !== s.label ? nm(r.label).text : '', r.row ? `Row ${r.row}` : '', `${qtyText(r)} ${r.qtyMax === 1 ? 'ticket' : 'tickets'}`, `${ordinal(r.rank)} on ${SK.market.marketLabel(r.market)}`, r.anywhere ? 'cheapest anywhere' : '', r.mine ? 'yours' : '', r.pair ? `also on ${SK.market.marketLabel(r.pair.market)}${r.counted ? '' : ' (counted there)'}` : '', r.usd === null ? 'no rate' : ''].filter(Boolean).join(' · ')}</span>
                      </div>
                    {/each}
                  </div>
                {/if}
              {/each}
            </div>
          {:else}
            <p class="empty-line muted">{q.trim() ? `No section matches "${q.trim()}".` : opts.onlyMine ? 'No section has one of your listings.' : 'No listing for sale here.'}</p>
          {/if}
          <p class="muted small note">Prices in dollars at the team's rate of each scan's day (tap and hold, or hover, for the price as shown). Sections join by the sector they are mapped to; a name not mapped stays apart, per platform. A listing on both (same sector, row and tickets, within 2 %) is counted once.</p>
        {/if}
      {:else if (tab === 'listings' && !scan) || (tab === 'changes' && !ready)}
        {#if failed}<div class="banner bad"><span>{failed}</span></div>{:else}<div class="skeleton"></div><div class="skeleton"></div>{/if}
      {:else if tab === 'listings' && scan}
        <div class="tiles">
          <div><b class="num">{L.totals.sections}</b><span>sections</span></div>
          <div><b class="num">{L.totals.listings}</b><span>listings</span></div>
          <div><b class="num">{L.totals.tickets}</b><span>tickets</span></div>
          <div class:good={L.totals.withMine && L.totals.cheapestFor === L.totals.withMine}><b class="num">{L.totals.cheapestFor} / {L.totals.withMine}</b><span>cheapest where you list</span></div>
        </div>

        {#if S && scan.complete}
          <div class="score-block">
            {#if S.state === 'review'}
              <p class="score-line"><span><b class="sc-review">Under review</b> <span class="muted">no listings on viagogo</span></span></p>
            {:else}
              <p class="score-line">
                <span>{#if S.state === 'unpriced'}<b>No score yet</b>{:else}<button class="score-btn {band(S.score)}" onclick={() => (scoreWhy = !scoreWhy)} title="How the event's score is made">Score {scoreText(S.score, S.plus)}</button>{#if S.best.length} · best {S.best.map(k => `${nm(S.sections[k].label || k).text} ${scoreText(S.sections[k].score, S.sections[k].plus)}`).join(' · ')}{/if}{/if}</span>
                <span class="muted">{S.priced} of {S.of} {S.of === 1 ? 'section' : 'sections'} priced{#if ev && S.priced < S.of && !S.snapshot} · <a href={href.event(ev.key)} title="Face values go on the event's price list">Add prices</a>{/if}</span>
              </p>
              {#if S.margin}<p class="small muted">{SK.score.marginLine(S.margin, v.settings.vgScore)}</p>{/if}
              {#if S.snapshot}<p class="small muted">The score stored with this scan: no event here tracks this viagogo event, so its face values were the ones linked on the PC that stored it.</p>{/if}
              {#if scoreWhy && S.state === 'scored'}
                <p class="small score-why"><span class="muted">The sections' scores, weighted by the tickets listed in each; sections with no face value are left out.</span>
                  {#each Object.entries(S.sections).filter(([, x]) => x.score !== null).sort(([, a], [, b]) => b.score - a.score) as [k, x] (k)}<span class={band(x.score)} title={nm(x.label || k).title}>{nm(x.label || k).text} {scoreText(x.score, x.plus)}{x.tickets ? ` · ${plural(x.tickets, 'ticket')}` : ''}</span>{/each}
                </p>
              {/if}
            {/if}
          </div>
        {/if}

        <div class="seg" role="radiogroup" aria-label="Show the listings">
          <button role="radio" aria-checked={opts.layout !== 'price'} class:on={opts.layout !== 'price'} onclick={() => set({ layout: 'sections' })}>By section</button>
          <button role="radio" aria-checked={opts.layout === 'price'} class:on={opts.layout === 'price'} onclick={() => set({ layout: 'price' })}>By price</button>
        </div>

        <label class="search">
          <Icon name="search" size={18} />
          <input class="input" type="search" placeholder="Search a section or listing ID" bind:value={q} enterkeyhint="search" />
        </label>

        <div class="filters">
          <button class:on={opts.onlyMine} onclick={() => set({ onlyMine: !opts.onlyMine })}>My listings only</button>
          {#if !SH}<button class:on={opts.instant} onclick={() => set({ instant: !opts.instant })} title="Listings viagogo marks Instant Download, and yours whose request is Bought">Instant download</button>{/if}
          {#if opts.layout !== 'price'}
            <select class="sort" value={opts.sort} onchange={e => set({ sort: e.currentTarget.value })} aria-label="Sort the sections">
              {#each SORTS as [k, label] (k)}<option value={k}>Sort: {label}</option>{/each}
            </select>
          {/if}
        </div>
        {#if opts.instant && L.all}
          <p class="small line"><b>{plural(L.totals.listings, 'listing')} · {plural(L.totals.tickets, 'ticket')}</b> <span class="muted">instant download or bought, of {L.all.listings} · {L.all.tickets}</span></p>
        {/if}

        {#if L.standsOn}
          <div class="filters">
            <span class="lab">Stand</span>
            <button class:on={!(opts.stands || []).length} onclick={() => set({ stands: [] })}>All</button>
            {#each L.stands as st (st.key)}
              <button class:on={(opts.stands || []).includes(st.key)} class:dim={!st.sections.length} onclick={() => pickStand(st.key)}>{st.label}{#if st.sections.length}<span class="num">{st.sections.length}</span>{/if}</button>
            {/each}
          </div>
        {/if}

        {#if S && S.state === 'scored' && (opts.layout !== 'price' || S.listings)}
          <div class="filters">
            <span class="lab">Score</span>
            {#each SCORE_MINS as n (n)}
              <button class:on={(L.minScore || 0) === n} onclick={() => set({ minScore: n })} title={n ? `Only ${opts.layout === 'price' ? 'listings' : 'sections'} scoring ${n} or more` : 'Every score, and sections with none'}>{n ? `${n}+` : 'Any'}</button>
            {/each}
          </div>
        {/if}

        {#if opts.layout === 'price'}
          <div class="filters">
            <span class="lab">Tickets</span>
            {#each QTYS as n (n)}<button class:on={opts.qty === n} onclick={() => set({ qty: n })}>{qtyLabel(n)}</button>{/each}
          </div>
          {#if L.groups.length}
            <div class="filters">
              <span class="lab">Sector price</span>
              <button class:on={!L.group} onclick={() => set({ price: 0 })}>All</button>
              {#each L.groups as g (g.amount)}
                <button class:on={L.group && L.group.amount === g.amount} onclick={() => set({ price: g.amount })}>{g.amount > 0 ? money(g.amount, g.currency) : 'No price'}<span class="num">{g.sections.length}</span></button>
              {/each}
            </div>
          {/if}
          <p class="small line"><b>{plural(L.found.length, 'listing')}</b> <span class="muted">{opts.qty ? `that ${qtyWords(opts.qty)}` : `· ${plural(L.found.reduce((n, r) => n + (r.qtyMax || 0), 0), 'ticket')}`}{L.found.length ? ` · from ${price(L.found[0].price)}` : ''}</span></p>
          {#if L.found.length}
            <div class="group">
              {#each L.found.slice(0, 300) as r, i (r.id + ':' + i)}
                {@const lx = lstScore(r)}
                <div class="lst" class:mine={r.mine}>
                  <span class="n num">{i + 1}</span>
                  <span class="grow">
                    <span class="l1"><b class="num">{price(r.price)}</b>{#if S && S.listings} <span class="mult {lx ? band(lx.score) : ''}" title={multTitle(r, S, v.settings.vgScore, (v.fx || {}).rates || {}, money)}>{lx ? multText(lx) : '—'} <span class="listed">{listedText(r, S, money)}</span></span>{/if} · <span title={nm(r.label).title}>{nm(r.label).text}</span>{r.row ? ` · Row ${r.row}` : ''}</span>
                    <span class="l2">{qtyText(r)} {r.qtyMax === 1 ? 'ticket' : 'tickets'}{[r.mine ? 'yours' : '', ...(r.features || []), ...(r.tags || [])].filter(Boolean).map(x => ' · ' + x).join('')}</span>
                  </span>
                </div>
              {/each}
            </div>
          {:else}
            <p class="empty-line muted">{L.minScore ? `No listing scores ${L.minScore}+ yet.` : `No listing ${opts.qty ? qtyWords(opts.qty) : 'for sale here'}${opts.instant ? ' with instant download' : ''}${L.group ? ' at this sector price' : ''}.`}</p>
          {/if}
        {:else}
          {#if q.trim() && L.sections.length !== L.matched.length}<p class="small muted line">{plural(L.sections.length, 'section')} match "{q.trim()}".</p>{/if}
          {#if L.sections.length}
            <div class="group">
              {#each L.sections as s (s.key)}
                {@const sum = s.sum}
                {@const best = sum.mine[0]}
                {@const f = free(s)}
                {@const sx = secScore(s)}
                <button class="sec k-{sum.kind}" class:open={open.has(s.key)} onclick={() => toggle(s.key)} aria-expanded={open.has(s.key)}>
                  <span class="caret">›</span>
                  <span class="grow">
                    <span class="l1"><b title={nm(s.label).title}>{nm(s.label).text}</b>{#if sx}<span class="score {band(sx.score)}" title={sx.score === null ? (sx.noRate ? 'No exchange rate for its face value' : 'No face value') : sx.lowData ? 'Under 3 listings: low data' : 'Its score'}>{sx.score === null ? '—' : scoreText(sx.score, sx.plus)}{sx.lowData && sx.score !== null ? ' · low data' : ''}</span>{/if}{#if sum.verdict}<span class="pill">{sum.verdict}</span>{/if}</span>
                    <span class="l2">{sum.mine.length ? `${sum.mine.length}/${sum.listings} listings` : plural(sum.listings, 'listing')} · {plural(sum.tickets, 'ticket')}{sum.myTickets ? ` (${sum.myTickets} yours)` : ''}{best ? ` · you ${ordinal(best.rank)} of ${sum.listings}` : ''}{f !== null ? ` · ${f} free on ${ev.siteLabel}` : ''}</span>
                  </span>
                  <b class="num cheap">{sum.cheapest !== null ? price(sum.cheapest) : '—'}</b>
                </button>
                {#if open.has(s.key)}
                  {@const fi = faceInfo(sx, money)}
                  <div class="ladder">
                    {#if fi}<p class="small face-line">Face {fi.face}{fi.why ? ` (${fi.why})` : ''}{#if sx.range} · {multText(sx)} across its prices{/if}{#if fi.labels.length} <span class="muted">· {fi.labels.length === 1 ? 'Price' : 'Prices'}</span>{#each fi.labels as l, i (i)} <span class="face-label" class:on={l.on}>{l.text}</span>{/each}{/if}</p>{/if}
                    {#each s.rows.filter(r => !r.sold && r.price > 0).sort((a, b) => a.price - b.price) as r, i (r.id + ':' + i)}
                      {@const lx = lstScore(r)}
                      <div class="lr" class:mine={r.mine}>
                        <b class="num">{price(r.price)}</b>{#if S && S.listings}<span class="mult {lx ? band(lx.score) : ''}" title={multTitle(r, S, v.settings.vgScore, (v.fx || {}).rates || {}, money)}>{lx ? multText(lx) : '—'} <span class="listed">{listedText(r, S, money)}</span></span>{/if}
                        <span class="grow">{qtyText(r)} {r.qtyMax === 1 ? 'ticket' : 'tickets'}{r.row ? ` · Row ${r.row}` : ''}{[r.mine ? 'yours' : '', ...(r.features || []), ...(r.tags || [])].filter(Boolean).map(x => ' · ' + x).join('')}</span>
                      </div>
                    {/each}
                  </div>
                {/if}
              {/each}
            </div>
          {:else}
            <p class="empty-line muted">{L.minScore ? `No section scores ${L.minScore}+ yet.` : q.trim() ? `No section matches "${q.trim()}".` : opts.instant ? 'No listing here has instant download, and none of yours is bought.' : opts.onlyMine ? 'No section has one of your listings.' : 'No section in the stands picked.'}</p>
          {/if}
        {/if}

      {:else if tab === 'changes' && D}
          {@const T = D.totals}
          <p class="small muted line">{when(compared[0].at)} → {when(compared[1].at)} · {apart(compared[0].at, compared[1].at)} apart</p>
          {#if D.overlap}<p class="small muted line">{overlapText(D.overlap, compared)}</p>{/if}
          {#if D.warnings.includes('signed')}<div class="banner bad"><span>One scan was signed in and the other signed out. viagogo shows every viewer its own prices, so prices can't be compared, and signed out no listing has an ID.</span></div>{/if}
          {#if D.warnings.includes('fromPartial') || D.warnings.includes('toPartial')}<p class="small muted line">A scan stopped before the end of the list: some "new" or "removed" may only be ones it did not reach.</p>{/if}
          <div class="tiles">
            <div><b class="num">{T.from.listings} → {T.to.listings}</b><span>listings ({signed(T.to.listings - T.from.listings)})</span></div>
            <div><b class="num">{T.from.tickets} → {T.to.tickets}</b><span>tickets ({signed(T.to.tickets - T.from.tickets)})</span></div>
            <div class:c-new={T.added}><b class="num">{T.added}</b><span>new · {plural(T.addedTickets, 'ticket')}</span></div>
            <div class:c-gone={T.removed}><b class="num">{T.removed}</b><span>removed · {plural(T.removedTickets, 'ticket')}</span></div>
            <div class:c-price={T.down || T.up}><b class="num">↓{T.down} ↑{T.up}</b><span>prices moved</span></div>
            <div class:c-qty={T.qty}><b class="num">{T.qtyLess || T.qtyMore ? `−${T.qtyLess} +${T.qtyMore}` : '0'}</b><span>tickets on listings still there</span></div>
          </div>
          {#if T.from.cheapest !== null || T.to.cheapest !== null}
            <p class="small line">Cheapest: <b class="num">{T.from.cheapest === null ? '—' : price(T.from.cheapest)} → {T.to.cheapest === null ? '—' : price(T.to.cheapest)}</b></p>
          {/if}
          {#if T.guessed}<p class="small muted line">{plural(T.guessed, 'listing')} paired by how they look (no listing ID signed out).</p>{/if}

          <div class="filters">
            {#each DIFF_KINDS as [k, label] (k)}
              <button class:on={(opts.kind || 'all') === k} class:dim={k !== 'all' && !D.counts[k]} onclick={() => set({ kind: k })}>{label}{#if k !== 'all'}<span class="num">{D.counts[k]}</span>{/if}</button>
            {/each}
          </div>
          <label class="check"><input type="checkbox" checked={opts.onlyChanged !== false} onchange={e => set({ onlyChanged: e.currentTarget.checked })} /> Only sections that changed</label>
          {#if D.standsOn}
            <div class="filters">
              <span class="lab">Stand</span>
              <button class:on={!(opts.stands || []).length} onclick={() => set({ stands: [] })}>All</button>
              {#each D.stands as st (st.key)}
                <button class:on={(opts.stands || []).includes(st.key)} class:dim={!st.sections.length} onclick={() => pickStand(st.key)}>{st.label}</button>
              {/each}
            </div>
          {/if}

          {#if D.shown.length}
            <div class="group">
              {#each D.shown as s (s.key)}
                {@const list = D.changesIn(s.key)}
                <button class="sec" class:open={open.has('d:' + s.key)} onclick={() => toggle('d:' + s.key)} aria-expanded={open.has('d:' + s.key)}>
                  <span class="caret">›</span>
                  <span class="grow">
                    <span class="l1"><b title={nm(s.label || s.key).title}>{nm(s.label || s.key).text}</b>{#if s.status === 'new'}<span class="pill c-new">new on {PL}</span>{:else if s.status === 'gone'}<span class="pill c-gone">nothing left</span>{/if}</span>
                    <span class="l2">{mv(s.a.listings, s.b.listings)} listings · {mv(s.a.tickets, s.b.tickets)} tickets · cheapest {mv(s.a.cheapest, s.b.cheapest, price)}</span>
                  </span>
                  <span class="counts">
                    {#if s.added}<span class="c-new">+{s.added}</span>{/if}
                    {#if s.removed}<span class="c-gone">−{s.removed}</span>{/if}
                    {#if s.down}<span class="c-down">↓{s.down}</span>{/if}
                    {#if s.up}<span class="c-up">↑{s.up}</span>{/if}
                    {#if s.qty}<span class="c-qty">#{s.qty}</span>{/if}
                  </span>
                </button>
                {#if open.has('d:' + s.key)}
                  <div class="ladder">
                    {#each list as c, i (i)}
                      {@const r = c.b || c.a}
                      <div class="chg k-{c.kind === 'changed' ? (c.delta < 0 ? 'down' : c.delta > 0 ? 'up' : 'qty') : c.kind}">
                        <span class="pill">{c.kind === 'new' ? 'New' : c.kind === 'gone' ? 'Removed' : c.delta < 0 ? 'Cheaper' : c.delta > 0 ? 'Dearer' : 'Tickets'}</span>
                        <span class="grow">
                          <span class="l1">{#if c.kind === 'changed' && c.delta}<b class="num">{price(c.a.price)} → {price(c.b.price)}</b> <span class={c.delta < 0 ? 'down' : 'up'}>{signed(c.delta, price)}</span>{:else}<b class="num">{price(r.price)}</b>{/if}</span>
                          <span class="l2">{c.qty ? `${qtyText(c.a)} → ${qtyText(c.b)} tickets` : `${qtyText(r)} ${r.qtyMax === 1 ? 'ticket' : 'tickets'}`}{[r.mine ? 'yours' : '', r.row ? `Row ${r.row}` : '', ...(r.features || [])].filter(Boolean).map(x => ' · ' + x).join('')}{c.how === 'look' ? ' · matched by look' : ''}</span>
                        </span>
                      </div>
                    {:else}
                      <p class="small muted line">No change of this kind here.</p>
                    {/each}
                  </div>
                {/if}
              {/each}
            </div>
          {:else}
            <p class="empty-line muted">{D.changes.length ? 'No section has a change of this kind.' : 'Nothing changed between the two scans.'}</p>
          {/if}
      {:else if tab === 'changes' && TL}
        <!-- three or more: one column per scan, oldest on the left -->
        {#if TL.warnings.includes('signed')}<div class="banner bad"><span>Some of these scans were signed in and some signed out. viagogo shows every viewer its own prices, so prices can't be compared across them, and signed out no listing has an ID.</span></div>{/if}
        {#if TL.warnings.includes('partial')}<p class="small muted line">A scan stopped before the end of the list: a listing missing from it may only be one it did not reach.</p>{/if}
        <p class="small muted line">{plural(TL.scans.length, 'scan')} over {apart(TL.scans[0].at, TL.scans[TL.scans.length - 1].at)}, oldest on the left. Each cell: the cheapest · how many listings.</p>
        {#if TL.overlap}<p class="small muted line">{overlapText(TL.overlap, compared)}</p>{/if}
        <label class="check"><input type="checkbox" checked={opts.onlyChanged !== false} onchange={e => set({ onlyChanged: e.currentTarget.checked })} /> Only sections that changed</label>
        {#if TL.standsOn}
          <div class="filters">
            <span class="lab">Stand</span>
            <button class:on={!(opts.stands || []).length} onclick={() => set({ stands: [] })}>All</button>
            {#each TL.stands as st (st.key)}
              <button class:on={(opts.stands || []).includes(st.key)} class:dim={!st.sections.length} onclick={() => pickStand(st.key)}>{st.label}</button>
            {/each}
          </div>
        {/if}
        <div class="tl-wrap group">
          <table class="tl">
            <thead>
              <tr><th>Section</th>{#each TL.scans as s (s.at)}<th class="num">{short(s.at)}{#if !s.signedIn}<small>signed out</small>{/if}{#if !s.complete}<small>partly</small>{/if}</th>{/each}</tr>
            </thead>
            <tbody>
              <tr class="total"><td>Whole event</td>{#each TL.cols as c, i (i)}{@render cell(c, i ? TL.cols[i - 1] : null)}{/each}</tr>
              <tr class="steps"><td>Since the scan before</td>{#each TL.scans as s, i (s.at)}<td class="num">{#if i}{@const st = TL.steps[i - 1]}+{st.added} −{st.removed} ↓{st.down} ↑{st.up}{:else}—{/if}</td>{/each}</tr>
              {#each TL.shown as s (s.key)}
                <tr class="sec-row" class:open={open.has('t:' + s.key)} role="button" tabindex="0" aria-expanded={open.has('t:' + s.key)}
                  onclick={() => toggle('t:' + s.key)} onkeydown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle('t:' + s.key); } }}>
                  <td><span class="caret">›</span> <b title={nm(s.label || s.key).title}>{nm(s.label || s.key).text}</b>{#if s.status === 'new'} <span class="pill c-new">new</span>{:else if s.status === 'gone'} <span class="pill c-gone">gone</span>{/if}</td>
                  {#each s.cols as c, i (i)}{@render cell(c, i ? s.cols[i - 1] : null)}{/each}
                </tr>
                {#if open.has('t:' + s.key)}
                  {#each TL.tracksIn(s.key) as k, j (j)}
                    {@const seen = k.cells.filter(Boolean)}
                    {@const r = seen[seen.length - 1]}
                    <tr class="track" class:same={!k.changed} class:mine={r.mine}>
                      <td>{[r.mine ? 'yours' : '', r.row ? `Row ${r.row}` : '', `${qtyText(r)} ${r.qtyMax === 1 ? 'ticket' : 'tickets'}`].filter(Boolean).join(' · ')}{k.how === 'look' ? ' · by look' : ''}</td>
                      {#each k.cells as c, i (i)}
                        {@const before = k.cells.slice(0, i).reverse().find(Boolean)}
                        <td class="num" class:c-down={!!c && !!before && c.price < before.price} class:c-up={!!c && !!before && c.price > before.price}>{c ? price(c.price) : before ? 'gone' : '—'}</td>
                      {/each}
                    </tr>
                  {/each}
                {/if}
              {/each}
            </tbody>
          </table>
        </div>
        {#if !TL.shown.length}<p class="empty-line muted">{TL.sections.some(s => s.changed) ? 'No section here changed.' : 'Nothing changed across these scans.'}</p>{/if}
      {/if}

      {/if}

      <!-- older days, rolled up on a PC once a day is 7 days old -->
      {#if days.length}
        <h3 class="sect">Daily records</h3>
        <div class="days-wrap">
          <table class="days">
            <thead><tr><th>Day</th><th class="num">Listings</th><th class="num">Tickets</th><th class="num">Cheapest</th><th class="num">{SH ? 'Est. removed' : 'Est. sold'}</th></tr></thead>
            <tbody>
              {#each allDays ? days : days.slice(0, DAYS_SHOWN) as r (r.day)}
                <tr title={`${plural(r.scans, 'stored scan')}${r.gaps ? ' · changes before the first unknown' : ''}`}>
                  <td>{dayLabel(r.day)}</td>
                  <td class="num">{r.listings}</td>
                  <td class="num">{r.tickets}</td>
                  <td class="num">{dayMoney(r)}</td>
                  <td class="num sold">{#if r.soldTickets}<b>{r.soldTickets}</b><small>{money(r.avgSold, r.currency)} avg</small>{:else}—{/if}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        {#if days.length > DAYS_SHOWN}
          <button class="link" onclick={() => (allDays = !allDays)}>{allDays ? 'Show the newest only' : `Show all ${days.length} days`}</button>
        {/if}
        <p class="muted small note">One row per day (UTC) once it is 7 days old, as the day's last stored scan had it. {SH ? 'Est. removed: tickets that went between stored scans, with their average price (StubHub does not say which sold).' : 'Est. sold: tickets that went between stored scans, with their average price — a listing taken down counts too.'} A day nobody opened the event has no record.</p>
      {/if}
      </div>
      </div>
    {/if}
  </Page>
{/if}


<style>
  .note { margin: 6px 4px 14px; }
  .vgd { display: grid; gap: 0 var(--sp-5); align-items: start; }
  .vgd-side, .vgd-main { min-width: 0; }
  @container page (min-width: 1000px) {
    .vgd:not(.solo) { grid-template-columns: minmax(280px, 360px) minmax(0, 1fr); }
    .vgd-side { position: sticky; top: 12px; }
  }
  .parts > span:empty { display: none; }
  .parts > span:not(:empty) ~ span:not(:empty)::before { content: ' · '; }
  .vgl .th { display: none; }
  /* a wide list: a table, one event a line */
  .vgl { container: vgl / inline-size; }
  @container vgl (min-width: 800px) {
    .vgl .th, .vgl .row { display: grid; grid-template-columns: minmax(220px, 2fr) minmax(0, auto) minmax(80px, .8fr) minmax(80px, .8fr) minmax(110px, .9fr) minmax(120px, 1fr) minmax(80px, .7fr) minmax(60px, .5fr) 18px; column-gap: 16px; align-items: center; }
    .vgl .th { padding: 8px 16px; font-size: var(--fs-xs); font-weight: 700; letter-spacing: .04em; text-transform: uppercase; color: var(--muted); background: var(--panel-2); }
    .vgl .row .grow, .vgl .row .parts { display: contents; }
    .parts > span { display: block; font-size: var(--fs-sm); color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .parts > span::before { content: none !important; }
    .parts > span:empty { display: block; }
  }
  /* the listing score: the drawer's words and colours */
  .sc-bad { color: var(--bad); }
  .sc-ok { color: var(--low); }
  .sc-good { color: var(--ok); }
  .sc-review { color: var(--low); }
  .score-block { margin: 4px 4px 12px; display: grid; gap: 2px; }
  .score-line { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 4px 12px; margin: 0; font-size: 14px; }
  .score-btn { font: inherit; font-weight: 700; padding: 1px 9px; border-radius: 999px; border: 1px solid currentColor; background: transparent; cursor: pointer; }
  .score-why { display: flex; flex-wrap: wrap; gap: 2px 10px; padding: 4px 8px; margin: 2px 0 4px; border-left: 3px solid var(--line); }
  .score-why .muted { width: 100%; }
  .score { margin-left: 8px; font-size: 12px; font-weight: 700; white-space: nowrap; }
  .mult { margin: 0 6px; font-size: 12px; font-weight: 650; white-space: nowrap; font-variant-numeric: tabular-nums; }
  /* "$80 x1.8 ($100)": what it is listed at (owner, 2026-12-13) */
  .mult .listed { color: var(--muted); font-weight: 400; }
  /* an open section's face value and its known prices (listing-score.md 15.3) */
  .face-line { margin: 2px 0 6px; display: flex; flex-wrap: wrap; align-items: center; gap: 3px 4px; }
  .face-label { padding: 0 6px; border: 1px solid var(--line); border-radius: 999px; font-size: 11.5px; font-variant-numeric: tabular-nums; }
  .face-label.on { border-color: var(--accent); color: var(--accent); }
  .scans .pickline { display: flex; align-items: stretch; }
  .scans .pickline .pick { flex: 1; min-width: 0; }
  .scans .del { flex: none; border: 0; background: none; font: inherit; font-size: 20px; color: var(--muted); padding: 0 14px; cursor: pointer; }
  .scans .del:disabled { opacity: .4; cursor: default; }
  .sect { margin: 22px 4px 8px; font-size: 15px; }
  .days-wrap { overflow-x: auto; background: var(--panel); border-radius: var(--r-card); border: 1px solid var(--line); }
  .days { width: 100%; border-collapse: collapse; font-size: 13px; }
  .days th, .days td { padding: 8px 6px; border-bottom: 1px solid var(--line); text-align: left; white-space: nowrap; }
  .days th:first-child, .days td:first-child { padding-left: 12px; }
  .days th:last-child, .days td:last-child { padding-right: 12px; }
  .days .sold b { display: block; font-weight: 650; }
  .days .sold small { display: block; font-size: 11px; color: var(--muted); }
  .days th { font-size: 11.5px; font-weight: 650; color: var(--muted); }
  .days .num { text-align: right; }
  .scans .pick { width: 100%; border: 0; background: none; font: inherit; color: inherit; text-align: left; cursor: pointer; }
  .scans .dot { width: 16px; height: 16px; border-radius: 50%; box-shadow: inset 0 0 0 2px var(--line-strong, var(--muted)); flex: none; }
  .scans .pick.on .dot { box-shadow: inset 0 0 0 5px var(--accent); }
  /* in Changes the list is ticked, several at once: square boxes */
  .scans .pick.tick .dot { border-radius: 4px; }
  .scans .more { width: 100%; border: 0; background: none; font: inherit; font-weight: 600; color: var(--accent); cursor: pointer; justify-content: center; }
  .link { border: 0; background: none; padding: 0; font: inherit; color: var(--accent); font-weight: 600; cursor: pointer; }

  /* three or more scans: the timeline, one column per scan */
  .tl-wrap { overflow-x: auto; margin-bottom: 10px; }
  .tl { width: 100%; border-collapse: collapse; font-size: 13px; }
  .tl th, .tl td { padding: 7px 10px; border-bottom: 1px solid var(--line); text-align: left; white-space: nowrap; }
  .tl th { font-size: 11.5px; font-weight: 650; color: var(--muted); vertical-align: bottom; }
  .tl th small { display: block; font-weight: 500; }
  .tl .num { text-align: right; }
  .tl tr.total td { font-weight: 700; }
  .tl tr.steps td { font-size: 11.5px; color: var(--muted); }
  .tl tr.sec-row { cursor: pointer; }
  .tl tr.sec-row.open .caret { transform: rotate(90deg); }
  .tl tr.track td { background: var(--soft); font-size: 12.5px; }
  .tl tr.track td:first-child { white-space: normal; color: var(--muted); padding-left: 26px; }
  .tl tr.track.same td { opacity: .6; }
  .tl tr.track.mine td { background: var(--accent-soft); }
  .tl .caret { display: inline-block; }

  .tabs { display: flex; gap: 6px; margin: 0 0 12px; }
  .tabs button {
    flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 6px; border: 0; border-radius: 12px; padding: 9px 10px;
    background: var(--soft); color: var(--muted); font: inherit; font-weight: 650; font-size: 15px; cursor: pointer;
  }
  .tabs button .num { font-size: 12.5px; font-weight: 700; padding: 1px 7px; border-radius: 99px; background: var(--panel); color: var(--muted); }
  .tabs button.on { background: var(--ink); color: var(--bg); }
  .tabs button.on .num { background: var(--bg); color: var(--ink); }

  /* the numbers: one strip, its cells split by lines */
  .tiles { display: grid; grid-template-columns: 1fr 1fr; margin-bottom: 12px; background: var(--panel); border: 1px solid var(--line); border-radius: var(--r-card); overflow: hidden; }
  .tiles div { padding: 10px 12px; display: grid; gap: 2px; align-content: start; min-width: 0; box-shadow: -1px 0 0 var(--line), 0 -1px 0 var(--line); }
  @container page (min-width: 760px) { .tiles { grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); } }
  .tiles b { font-size: 17px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tiles span { font-size: 12px; color: var(--muted); }
  .tiles .good { box-shadow: inset 3px 0 0 var(--s-ok); }
  .tiles .c-new { box-shadow: inset 3px 0 0 var(--s-ok); }
  .tiles .c-gone { box-shadow: inset 3px 0 0 var(--s-bad); }
  .tiles .c-price { box-shadow: inset 3px 0 0 var(--accent); }
  .tiles .c-qty { box-shadow: inset 3px 0 0 var(--s-low); }

  .seg { display: flex; background: var(--soft); border-radius: 12px; padding: 3px; margin-bottom: 10px; }
  .seg button { flex: 1; border: 0; background: none; border-radius: 9px; padding: 8px; font: inherit; font-weight: 650; font-size: 14px; color: var(--muted); cursor: pointer; }
  .seg button.on { background: var(--panel); color: var(--ink); box-shadow: inset 0 0 0 1px var(--line); }
  .search { position: relative; display: block; margin: 0 0 10px; color: var(--muted); }
  .search :global(svg) { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); }
  .search .input { padding-left: 38px; background: var(--softer); border-color: transparent; }

  .filters { display: flex; align-items: center; gap: 6px; overflow-x: auto; scrollbar-width: none; margin: 0 0 10px; padding-bottom: 2px; }
  .filters::-webkit-scrollbar { display: none; }
  .filters button, .sort {
    flex: none; display: inline-flex; align-items: center; gap: 5px; border: 0; border-radius: 99px; padding: 7px 12px;
    background: var(--soft); color: var(--ink); font: inherit; font-size: 13.5px; font-weight: 600; cursor: pointer; white-space: nowrap;
  }
  .filters button .num { color: var(--muted); font-weight: 500; font-size: 12px; }
  .filters button.on { background: var(--ink); color: var(--bg); }
  .filters button.on .num { color: inherit; opacity: .7; }
  .filters button.dim:not(.on) { opacity: .45; }
  .lab { flex: none; font-size: 12px; font-weight: 650; color: var(--muted); text-transform: uppercase; letter-spacing: .04em; }
  .check { display: flex; align-items: center; gap: 8px; font-size: 14px; margin: 0 4px 10px; }
  .line { margin: 0 4px 10px; }
  .empty-line { padding: 16px 6px; margin: 0; }

  .group { overflow: hidden; }
  .sec {
    display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px 14px; border: 0; border-bottom: 1px solid var(--line);
    background: none; color: inherit; font: inherit; text-align: left; cursor: pointer;
  }
  .sec:active { background: var(--soft); }
  .sec.k-cheapest, .sec.k-alone { box-shadow: inset 3px 0 0 var(--s-ok); }
  .sec.k-above { box-shadow: inset 3px 0 0 var(--s-low); }
  .caret { flex: none; width: 12px; color: var(--muted); font-size: 17px; line-height: 1; transition: transform .2s; }
  .sec.open .caret { transform: rotate(90deg); }
  .grow { flex: 1; min-width: 0; display: grid; gap: 2px; }
  .l1 { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 15px; }
  .l2 { font-size: 12.5px; color: var(--muted); }
  .cheap { font-size: 15px; white-space: nowrap; }
  .pill.scope { margin-left: 6px; font-weight: 600; }
  .pill { font-size: 11.5px; font-weight: 700; padding: 1px 7px; border-radius: 99px; background: var(--soft); color: var(--muted); white-space: nowrap; }
  .k-cheapest .pill, .k-alone .pill { background: var(--okbg); color: var(--ok); }
  .k-above .pill { background: var(--lowbg); color: var(--low); }
  .pill.c-new { background: var(--okbg); color: var(--ok); }
  .pill.c-gone { background: var(--badbg); color: var(--bad); }
  .counts { display: flex; gap: 6px; font-size: 13px; font-weight: 700; flex: none; }
  .c-new { color: var(--ok); } .c-gone { color: var(--bad); } .c-down { color: var(--ok); } .c-up { color: var(--bad); } .c-qty { color: var(--low); }
  .down { color: var(--ok); font-weight: 700; } .up { color: var(--bad); font-weight: 700; }

  .ladder { background: var(--soft); border-bottom: 1px solid var(--line); padding: 4px 0; }
  .lr, .chg { display: flex; align-items: center; gap: 10px; padding: 7px 14px 7px 36px; font-size: 13.5px; }
  .lr b { min-width: 64px; }
  .lr.mine, .lst.mine { background: var(--accent-soft); }
  .lr.twin { opacity: .7; font-style: italic; }
  .lr.stale, .src .stale { opacity: .55; }
  .src { display: flex; flex-wrap: wrap; gap: 4px 14px; }
  .per { margin-right: 10px; white-space: nowrap; }
  .lr .grow { display: block; color: var(--muted); }
  .chg .pill { min-width: 66px; text-align: center; }
  .chg.k-new .pill { background: var(--okbg); color: var(--ok); }
  .chg.k-gone .pill { background: var(--badbg); color: var(--bad); }
  .chg.k-down .pill { background: var(--okbg); color: var(--ok); }
  .chg.k-up .pill { background: var(--badbg); color: var(--bad); }
  .chg.k-qty .pill { background: var(--lowbg); color: var(--low); }

  .lst { display: flex; align-items: center; gap: 10px; padding: 8px 14px; border-bottom: 1px solid var(--line); }
  .lst .n { width: 26px; color: var(--muted); font-size: 12.5px; text-align: right; flex: none; }
</style>
