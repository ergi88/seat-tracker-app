<script>
  /* The Sections check (the extension's docs/plans/stubhub.md D8), on top of
   * an event's Sectors tab: the team's section names for its venue (or its
   * own, with no venue; core/names.js). First the names no sector is known
   * for, each with Map… (routes/NameSheet.svelte) and Accept for a
   * suggestion; then the tribunes (a name over several sectors) and what each
   * covers; the map sectors with the names they have; the names marked Not a
   * section (Undo); and the sectors no platform sells. Listings per name come
   * from the newest stored viagogo scan (fetched with its rows), else the
   * newest daily record. With no sectors anywhere (a hand-made event at a
   * venue with no sections) the names can become the venue's sections, asked
   * first (D9). */
  import { untrack } from 'svelte';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { summaryFor, checkFor } from '../lib/names.js';
  import { acceptName, mapName, useAsVenueSections } from '../lib/actions.js';
  import { plural, when, ago } from '../lib/fmt.js';

  let { ev } = $props();
  let busy = $state('');
  let allSectors = $state(false);

  /* the newest stored scan's listings, fetched once */
  $effect(() => {
    const g = ev && ev.vgScans;
    if (!g || !g.latest) return;
    const id = g.vgEventId, dbId = String(g.latest.dbId);
    if (((store.vgFull || {})[id] || {})[dbId]) return;
    untrack(() => store.fetchVgScans(id, [dbId]).catch(() => {}));
  });

  const N = SK.names;
  const src = $derived(summaryFor(ev, store.vgFull));
  const c = $derived(checkFor(ev, src && src.summary));
  const named = $derived(c ? c.sectors.filter(s => s.names.viagogo.length || s.names.stubhub.length) : []);
  const shownSectors = $derived(allSectors ? (c ? c.sectors : []) : named);
  const total = $derived(c ? named.reduce((n, s) => n + s.names.viagogo.length + s.names.stubhub.length, 0) + c.zones.length + c.off.length + c.unmapped.length : 0);
  const fromText = $derived(!src ? 'no stored viagogo scan yet, so no listings counted'
    : src.from === 'scan' ? `listings from the scan stored ${ago(src.at)}` : `listings from the daily record of ${when(src.at)}`);

  const open = x => router.openSheet({ kind: 'name', eventKey: ev.key, market: x.market, label: x.label });
  const readAgain = r => {
    const n = r && r.rematched ? (r.rematched.listings || 0) + (r.rematched.sales || 0) + (r.rematched.lastSales || 0) : 0;
    return n ? ` · ${plural(n, 'saved item')} read again` : '';
  };

  async function accept(x) {
    busy = x.key;
    try {
      const r = await acceptName(ev.key, x);
      store.toast(`${x.label} → ${x.suggestion.text}${readAgain(r)}`);
    } catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { busy = ''; }
  }
  async function undo(x) {
    busy = x.key;
    try {
      await mapName(ev.key, x.label, [], 'auto', { market: x.market, only: !!(x.row && x.row.eventKey) });
      store.toast(`${x.label} is not mapped again`);
    } catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { busy = ''; }
  }
  async function useAsSections() {
    const list = N.sectionsFromNames(c);
    const v = ev.venue;
    if (!confirm(`${v.name} gets ${plural(list.length, 'section')}: ${list.slice(0, 12).map(s => s.code).join(', ')}${list.length > 12 ? ', …' : ''}. Every event at it uses them.`)) return;
    busy = 'venue';
    try {
      const r = await useAsVenueSections(ev.key, list);
      store.toast(`${v.name} now has ${plural(r.sections, 'section')}${r.filled ? `; ${plural(r.filled, 'name')} mapped` : ''}`);
    } catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { busy = ''; }
  }
</script>

{#if c && total}
  <section class="names" aria-label="Section names">
    <h2 class="section-title">Section names{c.unmapped.length ? ` · ${c.unmapped.length} not mapped` : ''}</h2>
    <p class="muted small intro">
      {ev.venue ? `${ev.venue.name}'s list, the team's: every event there reads it.` : 'This event\'s own list (it has no venue).'}
      {plural(total, 'name')}, {fromText}. Mapping a name reads every saved listing, sale and last sale with it again.
    </p>

    {#if c.noSectors}
      <div class="banner low">
        <span>
          {#if ev.hasSite}{ev.siteLabel} has not given this event's sectors yet.
          {:else if !ev.venue}This event has no venue, so no sections: give it one (Edit event).
          {:else if N.sectionsFromNames(c).length}{ev.venue.name} has no sections, and no drawing to map onto.
            <button class="btn small" onclick={useAsSections} disabled={!!busy || !store.online}>Use these as the venue's sections</button>
          {:else}{ev.venue.name} has no sections, and there is no name to make them from yet.{/if}
        </span>
      </div>
    {/if}

    {#if c.unmapped.length}
      <div class="group">
        {#each c.unmapped as x (x.market + x.key)}
          <div class="row nm">
            <span class="grow">
              <span class="title">{x.label}</span>
              <span class="sub">{N.marketLabel(x.market)} · {plural(x.listings || 0, 'listing')}{x.row && x.row.eventKey && ev.venueId ? ' · this event only' : ''}</span>
            </span>
            {#if x.suggestion}
              <button class="btn small" onclick={() => accept(x)} disabled={!!busy || !store.online}
                title={x.suggestion.codes.length > 1 ? 'Map it as a tribune over these sectors' : 'Map it to this sector'}>Accept: {x.suggestion.text}</button>
            {/if}
            <button class="btn small" onclick={() => open(x)}>Map…</button>
          </div>
        {/each}
      </div>
    {/if}

    {#if c.zones.length}
      <h3 class="sub-title">Tribunes · {c.zones.length}</h3>
      <div class="group">
        {#each c.zones as x (x.market + x.key)}
          <button class="row" onclick={() => open(x)}>
            <span class="grow"><span class="title">{x.label}</span>
              <span class="sub">→ {N.codesText(x.codes)} · {plural(x.listings || 0, 'listing')}</span></span>
          </button>
        {/each}
      </div>
    {/if}

    {#if c.sectors.length}
      <h3 class="sub-title">Map sectors{named.length < c.sectors.length ? ` · ${named.length} of ${c.sectors.length} named` : ''}</h3>
      <div class="group grid-rows">
        {#each shownSectors as s (s.code)}
          <div class="row sec">
            <span class="code">{s.code}</span>
            <span class="grow names-of">
              {#each ['viagogo', 'stubhub'] as mk (mk)}
                {#each s.names[mk] as n (n.label)}
                  <button class="name" class:hand={n.row && n.row.how === 'picked'} onclick={() => open({ market: mk, label: n.label })}
                    title={n.row ? (n.row.how === 'picked' ? 'Mapped by hand: change it' : 'Matched by its name: change it') : 'Matched by its name'}>{n.label}{mk === 'stubhub' ? ' (StubHub)' : ''}</button>
                {/each}
              {/each}
              {#if !s.names.viagogo.length && !s.names.stubhub.length}<span class="muted small">no name</span>{/if}
            </span>
            {#if s.listings.viagogo + s.listings.stubhub}<span class="num muted small">{s.listings.viagogo + s.listings.stubhub}</span>{/if}
          </div>
        {:else}
          <div class="row muted small">No sector has a name yet.</div>
        {/each}
      </div>
      {#if named.length < c.sectors.length}
        <button class="btn small linkish" onclick={() => (allSectors = !allSectors)}>{allSectors ? 'Only sectors with names' : `Show all ${c.sectors.length} sectors`}</button>
      {/if}
    {/if}

    {#if c.off.length}
      <h3 class="sub-title">Not a section · {c.off.length}</h3>
      <div class="group">
        {#each c.off as x (x.market + x.key)}
          <div class="row">
            <span class="grow"><span class="title">{x.label}</span><span class="sub">{N.marketLabel(x.market)}</span></span>
            <button class="btn small" onclick={() => undo(x)} disabled={!!busy || !store.online}>Undo</button>
          </div>
        {/each}
      </div>
    {/if}

    {#if c.unsold.length && c.sectors.length}
      <p class="muted small unsold">No platform sells {plural(c.unsold.length, 'sector')}: {c.unsold.slice(0, 30).join(', ')}{c.unsold.length > 30 ? ', …' : ''}.</p>
    {/if}
  </section>
{/if}

<style>
  .names { display: grid; gap: 8px; margin-bottom: 18px; }
  .names .section-title { margin: 0; }
  .intro { margin: 0; }
  .sub-title { margin: 8px 2px 0; font-size: 14px; font-weight: 650; }
  .nm { gap: 6px; flex-wrap: wrap; }
  .sec { align-items: flex-start; }
  .code { font-weight: 700; min-width: 64px; }
  .names-of { display: flex; flex-wrap: wrap; gap: 4px 6px; }
  .name { border: 0; background: var(--softer); color: var(--ink); border-radius: 8px; padding: 2px 8px; font: inherit; font-size: 13px; cursor: pointer; }
  .name.hand { background: var(--accent-soft); color: var(--accent); }
  .linkish { justify-self: start; background: none; color: var(--accent); padding: 0; }
  .unsold { margin: 0 2px; }
</style>
