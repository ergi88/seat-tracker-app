<script>
  /* Tickets: every ticket you bought and where it stands (core/stages.js),
   * nearest event first. Filter by a status, or by Purchased (awaiting
   * tickets + ready to list); opened from an event, only that event's.
   * A lot with no PDF yet counts its tickets rather than knowing each one,
   * so it shows one row per status, with how many. Tap a row: its lot (a
   * ticket opens on itself, where a status can be set by hand). */
  import Page from '../ui/Page.svelte';
  import Icon from '../ui/Icon.svelte';
  import StatusPill from '../ui/StatusPill.svelte';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router, href } from '../lib/router.svelte.js';
  import { ticketRows } from '../lib/lots.js';
  import { plural, fromToday } from '../lib/fmt.js';

  let { status = '', event = '' } = $props();
  const S = SK.stages;
  const known = k => k === 'all' || S.keysOf(k).length > 0;
  // svelte-ignore state_referenced_locally
  let only = $state(known(status) ? status || 'all' : 'all');

  const v = $derived(store.view);
  const inv = $derived(v ? v.inventory : null);
  const g0 = $derived(inv && event ? inv.byKey[event] || null : null);
  const all = $derived(inv ? ticketRows(inv).filter(r => !event || r.group.key === event) : []);
  const hits = k => (k === 'all' ? () => true : r => S.keysOf(k).includes(r.status));
  const countOf = k => all.filter(hits(k)).reduce((n, r) => n + r.n, 0);
  const FILTERS = [['all', 'All'], ['purchased', 'Purchased'], ...S.STAGES.map(s => [s.key, s.label])];
  const filters = $derived(FILTERS.map(([k, label]) => ({ k, label, n: countOf(k) })).filter(f => f.n || f.k === 'all' || f.k === only));
  const byEvent = $derived.by(() => {
    const map = new Map();
    for (const r of all.filter(hits(only))) {
      if (!map.has(r.group.key)) map.set(r.group.key, { g: r.group, rows: [], n: 0 });
      const x = map.get(r.group.key);
      x.rows.push(r);
      x.n += r.n;
    }
    return [...map.values()];
  });

  const seatLine = t => [t.row ? `Row ${t.row}` : '', t.seat ? `Seat ${t.seat}` : ''].filter(Boolean).join(' · ') || `Page ${t.page || '?'}`;
  const open = r => router.openSheet(r.entry ? { kind: 'purchase', id: r.lot.id, ticketId: r.entry.ticket.id } : { kind: 'purchase', id: r.lot.id });
</script>

<Page title="Tickets" subtitle={g0 ? g0.name || 'one event' : inv ? `${plural(all.reduce((n, r) => n + r.n, 0), 'ticket')} bought` : ''}
  back={() => router.back(href.inventory())} wide>
  {#if !v}
    <div class="skeleton"></div><div class="skeleton"></div>
  {:else if !all.length}
    <div class="empty"><div class="big">🎟️</div><p>No tickets{g0 ? ' for this event' : ''} yet. New Lot, in Inventory, adds the ones you buy.</p></div>
  {:else}
    <div class="filters" role="group" aria-label="Show tickets">
      {#each filters as f (f.k)}
        <button class:on={only === f.k} onclick={() => (only = f.k)} aria-pressed={only === f.k}>{f.label} <span class="num">{f.n}</span></button>
      {/each}
    </div>

    <!-- one group per event; on a wide page the groups sit side by side -->
    <div class="flow">
    {#each byEvent as x (x.g.key)}
      <section>
      <h2 class="section-title">{x.g.num ? `[${x.g.num}] ` : ''}{x.g.name || 'event'}<span class="days">{x.g.time !== null ? ` · ${fromToday(x.g.time)}` : ''} · {x.n}</span></h2>
      <div class="group tk">
        {#each x.rows as r (r.key)}
          <button class="row" onclick={() => open(r)}>
            <span class="grow">
              {#if r.entry}
                <span class="title">{seatLine(r.entry.ticket)}{r.entry.ticket.sectorText ? ` · ${r.entry.ticket.sectorText}` : r.lot.code ? ` · ${r.lot.code}` : ''}</span>
                <span class="sub">{r.entry.ticket.serial || 'no number'}{r.entry.ticket.shareId ? (r.lot.mine === false ? ` · shared by ${r.lot.p.owner}` : ' · shared') : ''}{r.entry.splitTo ? ` · ${r.entry.splitTo === store.view.me ? 'yours' : 'a teammate\'s'}` : ''}</span>
              {:else}
                <span class="title">{r.lot.code || 'no section'}{r.lot.seats ? ` · ${r.lot.seats}` : ''} · {plural(r.n, 'ticket')}</span>
                <span class="sub">{r.lot.frozen ? 'an old lot, counted' : 'no PDF yet: counted, not one by one'}</span>
              {/if}
              <StatusPill status={r.status} badges={r.badges} />
            </span>
            <Icon name="chev" size={18} />
          </button>
        {/each}
      </div>
      </section>
    {:else}
      <div class="empty"><p>No ticket like that{g0 ? ' for this event' : ''}.</p>
        <button class="btn small" onclick={() => (only = 'all')}>Show all</button></div>
    {/each}
    </div>
  {/if}
</Page>

<style>
  .filters { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; margin: 14px 0 4px; padding-bottom: 2px; }
  .filters::-webkit-scrollbar { display: none; }
  .filters button { flex: none; display: inline-flex; align-items: center; gap: 6px; min-height: 34px; padding: 0 12px; border: 0; border-radius: 99px; background: var(--panel); border: 1px solid var(--line); font: inherit; font-size: 14px; font-weight: 600; color: var(--ink); cursor: pointer; }
  .filters button .num { color: var(--muted); font-weight: 500; }
  .filters button.on { background: var(--ink); color: var(--bg); }
  .filters button.on .num { color: inherit; opacity: .7; }
  .days { text-transform: none; font-weight: 500; letter-spacing: 0; }
  .row .grow { display: grid; gap: 3px; }
  .row :global(svg) { flex: none; color: var(--muted); }
  .flow .section-title { margin-top: 18px; }
  @media (min-width: 768px) {
    .filters { flex-wrap: wrap; overflow: visible; }
  }
  /* a wide group: the seat, its number and its status on one line */
  .tk { container: tk / inline-size; }
  @container tk (min-width: 520px) {
    .row .grow { grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) auto; align-items: center; column-gap: 14px; }
    .row { min-height: 48px; }
    .row .title { white-space: normal; overflow-wrap: anywhere; }
  }
</style>
