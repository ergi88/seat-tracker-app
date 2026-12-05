<script>
  /* Same as a tracked event… (phase 3, docs/plans/events-venues.md 6.4 in
   * the extension): a hand-made event merged into a ticket-site event a PC
   * has added (a phone cannot load a ticket site). The ticket-site events to
   * come, the ones it looks like first (the same venue and day, or the same
   * viagogo event: SK.events.lookAlikes), with a search. Picking one shows
   * the database's dry run in words: Merge, or Back. Merge opens the site
   * event's page: requests and seat scans work on it from then on. */
  import Sheet from '../ui/Sheet.svelte';
  import Icon from '../ui/Icon.svelte';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router, href } from '../lib/router.svelte.js';
  import { mergePreview, mergeEvents } from '../lib/actions.js';
  import { fromToday } from '../lib/fmt.js';

  let { from = '' } = $props();
  let q = $state('');
  let past = $state(false);
  let asking = $state(null);       // { into, text }: the question before Merge
  let busy = $state(false);

  const t0 = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })();
  const v = $derived(store.view);
  const ev = $derived(v && from ? v.events.find(e => e.key === from && !e.hasSite) || null : null);
  /* why a ticket-site event looks like this one, by its key */
  const why = $derived.by(() => {
    const out = {};
    if (!v || !ev) return out;
    for (const e of v.events) {
      if (!e.hasSite) continue;
      const hit = SK.events.lookAlikes(e, [ev])[0];
      if (hit) out[e.key] = hit.why;
    }
    return out;
  });
  const needle = $derived(q.trim().toLowerCase());
  const list = $derived(!v ? [] : v.events
    .filter(e => e.hasSite && (why[e.key] || (!e.archived && (past || e.time === null || e.time >= t0))))
    .filter(e => !needle || `${e.num} ${e.info.name} ${e.title} ${e.siteLabel} ${e.info.venue || ''}`.toLowerCase().includes(needle))
    .sort((a, b) => (Number(!!why[b.key]) - Number(!!why[a.key])) || (a.time ?? Infinity) - (b.time ?? Infinity) || a.num - b.num));
  const WHY = { day: 'same venue and day', viagogo: 'the same viagogo event' };

  async function pick(e) {
    busy = true;
    try {
      const res = await mergePreview(from, e.key);
      asking = { into: e, text: res.text };
    } catch (err) { store.toast(err.message, { tone: 'bad' }); } finally { busy = false; }
  }
  async function merge() {
    busy = true;
    try {
      const res = await mergeEvents(from, asking.into.key);
      store.toast(res.text);
      router.closeSheet({ all: true });
      setTimeout(() => router.go(href.event(res.key)), 320);
    } catch (err) { store.toast(err.message, { tone: 'bad' }); } finally { busy = false; }
  }
</script>

{#if v}
  <Sheet title="Same as a tracked event">
    {#if !ev}
      <p class="muted">This event is no longer here: merged or deleted.</p>
    {:else if asking}
      <div class="ask">
        <p>{asking.text}</p>
        <div class="btns">
          <button class="btn" type="button" onclick={() => (asking = null)} disabled={busy}>Back</button>
          <button class="btn primary" type="button" onclick={merge} disabled={busy || !store.online}>{busy ? 'Merging…' : 'Merge'}</button>
        </div>
      </div>
    {:else}
      <p class="muted small intro">#{ev.num} {ev.info.name} has no ticket site. Pick the eBileta, Posttick or eFinity event it is (a PC adds that one first, from its link): everything on it moves there, everyone's, and it can have requests and seat scans.</p>
      <input class="input" type="search" placeholder="Search tracked events" bind:value={q} enterkeyhint="search" />
      <div class="picks">
        {#each list as e (e.key)}
          <button class="pick" type="button" onclick={() => pick(e)} disabled={busy}>
            <span class="grow"><b>#{e.num} {e.info.name}</b>
              <small>{e.siteLabel}{e.time !== null ? ` · ${fromToday(e.time)}` : ''}{why[e.key] ? ' · ' : ''}{#if why[e.key]}<span class="like">looks like it: {WHY[why[e.key]]}</span>{/if}</small></span>
            <Icon name="chev" size={18} />
          </button>
        {:else}
          <p class="muted small">{needle ? 'No tracked event matches.' : 'No ticket-site event to come: add it on a PC first, from its link.'}</p>
        {/each}
      </div>
      <label class="past"><input type="checkbox" bind:checked={past} /> Show past</label>
    {/if}
    {#snippet footer()}
      <button class="btn close" onclick={() => router.closeSheet()} aria-label="Close"><Icon name="down" size={18} /></button>
    {/snippet}
  </Sheet>
{/if}

<style>
  .intro { margin: 0 2px 10px; }
  .ask p { margin: 0 2px 12px; line-height: 1.45; }
  .btns { display: flex; gap: 8px; justify-content: flex-end; }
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
  .like { color: var(--accent); font-weight: 600; }
  .past { display: inline-flex; align-items: center; gap: 6px; margin-top: 10px; font-size: 14px; color: var(--muted); }
  .close { flex: none; margin-left: auto; }
</style>
