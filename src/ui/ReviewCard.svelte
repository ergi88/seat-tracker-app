<script>
  /* The lot sheet's "How it went" (the extension's docs/plans/lot-review.md
   * §5, LR5–LR7): a finished lot's outcome against the payout you expected,
   * whether it was listed dearer than the market (analysis 1), what selling
   * in the first 3 days would have paid (2) and how its price was held (5),
   * with its price against the section's per day. A lot still selling shows
   * what it made so far, no verdict.
   *
   *   r   the lot's review (lib/reviews.js lotReview) */
  import { SK } from '../lib/sk.js';
  import { lek, money, plural } from '../lib/fmt.js';

  let { r } = $props();
  const Rv = SK.reviews;

  const o = $derived(r ? r.outcome : null);
  const tone = $derived(!o ? '' : o.size === 'loss' ? 'bad' : o.size === 'big' ? 'ok' : 'low');
  const expectText = $derived(!r ? '' : r.expectIn === null ? 'no expected payout typed'
    : `expected ${money(r.expectIn, r.expectCurrency)}${r.expectCurrency !== 'ALL' && Number.isFinite(r.expectL) ? ` (≈ ${lek(r.expectL)})` : ''}${r.late ? ' · set after selling, not judged' : ''}`);

  /* ---- the chart: your asking price and the section's cheapest and middle, in listing prices ---- */
  const W = 320, H = 120, PL = 36, PR = 8, PT = 8, PB = 18;
  const pts = $derived.by(() => {
    if (!r || !r.timeline || !r.timeline.days.length || !r.hasMarket) return null;
    const rows = r.timeline.days.map(d => {
      const m = r.market[d.day];
      const ok = m && m.r > 0;
      return { day: d.day, own: d.price, min: ok && m.min > 0 ? m.min / m.r : null, med: ok && m.med > 0 ? m.med / m.r : null };
    });
    if (!rows.some(x => x.med !== null || x.min !== null)) return null;
    const all = rows.flatMap(x => [x.own, x.min, x.med]).filter(n => Number.isFinite(n));
    let lo = Math.min(...all), hi = Math.max(...all);
    if (hi - lo < 1) { lo -= 1; hi += 1; }
    const pad = (hi - lo) * 0.08;
    lo -= pad; hi += pad;
    const x = i => PL + (rows.length === 1 ? (W - PL - PR) / 2 : (i * (W - PL - PR)) / (rows.length - 1));
    const y = v => PT + (1 - (v - lo) / (hi - lo)) * (H - PT - PB);
    const path = k => {
      let d = '', pen = false;
      rows.forEach((row, i) => {
        if (!Number.isFinite(row[k])) { pen = false; return; }
        d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(row[k]).toFixed(1)}`;
        pen = true;
      });
      return d;
    };
    return { rows, x, y, lo, hi, own: path('own'), min: path('min'), med: path('med') };
  });
  let hover = $state(null);
  function move(e) {
    if (!pts) return;
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    let best = 0, gap = Infinity;
    pts.rows.forEach((_, i) => { const g = Math.abs(pts.x(i) - px); if (g < gap) { gap = g; best = i; } });
    hover = best;
  }
  const cur = $derived(r ? r.currency : 'USD');
  const dayText = d => (d ? new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '');
  let table = $state(false);
</script>

{#if r && (r.state === 'done' || r.state === 'progress')}
  <h3 class="section-title">How it went{r.state === 'progress' ? ' · in progress' : ''}</h3>
  <div class="box review">
    {#if r.state === 'progress'}
      <p class="lead">{r.sold} of {plural(r.qty, 'ticket')} sold, {lek(r.sofar ? r.sofar.payoutL : r.payoutL)} so far. The review comes when the lot is sold or its event is over.</p>
      <p class="tiny muted">{expectText}</p>
    {:else if !o}
      <p class="lead muted">Its cost is not known, so there is no review: type its Spent.</p>
    {:else}
      <div class="head">
        <span class="size {tone}">{Rv.SIZE[o.size]}</span>
        <b class="num {o.profitL >= 0 ? 'ok' : 'bad'}">{lek(o.profitL, true)}</b>
        <span class="muted">{Rv.pct(o.margin, true)} on cost</span>
      </div>
      <div class="line"><span>Paid out</span><b class="num">{lek(o.payoutL)}{r.unsold ? ` · ${r.unsold} unsold` : ''}</b></div>
      <div class="line"><span>Against expected</span>
        <b class="num">{o.vsExpectL !== null ? `${lek(o.vsExpectL, true)} (${Rv.pct(o.vsExpect, true)})` : '—'}</b></div>
      <p class="tiny muted">{expectText}{o.basis === 'margin' ? ' · judged by a 25% margin instead' : ''}</p>
      {#if Number.isFinite(r.days)}<div class="line"><span>Held</span><b>{plural(r.days, 'day')}, bought to last sale</b></div>{/if}

      <div class="item">
        <span class="k">Listed dearer than the market?</span>
        <p>{Rv.verdictLine(r.tooDear, cur)}</p>
      </div>
      <div class="item">
        <span class="k">Sell at once?</span>
        <p>{Rv.sellLine(r.atOnceL, o.payoutL, r.days)}</p>
      </div>
      {#if r.style}
        <div class="item">
          <span class="k">Price style</span>
          <p>{Rv.styleLine(r.style)}</p>
        </div>
      {/if}
      {#if r.timeline && r.timeline.partial}<p class="tiny muted">Its price history is the last 30 changes only: earlier days are missing.</p>{/if}

      {#if pts}
        <div class="chart">
          <div class="legend" aria-hidden="true">
            <span><i class="sw own"></i>Your price</span><span><i class="sw med"></i>Section middle</span><span><i class="sw min"></i>Section cheapest</span>
          </div>
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <svg viewBox="0 0 {W} {H}" role="img" aria-label="Your listing price per day against the section's cheapest and middle price, in listing prices"
            onpointermove={move} onpointerleave={() => (hover = null)}>
            <line class="grid" x1={PL} x2={W - PR} y1={pts.y(pts.hi - (pts.hi - pts.lo) * 0.08)} y2={pts.y(pts.hi - (pts.hi - pts.lo) * 0.08)} />
            <line class="grid" x1={PL} x2={W - PR} y1={pts.y(pts.lo + (pts.hi - pts.lo) * 0.08)} y2={pts.y(pts.lo + (pts.hi - pts.lo) * 0.08)} />
            <text class="ax" x={PL - 4} y={pts.y(pts.hi - (pts.hi - pts.lo) * 0.08) + 3} text-anchor="end">{Math.round(pts.hi - (pts.hi - pts.lo) * 0.08)}</text>
            <text class="ax" x={PL - 4} y={pts.y(pts.lo + (pts.hi - pts.lo) * 0.08) + 3} text-anchor="end">{Math.round(pts.lo + (pts.hi - pts.lo) * 0.08)}</text>
            <text class="ax" x={PL} y={H - 4}>{dayText(pts.rows[0].day)}</text>
            <text class="ax" x={W - PR} y={H - 4} text-anchor="end">{dayText(pts.rows[pts.rows.length - 1].day)}</text>
            <path class="l min" d={pts.min} />
            <path class="l med" d={pts.med} />
            <path class="l own" d={pts.own} />
            {#if hover !== null}
              {@const row = pts.rows[hover]}
              <line class="cross" x1={pts.x(hover)} x2={pts.x(hover)} y1={PT} y2={H - PB} />
              {#if Number.isFinite(row.own)}<circle class="dot" cx={pts.x(hover)} cy={pts.y(row.own)} r="4" />{/if}
            {/if}
          </svg>
          {#if hover !== null}
            {@const row = pts.rows[hover]}
            <p class="tip num">{dayText(row.day)} · yours {money(row.own, cur)} · middle {row.med !== null ? money(row.med, cur) : '—'} · cheapest {row.min !== null ? money(row.min, cur) : '—'}</p>
          {:else}
            <p class="tip muted">Listing prices ({cur}): the section's shown prices ÷ viagogo's discount on the event. Touch the chart for a day.</p>
          {/if}
          <button class="btn small" onclick={() => (table = !table)} aria-expanded={table}>{table ? 'Hide the days' : 'Show as a table'}</button>
          {#if table}
            <table class="days">
              <thead><tr><th>Day</th><th>Yours</th><th>Middle</th><th>Cheapest</th></tr></thead>
              <tbody>{#each pts.rows as row (row.day)}<tr><td>{dayText(row.day)}</td><td class="num">{money(row.own, cur)}</td><td class="num">{row.med !== null ? money(row.med, cur) : '—'}</td><td class="num">{row.min !== null ? money(row.min, cur) : '—'}</td></tr>{/each}</tbody>
            </table>
          {/if}
        </div>
      {/if}
    {/if}
  </div>
{/if}

<style>
  .review { display: grid; gap: 8px; padding: 12px 14px; }
  .head { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
  .head b { font-size: 20px; }
  .size { font-size: 12.5px; font-weight: 750; padding: 2px 8px; border-radius: 999px; background: var(--nonebg); color: var(--none); }
  .size.ok { background: var(--okbg); color: var(--ok); }
  .size.low { background: var(--lowbg); color: var(--low); }
  .size.bad { background: var(--badbg); color: var(--bad); }
  .ok { color: var(--ok); }
  .bad { color: var(--bad); }
  .line { display: flex; justify-content: space-between; gap: 10px; font-size: 14px; }
  .line span { color: var(--muted); }
  .lead { margin: 0; font-size: 14px; }
  .item { display: grid; gap: 2px; border-top: 1px solid var(--line); padding-top: 8px; }
  .item .k { font-size: 12.5px; font-weight: 650; color: var(--muted); }
  .item p { margin: 0; font-size: 14px; line-height: 1.4; }
  .chart { display: grid; gap: 6px; border-top: 1px solid var(--line); padding-top: 8px; }
  .legend { display: flex; flex-wrap: wrap; gap: 12px; font-size: 12px; color: var(--muted); }
  .legend span { display: inline-flex; align-items: center; gap: 5px; }
  .sw { display: inline-block; width: 16px; height: 0; border-top: 2px solid var(--accent); }
  .sw.med { border-top: 1.5px dashed var(--muted); }
  .sw.min { border-top: 1.5px dotted var(--muted); }
  svg { width: 100%; height: auto; touch-action: pan-y; }
  .grid { stroke: var(--line); stroke-width: 1; }
  .ax { font-size: 9px; fill: var(--muted); }
  .l { fill: none; stroke-linecap: round; stroke-linejoin: round; }
  .l.own { stroke: var(--accent); stroke-width: 2; }
  .l.med { stroke: var(--muted); stroke-width: 1.5; stroke-dasharray: 6 3; }
  .l.min { stroke: var(--muted); stroke-width: 1.5; stroke-dasharray: 1.5 3; }
  .cross { stroke: var(--muted); stroke-width: 1; opacity: .5; }
  .dot { fill: var(--accent); stroke: var(--panel); stroke-width: 2; }
  .tip { margin: 0; font-size: 12.5px; }
  .days { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  .days th, .days td { text-align: left; padding: 3px 4px; border-bottom: 1px solid var(--line); }
  .days th { color: var(--muted); font-weight: 650; }
</style>
