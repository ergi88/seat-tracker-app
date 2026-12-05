<script>
  /* Which event a lot is for (plan 2.6): every event of the team still to
   * come and not archived, both kinds, with a search; past ones behind Show
   * past; + New event makes one right here (the sheet keeps what was typed)
   * and comes back with it picked. The viagogo events nobody made an event
   * of (vg: groups) are listed under "Not an event yet"; phase 2: each has
   * Make this an event (New event filled from it; Save moves what it
   * carries onto the new event, which comes back picked).
   *
   * compact: a select (a form that has other fields under it); else a list
   * to tap. extra: [{ key, name, time, past }] the vg: groups. */
  import Icon from './Icon.svelte';
  import EventForm from './EventForm.svelte';
  import { store } from '../lib/store.svelte.js';
  import { fromToday, startText } from '../lib/fmt.js';

  let { value = '', onpick = () => {}, extra = [], compact = false } = $props();
  let q = $state('');
  let past = $state(false);
  /* true: + New event; { from }: Make this an event of a viagogo event */
  let making = $state(false);

  const t0 = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })();
  const byTime = (a, b) => (a.time ?? Infinity) - (b.time ?? Infinity) || a.name.localeCompare(b.name);
  const v = $derived(store.view);
  const needle = $derived(q.trim().toLowerCase());
  const events = $derived(!v ? [] : v.events
    .filter(e => e.key === value || (!e.archived && (past || e.time === null || e.time >= t0)))
    .map(e => ({ key: e.key, name: e.info.name, num: e.num, time: e.time, site: e.siteLabel,
      text: `${e.num} ${e.info.name} ${e.title} ${e.siteLabel} ${e.info.venue || ''} ${e.search || ''}`.toLowerCase() }))
    .filter(c => !needle || c.text.includes(needle))
    .sort(byTime));
  const loose = $derived(extra
    .filter(x => x.key === value || past || !x.past)
    .map(x => ({ key: x.key, name: x.name || 'viagogo event', num: null, time: x.time ?? null, site: 'viagogo' }))
    .filter(c => !needle || c.name.toLowerCase().includes(needle))
    .sort(byTime));

  function made(e) { making = false; q = ''; onpick(e.key); }
  const fromLoose = c => ({
    name: c.name === 'viagogo event' ? '' : c.name, start: startText(c.time),
    vgEventId: String(c.key).startsWith('vg:') ? c.key.slice(3) : ''
  });
  const label = c => `${c.num ? `#${c.num} ` : ''}${c.name}${c.time !== null ? ` · ${fromToday(c.time)}` : ''} · ${c.site}`;
</script>

{#if making}
  <div class="inset">
    <p class="muted small">{making.from ? 'Make this an event' : 'New event'}: the lot is kept, and gets it once it is made.</p>
    <EventForm from={making.from || null} onsaved={made} oncancel={() => (making = false)} />
  </div>
{:else if compact}
  <select class="input" {value} onchange={e => onpick(e.currentTarget.value)}>
    <option value="">Pick the event</option>
    {#each events as c (c.key)}<option value={c.key}>{label(c)}</option>{/each}
    {#if loose.length}
      <optgroup label="Not an event yet">{#each loose as c (c.key)}<option value={c.key}>{label(c)}</option>{/each}</optgroup>
    {/if}
  </select>
  <div class="tools">
    <label class="past"><input type="checkbox" bind:checked={past} /> Show past</label>
    <button class="btn small" type="button" onclick={() => (making = true)}>+ New event</button>
  </div>
{:else}
  <input class="input" type="search" placeholder="Search events" bind:value={q} enterkeyhint="search" />
  <div class="picks">
    {#each events as c (c.key)}
      <button class="pick" type="button" onclick={() => onpick(c.key)}>
        <span class="grow"><b>{c.num ? `#${c.num} ` : ''}{c.name}</b><small>{c.site}{c.time !== null ? ` · ${fromToday(c.time)}` : ''}</small></span>
        <Icon name="chev" size={18} />
      </button>
    {/each}
    {#if loose.length}
      <p class="muted small sub">Not an event yet (viagogo only)</p>
      {#each loose as c (c.key)}
        <div class="loose">
          <button class="pick" type="button" onclick={() => onpick(c.key)}>
            <span class="grow"><b>{c.name}</b><small>viagogo{c.time !== null ? ` · ${fromToday(c.time)}` : ''}</small></span>
            <Icon name="chev" size={18} />
          </button>
          <button class="btn small make" type="button" onclick={() => (making = { from: fromLoose(c) })}>Make this an event</button>
        </div>
      {/each}
    {/if}
    {#if !events.length && !loose.length}
      <p class="muted small">{needle ? 'No event matches.' : past ? 'No events yet.' : 'No events to come.'}</p>
    {/if}
  </div>
  <div class="tools">
    <label class="past"><input type="checkbox" bind:checked={past} /> Show past</label>
    <button class="btn small" type="button" onclick={() => (making = true)}><Icon name="plus" size={16} /> New event</button>
  </div>
{/if}

<style>
  .inset { border: 1px solid var(--line); border-radius: 12px; padding: 12px; display: grid; gap: 10px; }
  .inset p { margin: 0; }
  .tools { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 8px; }
  .past { display: inline-flex; align-items: center; gap: 6px; font-size: 14px; color: var(--muted); }
  .picks { display: grid; gap: 6px; margin-top: 10px; }
  .pick {
    display: flex; align-items: center; gap: 10px; width: 100%; min-height: 52px; padding: 8px 12px;
    border: 1.5px solid var(--line); border-radius: 12px; background: var(--panel); color: var(--ink);
    font: inherit; text-align: left; cursor: pointer;
  }
  .pick :global(svg) { color: var(--muted); flex: none; }
  .pick .grow { flex: 1; min-width: 0; display: grid; }
  .pick b { font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pick small { color: var(--muted); font-size: 12.5px; }
  .sub { margin: 8px 2px 0; }
  .loose { display: flex; align-items: center; gap: 6px; }
  .loose .pick { flex: 1; min-width: 0; }
  .loose .make { flex: none; }
</style>
