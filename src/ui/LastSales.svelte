<script>
  /* The team's last sales, from viagogo's "just sold" toast on its sell
   * pages: when it was first read (the closest there is to when it sold),
   * the section, tickets and the price it showed. The extension saves them;
   * the phone only reads. */
  import { href } from '../lib/router.svelte.js';
  import { ago, clock, money, plural, eventDay } from '../lib/fmt.js';
  import { SK } from '../lib/sk.js';

  let { sales = [], showEvent = false, limit = 0 } = $props();
  const shown = $derived(limit ? sales.slice(0, limit) : sales);
  /* by day, newest first; a day's totals count all its sales, not only the ones shown */
  const days = $derived.by(() => {
    const all = SK.lastSales.byDay(sales);
    return SK.lastSales.byDay(shown).map(g => ({ ...g, line: SK.lastSales.dayLine(all.find(x => x.day === g.day) || g) }));
  });
  /* the section by its short name, the name itself as the tooltip, and no
   * sector after it (owner 2026-12-11; the extension's
   * docs/plans/sector-short-names.md S7): "General Admission" -> GA */
  const sectionOf = s => {
    const d = SK.layouts.display(s.section);
    return { text: d.text || String(s.section || ''), title: d.title };
  };
  /* its event by name and day, no #number (owner 2026-12-11): "Max Amini ·
   * Sat 26 Sep"; the tracked event's, else viagogo's own title and date */
  const eventOf = s => [s.eventTitle || s.title || '',
    eventDay(s.eventTitle ? s.eventDate || s.when : s.when).replace(/,/g, '')].filter(Boolean).join(' · ');
</script>

{#snippet body(s)}
  {@const sec = sectionOf(s)}
  <span class="sec" title={sec.title}>{sec.text}</span>
  <span class="grow">
    {#if showEvent}<span class="ev">{eventOf(s)}</span>{/if}
    <span class="sub">{plural(s.tickets, 'ticket')}{s.row ? ` · row ${s.row}` : ''} · {clock(s.firstSeen)} · {ago(s.firstSeen)}</span>
  </span>
  <span class="price num">
    <b>{money(s.price, s.currency || 'USD')}</b>
    {#if s.tickets > 1 && SK.lastSales.priceSplit(s).each !== null}<small>{money(SK.lastSales.priceSplit(s).each, s.currency || 'USD')}/pc</small>{/if}
  </span>
{/snippet}

<div class="last box">
  {#each days as g (g.day)}
    <p class="day">{g.line}</p>
    {#each g.sales as s (s.id)}
      {#if showEvent && s.eventKey}
        <a class="row" href={href.event(s.eventKey)}>{@render body(s)}</a>
      {:else}
        <div class="row">{@render body(s)}</div>
      {/if}
    {/each}
  {:else}
    <div class="row muted small">No sale saved yet. The extension asks viagogo for the latest sale of every event the team lists on, and saves the "just sold" toast of any sell page you open.</div>
  {/each}
</div>

<style>
  /* one container: each day a header strip, its sales as rows */
  .last { margin-top: 10px; }
  .day { margin: 0; padding: 7px 16px; background: var(--panel-2); font-size: var(--fs-xs); font-weight: 700; color: var(--muted); letter-spacing: .02em; }
  .row { color: var(--ink); min-height: 48px; padding: 8px 16px; text-decoration: none !important; }
  .day + .row { border-top: 1px solid var(--line); }
  .sec { font-weight: 750; min-width: 56px; }
  .grow { display: grid; min-width: 0; }
  .ev { font-weight: 600; font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .row .sub { font-size: 13px; color: var(--muted); white-space: normal; }
  .price { display: grid; justify-items: end; white-space: nowrap; }
  .price b { font-weight: 700; }
  .price small { font-size: 12.5px; color: var(--muted); }
</style>
