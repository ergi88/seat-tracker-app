<script>
  /* The team's venues (2026-12-04): each with its city and how many events
   * are at it. A venue's time zone turns an event's local time into a real
   * moment; its sections are what a lot on a hand-made event picks from;
   * its drawn map, the stadium page's drawing. Tap one to edit it, + for a
   * new one. Anyone on the team edits them. */
  import Page from '../ui/Page.svelte';
  import Icon from '../ui/Icon.svelte';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { plural } from '../lib/fmt.js';

  const v = $derived(store.view);
  let q = $state('');
  const rows = $derived(!v ? [] : q.trim() ? SK.events.findVenues(q, v.venues) : v.venues);
  const missing = $derived(v ? v.venues.filter(x => !x.city || !x.country) : []);
  const open = id => router.openSheet({ kind: 'venue', id });
</script>

<Page title="Venues" subtitle={v ? plural(v.venues.length, 'venue') : ''} back={() => router.back('#/settings')} refresh={false} wide>
  {#snippet actions()}
    <button class="icon-btn" onclick={() => open(null)} aria-label="New venue"><Icon name="plus" /></button>
  {/snippet}

  {#if v}
    {#if v.venues.length > 6}
      <input class="input search" type="search" placeholder="Find a name, city or another spelling" bind:value={q} enterkeyhint="search" />
    {/if}
    {#if missing.length && !q}
      <div class="banner low">{plural(missing.length, 'venue')} with no city or country: the duplicate check reads the city.</div>
    {/if}
    <div class="group tbl-l">
      {#if rows.length}<div class="th" aria-hidden="true"><span>Venue</span><span>City</span><span>Country</span><span>Time zone</span><span>Sections</span><span>Map</span><span>Events</span></div>{/if}
      {#each rows as x (x.id)}
        <button class="row" onclick={() => open(x.id)}>
          <span class="grow">
            <span class="title">{x.name}</span>
            <!-- its parts: one line split by dots on a phone, the table's cells on a wide page -->
            <span class="sub parts"><span>{x.city || 'no city'}</span><span>{x.country || ''}</span><span>{x.tz || ''}</span><span>{x.sections.length ? plural(x.sections.length, 'section') : ''}</span><span>{x.mapId ? 'drawn map' : ''}</span></span>
          </span>
          <span class="count num">{x.events ? plural(x.events, 'event') : 'unused'}</span>
        </button>
      {:else}
        <div class="empty">
          <p>{q ? 'No venue matches.' : 'No venues yet. A ticket-site event brings its own; + adds one.'}</p>
        </div>
      {/each}
    </div>
    <p class="muted small hint">The whole team shares these. A venue in use can't be deleted: move its events first.</p>
  {/if}
</Page>

<style>
  .search { margin: 12px 0 10px; }
  .banner { margin-top: 12px; }
  .group { margin-top: 12px; }
  .row .title, .row .sub { display: block; }
  .row .title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .row .sub { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .count { font-size: 13px; color: var(--muted); white-space: nowrap; }
  .empty { display: grid; gap: 12px; justify-items: center; padding: 22px 16px; text-align: center; }
  .empty p { margin: 0; color: var(--muted); }
  .hint { margin: 8px 4px 0; }
  .parts > span:empty { display: none; }
  .parts > span:not(:empty) ~ span:not(:empty)::before { content: ' · '; }
  .th { display: none; }
  /* a wide list: a table, one venue a line */
  .tbl-l { container: vens / inline-size; }
  @container vens (min-width: 760px) {
    .th, .row { display: grid; grid-template-columns: minmax(200px, 1.6fr) minmax(90px, 1fr) minmax(70px, .7fr) minmax(120px, 1fr) minmax(80px, .7fr) minmax(80px, .6fr) minmax(70px, auto); column-gap: 16px; align-items: center; }
    .th { padding: 8px 16px; font-size: var(--fs-xs); font-weight: 700; letter-spacing: .04em; text-transform: uppercase; color: var(--muted); background: var(--panel-2); }
    .th span:last-child, .count { text-align: right; }
    .row .grow, .row .parts { display: contents; }
    .parts > span { display: block; font-size: var(--fs-sm); color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .parts > span::before { content: none !important; }
    .parts > span:empty { display: block; }
  }
</style>
