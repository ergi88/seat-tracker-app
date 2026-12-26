<script>
  /* New event / Edit event (2026-12-04, plan 2.2; the popup's eventForm).
   *
   * An event made here has no ticket site: never scanned, never requested;
   * it takes lots, listings, sales and the price list like any event.
   * Required for one: type, title, date and venue (the venue's time zone
   * makes its local time a real moment). On a ticket-site event the site's
   * title stays; the rest is anyone's on the team to change.
   *
   * Checked as the database checks it (core/events.js check): the missing
   * required fields once Save is pressed, the rest as you type, warnings
   * (no viagogo link…) never stop Save.
   *
   * Phase 2 (plan 2.7): a viagogo link the event did not have asks first
   * what it would move onto it (your lots, listings and sales, the team's,
   * last sales and stored scans): Link and save moves them all; Back saves
   * nothing. Make this an event opens it filled from a viagogo event
   * (from: { name, start, when, venue, vgEventId, url }, SK.events
   * draftFromViagogo), with the group's own lots to move (purchases). */
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { createEvent, updateEvent } from '../lib/actions.js';
  import TimeField from './TimeField.svelte';
  import { plural } from '../lib/fmt.js';
  import VenueForm from './VenueForm.svelte';
  import ImageField from './ImageField.svelte';

  /* event: the view's event to edit, or null for a new one */
  let { event = null, from = null, purchases = [], onsaved = () => {}, oncancel = null } = $props();
  const E = SK.events;
  const P = SK.profit;
  const REQUIRED = ['Pick the type.', 'Type the title.', 'Pick the date.', 'Pick the venue (+ New venue if it is not there).'];
  // svelte-ignore state_referenced_locally
  const site = !!(event && event.hasSite);

  // svelte-ignore state_referenced_locally
  const form0 = !event && from ? E.draftFromViagogo(from, store.view ? store.view.venues : [], Date.now()) : E.formOf(event);
  let d = $state(Object.assign(form0, {
    viagogo: form0.viagogo.length ? form0.viagogo : [''],
    stubhub: form0.stubhub.length ? form0.stubhub : ['']
  }));
  let tried = $state(false);
  let busy = $state(false);
  let failed = $state('');
  /* a venue viagogo names that the team has not got: searched for, + New venue offers it */
  // svelte-ignore state_referenced_locally
  let venueQuery = $state(form0.venueName || '');
  // svelte-ignore state_referenced_locally
  let picking = $state(!d.venueId);
  let newVenue = $state(false);
  /* { text, fields }: what Save would move, asked */
  let asking = $state(null);

  const venues = $derived(store.view ? store.view.venues : []);
  const venue = $derived(venues.find(x => x.id === d.venueId) || null);
  const found = $derived(venueQuery.trim() ? E.findVenues(venueQuery, venues) : venues);
  const kind = $derived(E.kindOf(d.kind));
  const built = $derived(E.titleOf(d.kind, d.details));
  const shownTitle = $derived(d.titleAuto && built ? built : d.title);

  const fields = () => E.formFields(d);
  const check = $derived(E.check(Object.assign(fields(), { site: site ? event.site : null, links: E.formLinks(d) }),
    { events: (store.mirror && store.mirror.events) || {}, venues: (store.mirror && store.mirror.venues) || {}, key: event ? event.key : undefined, now: Date.now() }));
  /* the picture box says its own (ImageField): not twice */
  const imageSaid = $derived(new Set([...E.imageCheck(d.imageUrl).errors, ...E.imageCheck(d.imageUrl).warnings]));
  const errors = $derived((tried ? check.errors : check.errors.filter(x => !REQUIRED.includes(x))).filter(x => !imageSaid.has(x)));
  const warnings = $derived(check.warnings.filter(x => !imageSaid.has(x)));

  function typeTitle(value) { d.title = value; d.titleAuto = false; }
  function pickVenue(v) { d.venueId = v.id; picking = false; venueQuery = ''; }

  async function save() {
    tried = true;
    failed = '';
    if (check.errors.length) return;
    await send(fields(), false);
  }

  /* confirmed: "Link and save", the same fields again */
  async function send(f, confirmed) {
    busy = true;
    const opts = { confirmed, purchases };
    try {
      const out = event ? await updateEvent(event.key, f, opts) : await createEvent(f, opts);
      if (out.confirm) { asking = { text: out.text, fields: f }; return; }
      asking = null;
      const moved = out.moved && out.moved.total ? ` · ${plural(out.moved.total, 'item')} moved onto it` : '';
      store.toast(`${event ? 'Saved' : 'Created'} #${out.event.num} ${out.event.title}${moved}${out.warnings.length ? ': ' + out.warnings[0] : ''}`);
      onsaved(out.event, out.warnings);
    } catch (e) { asking = null; failed = e.message; store.toast(e.message, { tone: 'bad' }); } finally { busy = false; }
  }
</script>

<div class="ev-form">
  <label class="field"><span>Type</span>
    <select class="input" bind:value={d.kind}>{#each E.KINDS as k (k.key)}<option value={k.key}>{k.label}</option>{/each}</select></label>
  {#if kind.fields.length}
    <div class="two">
      {#each kind.fields as fk (fk)}
        <label class="field" class:wide={fk === 'lineup'}><span>{E.fieldLabel(fk)}</span>
          <input class="input" bind:value={d.details[fk]} autocomplete="off" placeholder={fk === 'competition' ? 'optional' : ''} /></label>
      {/each}
    </div>
  {/if}

  {#if site}
    <div class="field"><span>Title</span><p class="fixed">{event.title} <span class="muted small">(the ticket site's title stays)</span></p></div>
  {:else}
    <label class="field"><span>Title</span>
      <span class="line">
        <input class="input" value={shownTitle} oninput={e => typeTitle(e.currentTarget.value)} autocomplete="off"
          placeholder={kind.builds ? 'built from the fields above' : "the event's name"} />
        {#if !d.titleAuto && kind.builds}<button class="btn small" type="button" onclick={() => (d.titleAuto = true)}>Build from fields</button>{/if}
      </span></label>
  {/if}

  <div class="field"><span>{site ? 'Venue' : 'Venue (its time zone sets the time)'}</span>
    {#if newVenue}
      <div class="inset">
        <VenueForm name={venueQuery} onsaved={v => { pickVenue(v); newVenue = false; }} oncancel={() => (newVenue = false)} />
      </div>
    {:else if venue && !picking}
      <span class="line"><b class="grow">{E.venueLabel(venue)}</b><span class="muted small">{venue.tz}</span>
        <button class="btn small" type="button" onclick={() => (picking = true)}>Change</button></span>
    {:else}
      <input class="input" type="search" bind:value={venueQuery} placeholder="Search by name, city or another spelling" autocomplete="off" />
      <div class="picks">
        {#each found.slice(0, 8) as v (v.id)}
          <button class="btn small pick" type="button" onclick={() => pickVenue(v)}>{E.venueLabel(v)}</button>
        {/each}
        {#if !found.length}<span class="muted small">No venue matches.</span>{/if}
        <button class="btn small" type="button" onclick={() => (newVenue = true)}>+ New venue{venueQuery.trim() ? ` "${venueQuery.trim()}"` : ''}</button>
        {#if venue}<button class="btn small" type="button" onclick={() => (picking = false)}>Keep {venue.name}</button>{/if}
      </div>
    {/if}
  </div>

  <div class="two">
    <label class="field"><span>Date</span><input class="input" type="date" bind:value={d.startsOn} /></label>
    <label class="field"><span>Time, 24 h (empty: TBA)</span><TimeField bind:value={d.startsTime} empty /></label>
  </div>
  <label class="field"><span>Status</span>
    <select class="input" bind:value={d.status}>{#each E.STATUSES as s (s.key)}<option value={s.key}>{s.label}</option>{/each}</select></label>

  <ImageField bind:value={d.imageUrl} kind={d.kind} />

  {#each Object.keys(E.MARKETS) as market (market)}
    <div class="field"><span>{E.MARKETS[market]} links</span>
      {#each d[market] as _, i}
        <span class="line">
          <input class="input" bind:value={d[market][i]} autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="url"
            placeholder={market === 'viagogo' ? 'https://www.viagogo.com/…/E-123456789' : 'https://www.stubhub.com/…/event/123456'} />
          {#if d[market].length > 1}<button class="btn small" type="button" aria-label="Remove this link" onclick={() => d[market].splice(i, 1)}>✕</button>{/if}
        </span>
      {/each}
      <button class="btn small add" type="button" onclick={() => d[market].push('')}>+ Add another</button>
    </div>
  {/each}

  <label class="field"><span>Original ticket link</span>
    <input class="input" bind:value={d.ticketUrl} inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://… where the tickets are sold first" /></label>
  <label class="field"><span>Face-value currency (a new lot's currency)</span>
    <input class="input" bind:value={d.faceCurrency} list="face-currencies" maxlength="3" autocapitalize="characters" placeholder="EUR"
      oninput={e => (d.faceCurrency = e.currentTarget.value.toUpperCase())} />
    <datalist id="face-currencies">{#each P.CURRENCIES as c}<option value={c}></option>{/each}</datalist></label>
  <label class="field"><span>Notes</span><textarea class="input" rows="2" bind:value={d.notes}></textarea></label>

  {#if errors.length || failed}
    <div class="banner bad">{#each errors as e}<div>{e}</div>{/each}{#if failed && !errors.includes(failed)}<div>{failed}</div>{/if}</div>
  {/if}
  {#if warnings.length}<div class="banner low">{#each warnings as w}<div>{w}</div>{/each}</div>{/if}

  {#if asking}
    <div class="ask banner low">
      <p>{asking.text}</p>
      <div class="actions">
        <button class="btn" type="button" onclick={() => (asking = null)} disabled={busy}>Back</button>
        <button class="btn primary grow" type="button" onclick={() => send(asking.fields, true)} disabled={busy}>{busy ? 'Saving…' : 'Link and save'}</button>
      </div>
    </div>
  {:else}
    <div class="actions">
      {#if oncancel}<button class="btn" type="button" onclick={oncancel} disabled={busy}>Cancel</button>{/if}
      <button class="btn primary grow" type="button" onclick={save} disabled={busy}>{busy ? 'Saving…' : event ? 'Save event' : 'Create event'}</button>
    </div>
  {/if}
</div>

<style>
  .ev-form { display: grid; gap: 12px; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .two .wide { grid-column: 1 / -1; }
  .line { display: flex; align-items: center; gap: 8px; }
  .line .input { flex: 1; min-width: 0; }
  .line .grow { flex: 1; min-width: 0; }
  .field .line + .line { margin-top: 6px; }
  .fixed { margin: 0; }
  .picks { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
  .pick { font-weight: 500; }
  .add { justify-self: start; margin-top: 6px; }
  .inset { border: 1px solid var(--line); border-radius: 12px; padding: 12px; }
  textarea { resize: vertical; }
  .actions { display: flex; gap: 8px; }
  .actions .grow { flex: 1; }
  .banner div + div { margin-top: 4px; }
  .ask { display: grid; gap: 10px; }
  .ask p { margin: 0; }
</style>
