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

<Page title="Venues" subtitle={v ? plural(v.venues.length, 'venue') : ''} back={() => router.back('#/settings')} refresh={false}>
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
    <div class="group">
      {#each rows as x (x.id)}
        <button class="row" onclick={() => open(x.id)}>
          <span class="grow">
            <span class="title">{x.name}</span>
            <span class="sub">{[x.city || 'no city', x.country, x.tz, x.sections.length ? plural(x.sections.length, 'section') : '', x.mapId ? 'drawn map' : ''].filter(Boolean).join(' · ')}</span>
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
</style>
