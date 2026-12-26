<script>
  /* Money → Review (the extension's docs/plans/lot-review.md §5, LR7–LR16):
   * what pays across your finished lots. Plain advice first (at most 4, only
   * from 5 finished lots: LR12), the last 10 lots as a strip, the totals,
   * then the sections behind the advice: selling at once or holding (by
   * days held, and each event's price by days before it), venues, price
   * bands (from your own costs, with the market's sell-through beside
   * yours) and holding the price high (styles × outcome). Yours only (LR8).
   *
   * filter: the Money page's search (a review -> bool). The period is kept
   * per device (30 days / 90 days / all time; 90 by default). */
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { lek, plural } from '../lib/fmt.js';
  import { reviewsOf, reviewBook, PERIODS, DEFAULT_PERIOD } from '../lib/reviews.js';

  let { filter = () => true } = $props();

  const Rv = SK.reviews;
  const v = $derived(store.view);
  let period = $state(store.deviceSettings.reviewPeriod || DEFAULT_PERIOD);
  function setPeriod(p) { period = p; store.saveDeviceSettings({ reviewPeriod: p }); }

  const all = $derived(reviewsOf(v, store.mirror));
  const book = $derived(reviewBook(all.lots, { period, filter }));
  const t = $derived(book.total);

  let open = $state({ timing: false, venues: false, bands: false, held: false, lots: false });
  const toggle = k => { open = Object.assign({}, open, { [k]: !open[k] }); };
  const openLot = r => router.openSheet({ kind: 'purchase', id: r.id });

  const pctOr = (x, signed) => (Number.isFinite(x) ? Rv.pct(x, signed) : '—');
  const toneOf = x => (!Number.isFinite(x) ? '' : x > 0 ? 'ok' : x < 0 ? 'bad' : '');
  const sizes = s => `${s.loss} L · ${s.small} s · ${s.big} B`;
  const few = s => s.n < Rv.MIN_LOTS;
  const dayText = d => (d ? new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '');
  const lotName = r => `${r.eventNum ? `[${r.eventNum}] ` : ''}${r.eventName || 'Event'}${r.code ? ' · ' + r.code : ''}`;
</script>

{#if !v}
  <div class="skeleton"></div>
{:else}
  <h2 class="section-title">Lot review</h2>

  <div class="seg periods" role="group" aria-label="Which lots">
    {#each PERIODS as [k, label] (k)}
      <button class:on={period === k} aria-pressed={period === k} onclick={() => setPeriod(k)}>{label}</button>
    {/each}
  </div>

  <p class="count muted">{plural(book.done.length, 'lot')} finished{book.progress.length ? ` · ${book.progress.length} selling` : ''}{book.open.length ? ` · ${book.open.length} not sold yet` : ''}</p>

  <!-- a wide page: the advice and the totals on the left (they stay in view),
       the analyses on the right -->
  <div class="rv">
  <div class="rv-sum">
  <!-- the advice (LR16) -->
  <div class="box advice">
    {#if !book.enough}
      <p class="muted">Too few finished lots to tell yet ({book.done.length} of {Rv.MIN_LOTS}). The numbers below fill in as lots finish.</p>
    {:else if !book.advice.length}
      <p class="muted">Nothing stands out yet: no habit of yours pays clearly better or worse than the others.</p>
    {:else}
      {#each book.advice as a (a.key)}
        <p class="tip {a.tone}"><span class="dot" aria-hidden="true">{a.tone === 'bad' ? '!' : a.tone === 'good' ? '✓' : '•'}</span>{a.text}</p>
      {/each}
    {/if}
  </div>

  {#if book.done.length}
    <!-- the last 10 (L loss, s small win, B big win) -->
    <div class="strip" aria-label="Your last {book.strip.length} finished lots, oldest first">
      {#each book.strip as s (s.id)}
        <button class="mark {s.size}" onclick={() => router.openSheet({ kind: 'purchase', id: s.id })} title={Rv.SIZE[s.size]} aria-label={Rv.SIZE[s.size]}>{s.mark}</button>
      {/each}
      <small class="muted">last {book.strip.length}, oldest first · L loss · s small win · B big win</small>
    </div>

    <div class="tiles">
      <div><span>Profit</span><b class="num {toneOf(t.profitL)}">{lek(t.profitL, true)}</b><small class="muted">{pctOr(t.margin, true)} on cost</small></div>
      <div><span>At or above expected</span><b class="num">{t.withExpect ? `${t.hit} of ${t.withExpect}` : '—'}</b><small class="muted">{t.withExpect ? `middle ${pctOr(t.vsExpect, true)}` : 'no expected payouts typed'}</small></div>
      <div><span>Sold</span><b class="num">{pctOr(t.soldPct)}</b><small class="muted">{sizes(t)}</small></div>
    </div>
  {/if}
  </div>

  {#if book.done.length}
  <div class="rv-an">
    <!-- analysis 2: sell at once? -->
    <button class="sec" onclick={() => toggle('timing')} aria-expanded={open.timing}><b>Sell at once, or hold?</b><span class="muted">{book.held.length} groups</span></button>
    {#if open.timing}
      <div class="box">
        <p class="tiny muted">Your lots by days from buying to the last sale.</p>
        <table>
          <thead><tr><th>Held</th><th>Lots</th><th>Margin</th><th>vs expected</th></tr></thead>
          <tbody>
            {#each book.held as g (g.key)}
              <tr class:few={few(g.stats)}><td>{g.label}</td><td class="num">{g.stats.n}</td><td class="num {toneOf(g.stats.margin)}">{pctOr(g.stats.margin, true)}</td><td class="num">{pctOr(g.stats.vsExpect, true)}</td></tr>
            {/each}
          </tbody>
        </table>
        {#if book.events.length}
          <p class="tiny muted">The market on each event: the average sold price a ticket (in listing prices) by days before the event.</p>
          {#each book.events as e (e.key)}
            <div class="ev">
              <b>{e.num ? `[${e.num}] ` : ''}{e.name}</b>
              <div class="bars">
                {#each e.before.buckets as b (b.key)}
                  <span class="cell"><small>{b.label}</small><b class="num">{b.avg !== null ? `$${Math.round(b.avg)}` : '—'}</b><small class="muted">{b.tickets ? plural(b.tickets, 'ticket') : ''}</small></span>
                {/each}
              </div>
              {#if Number.isFinite(e.before.change)}<small class="muted">Last group against the first: {Rv.pct(e.before.change, true)}</small>{/if}
            </div>
          {/each}
        {/if}
      </div>
    {/if}

    <!-- analysis 3: venues -->
    <button class="sec" onclick={() => toggle('venues')} aria-expanded={open.venues}><b>Venues</b><span class="muted">{book.venues.length}</span></button>
    {#if open.venues}
      <div class="box">
        <table>
          <thead><tr><th>Venue</th><th>Lots</th><th>Sold</th><th>Profit</th><th>Margin</th><th>≥ expected</th></tr></thead>
          <tbody>
            {#each book.venues as g (g.key)}
              <tr class:few={few(g.stats)}><td>{g.label}</td><td class="num">{g.stats.n}</td><td class="num">{pctOr(g.stats.soldPct)}</td>
                <td class="num {toneOf(g.stats.profitL)}">{lek(g.stats.profitL, true)}</td><td class="num">{pctOr(g.stats.margin, true)}</td>
                <td class="num">{g.stats.withExpect ? `${g.stats.hit}/${g.stats.withExpect}` : '—'}</td></tr>
            {/each}
          </tbody>
        </table>
        <p class="tiny muted">Your average margin: {pctOr(t.margin, true)}. Greyed rows have fewer than {Rv.MIN_LOTS} lots.</p>
      </div>
    {/if}

    <!-- analysis 4: price bands -->
    <button class="sec" onclick={() => toggle('bands')} aria-expanded={open.bands}><b>Cheap or dear tickets?</b><span class="muted">{book.bands.length ? `${book.bands.length} bands` : 'too few lots'}</span></button>
    {#if open.bands}
      <div class="box">
        {#if !book.bands.length}
          <p class="muted">Bands need {Rv.MIN_LOTS} finished lots.</p>
        {:else}
          <p class="tiny muted">By what a ticket cost you. Market: tickets sold ÷ tickets on offer in the same sections while yours were listed. Your price: your sale price against the section's average sold price.</p>
          <table>
            <thead><tr><th>Cost a ticket</th><th>Lots</th><th>Sold</th><th>Market</th><th>Your price</th><th>Margin</th><th>L·s·B</th></tr></thead>
            <tbody>
              {#each book.bands as g (g.key)}
                <tr class:few={few(g.stats)}><td>{g.label}</td><td class="num">{g.stats.n}</td><td class="num">{pctOr(g.stats.soldPct)}</td>
                  <td class="num">{pctOr(g.stats.mktPct)}</td><td class="num">{Number.isFinite(g.stats.vsMarket) ? Rv.pct(g.stats.vsMarket - 1, true) : '—'}</td>
                  <td class="num {toneOf(g.stats.margin)}">{pctOr(g.stats.margin, true)}</td><td class="num">{g.stats.loss}·{g.stats.small}·{g.stats.big}</td></tr>
              {/each}
            </tbody>
          </table>
        {/if}
      </div>
    {/if}

    <!-- analysis 5: holding high -->
    <button class="sec" onclick={() => toggle('held')} aria-expanded={open.held}><b>Holding the price high</b><span class="muted">{book.styles.length} styles</span></button>
    {#if open.held}
      <div class="box">
        <p class="tiny muted">Each lot's price against the section's middle price until {Rv.FINAL_DAYS} days before its event.</p>
        {#if !book.styles.length}
          <p class="muted">No finished lot has a viagogo price history yet: a lot's style comes from the listings that held its tickets.</p>
        {:else}
        <table>
          <thead><tr><th>Style</th><th>Lots</th><th>Loss</th><th>Small</th><th>Big</th><th>Profit</th><th>Unsold</th></tr></thead>
          <tbody>
            {#each book.styles as g (g.key)}
              <tr class:few={few(g.stats)}><td>{g.label}</td><td class="num">{g.stats.n}</td><td class="num">{g.stats.loss}</td><td class="num">{g.stats.small}</td><td class="num">{g.stats.big}</td>
                <td class="num {toneOf(g.stats.profitL)}">{lek(g.stats.profitL, true)}</td><td class="num">{g.stats.unsold}</td></tr>
            {/each}
          </tbody>
        </table>
        {/if}
      </div>
    {/if}

    <!-- every finished lot -->
    <button class="sec" onclick={() => toggle('lots')} aria-expanded={open.lots}><b>Finished lots</b><span class="muted">{book.done.length}</span></button>
    {#if open.lots}
      <div class="box rows">
        {#each book.done.slice().reverse() as r (r.id)}
          <button class="row" onclick={() => openLot(r)}>
            <span class="grow"><b>{lotName(r)}</b>
              <small class="muted">{dayText(r.doneOn)} · {Rv.SIZE[r.outcome.size]}{r.tooDear && r.tooDear.verdict ? ` · ${Rv.VERDICT[r.tooDear.verdict]}` : ''}{r.style ? ` · ${Rv.STYLE[r.style.style]}` : ''}</small></span>
            <b class="num {toneOf(r.outcome.profitL)}">{lek(r.outcome.profitL, true)}</b>
          </button>
        {/each}
      </div>
    {/if}
  </div>
  {/if}
  </div>
{/if}

<style>
  .seg { display: grid; padding: 3px; border-radius: 11px; background: var(--softer); margin-bottom: 6px; }
  .seg button { min-height: 34px; border: 0; border-radius: 9px; background: none; font: inherit; font-weight: 600; font-size: 14px; color: var(--muted); cursor: pointer; }
  .seg button.on { background: var(--panel); color: var(--ink); box-shadow: inset 0 0 0 1px var(--line); }
  .seg.periods { grid-template-columns: repeat(3, 1fr); }
  .count { margin: 0 4px 8px; font-size: 13px; }
  .advice { display: grid; gap: 8px; padding: 12px 14px; margin-bottom: 10px; }
  .advice p { margin: 0; font-size: 14px; line-height: 1.4; display: flex; gap: 8px; }
  .dot { flex: none; width: 18px; height: 18px; border-radius: 50%; display: inline-grid; place-items: center; font-size: 11px; font-weight: 800; background: var(--nonebg); color: var(--none); }
  .tip.good .dot { background: var(--okbg); color: var(--ok); }
  .tip.bad .dot { background: var(--badbg); color: var(--bad); }
  .strip { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin: 0 2px 10px; }
  .strip small { flex-basis: 100%; font-size: 11.5px; }
  .mark { width: 26px; height: 26px; border-radius: 6px; border: 0; font: inherit; font-size: 12.5px; font-weight: 800; cursor: pointer; background: var(--lowbg); color: var(--low); }
  .mark.loss { background: var(--badbg); color: var(--bad); }
  .mark.big { background: var(--okbg); color: var(--ok); }
  /* the totals: one strip, its cells split by lines */
  .tiles { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin-bottom: 10px; background: var(--panel); border: 1px solid var(--line); border-radius: var(--r-card); overflow: hidden; }
  .tiles > div { padding: 10px; display: grid; gap: 2px; min-width: 0; align-content: start; box-shadow: -1px 0 0 var(--line), 0 -1px 0 var(--line); }
  .rv { display: grid; gap: 0 var(--sp-5); align-items: start; }
  .rv-sum, .rv-an { min-width: 0; }
  @container page (min-width: 1000px) {
    .rv { grid-template-columns: minmax(320px, 1fr) minmax(0, 1.6fr); }
    .rv-sum { position: sticky; top: 12px; }
    .rv-an > .sec:first-child { border-top: 0; padding-top: 0; }
  }
  .tiles span { font-size: 11.5px; font-weight: 650; color: var(--muted); }
  .tiles b { font-size: 16px; }
  .tiles small { font-size: 11.5px; }
  .sec { display: flex; justify-content: space-between; align-items: baseline; width: 100%; border: 0; background: none; font: inherit; padding: 10px 4px; cursor: pointer; color: var(--ink); border-top: 1px solid var(--line); }
  .sec b { font-size: 15px; }
  .box { padding: 10px 12px; margin-bottom: 8px; display: grid; gap: 8px; overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  th, td { text-align: left; padding: 4px; border-bottom: 1px solid var(--line); white-space: nowrap; }
  th { color: var(--muted); font-weight: 650; }
  tr.few td { color: var(--muted); }
  .ok { color: var(--ok); }
  .bad { color: var(--bad); }
  .ev { display: grid; gap: 4px; }
  .bars { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 4px; }
  .cell { display: grid; gap: 1px; padding: 2px 4px; min-width: 0; border-left: 1px solid var(--line); }
  .cell small { font-size: 10px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cell b { font-size: 12.5px; }
  .rows { padding: 0; gap: 0; }
  .row { display: flex; align-items: center; gap: 10px; width: 100%; border: 0; background: none; font: inherit; text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--line); cursor: pointer; color: var(--ink); }
  .row .grow { flex: 1; min-width: 0; display: grid; }
  .row small { font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
