<script>
  /* The Sold tab's charts, drawn in plain SVG (no library):
   *   1. the price per ticket over time: a dot per sale, a line through each day's median;
   *   2. the tickets sold per day, under it on the same days, split by the top sectors;
   *   3. the sectors by price per ticket, the best-paying first.
   * They show the same sales as the list (the period and the picked sectors).
   * All prices are per ticket, in dollars. The List is the table view. */
  import { SK } from '../lib/sk.js';
  import { plural } from '../lib/fmt.js';
  import { DAY_MS, niceTicks, priceCap, usdTick, usd, dayTick, dayLong, dayTicks, nearest, jitter } from '../lib/charts.js';

  /* sales: the period's, in the picked sectors; all: every sale of the event
   * (it fixes each sector's colour); toUsd: the team's dollar rates */
  let { sales = [], all = [], toUsd = null } = $props();

  let width = $state(340);
  /* the card's inside: its 12px padding and 1px border each side */
  const W = $derived(Math.max(240, width - 26));
  const M = { l: 44, r: 10, t: 10, b: 22 };
  const plotW = $derived(W - M.l - M.r);

  /* the coloured sectors: the 5 with most tickets of the whole event, the rest "Other" */
  const TOP = 5;
  const top = $derived(SK.lastSales.topSectors(all, TOP));
  const nameOf = $derived(Object.fromEntries(SK.lastSales.sectorsIn(all).map(s => [s.key, s.section])));
  const short = section => { const d = SK.layouts.display(section); return d.text || String(section || ''); };

  /* the days run to now while the event still sells; 7 days after its last sale at most */
  const now = Date.now();
  const lastAt = $derived(sales.reduce((m, s) => Math.max(m, s.firstSeen || 0), 0));
  const trend = $derived(SK.lastSales.overTime(sales, { toUsd, to: lastAt ? Math.min(now, lastAt + 7 * DAY_MS) : 0 }));
  const days = $derived(trend.days);
  const x0 = $derived(days.length ? days[0].at : now - DAY_MS);
  const x1 = $derived(days.length ? days[days.length - 1].at + DAY_MS : now);
  const xOf = t => M.l + ((t - x0) / (x1 - x0)) * plotW;
  const slot = $derived(plotW / Math.max(1, days.length));
  const ticksX = $derived(dayTicks(days.length, plotW));

  /* ---------------- 1. price per ticket over time ---------------- */
  const H1 = 190;
  const ph1 = H1 - M.t - M.b;
  const cap1 = $derived(priceCap(trend.points.map(p => p.each)));
  const y1 = $derived(niceTicks(cap1, 4));
  const yOf1 = v => M.t + ph1 - (Math.min(v, y1.top) / y1.top) * ph1;
  const dots = $derived(trend.points.map(p => ({ ...p, x: xOf(p.at), y: yOf1(p.each), over: p.each > y1.top })));
  const over1 = $derived(dots.filter(d => d.over).length);
  const medianPts = $derived(days.filter(d => d.median !== null).map(d => ({ x: xOf(d.at + DAY_MS / 2), y: yOf1(d.median), d })));
  const medianPath = $derived(medianPts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(''));
  const allMedian = $derived(SK.lastSales.median(trend.points.map(p => p.each)));
  let hot1 = $state(-1);

  /* ---------------- 2. tickets per day ---------------- */
  const H2 = 130;
  const ph2 = H2 - M.t - M.b;
  const y2 = $derived(niceTicks(days.reduce((m, d) => Math.max(m, d.tickets), 0), 3, true));
  const groupOf = k => (top.includes(k) ? k : 'other');
  const shownGroups = $derived.by(() => {
    const seen = new Set();
    for (const d of days) for (const k of Object.keys(d.bySector)) seen.add(groupOf(k));
    return [...top.filter(k => seen.has(k)), ...(seen.has('other') ? ['other'] : [])];
  });
  const colorOf = g => (g === 'other' ? 'var(--chart-other)' : `var(--chart-${top.indexOf(g) + 1})`);
  const bw = $derived(Math.max(1, Math.min(24, slot - 2)));
  /* each day's bar, bottom up in the legend's order, a 2px gap between parts */
  const bars = $derived(days.map(d => {
    const by = {};
    for (const [k, n] of Object.entries(d.bySector)) by[groupOf(k)] = (by[groupOf(k)] || 0) + n;
    const unknown = d.tickets - Object.values(by).reduce((a, b) => a + b, 0);
    if (unknown > 0) by.other = (by.other || 0) + unknown;
    const parts = [];
    let base = M.t + ph2;
    const order = [...top, 'other'].filter(g => by[g] > 0);
    order.forEach((g, i) => {
      const h = (by[g] / y2.top) * ph2;
      const gap = i && h > 3 ? 2 : 0;
      parts.push({ g, n: by[g], y: base - h + gap, h: Math.max(0.5, h - gap), last: i === order.length - 1 });
      base -= h;
    });
    return { d, x: xOf(d.at + DAY_MS / 2) - bw / 2, parts, by };
  }));
  /* a bar's top part, with 4px rounded corners on top only */
  const roundTop = (x, y, w, h) => {
    const r = Math.min(4, w / 2, h);
    return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
  };
  let hot2 = $state(-1);

  /* ---------------- 3. price per ticket by sector ---------------- */
  const SHOW = 10;
  let allRows = $state(false);
  const secs = $derived(SK.lastSales.sectorPrices(sales, { toUsd }));
  const rows = $derived(allRows ? secs : secs.slice(0, SHOW));
  const LABEL = 64, RIGHT = 52, ROW = 28;
  const H3 = $derived(rows.length * ROW + M.b + 6);
  const cap3 = $derived(priceCap(secs.flatMap(s => s.prices)));
  const x3 = $derived(niceTicks(cap3, Math.max(2, Math.floor((W - LABEL - RIGHT) / 70))));
  const xOf3 = v => LABEL + (Math.min(v, x3.top) / x3.top) * (W - LABEL - RIGHT);
  let hot3 = $state(-1);

  /* ---------------- the tooltip ---------------- */
  /* nothing to draw: none sold yet, or none in the period and sectors picked */
  const EMPTY_H = 96;
  const emptyText = $derived((all || []).length ? 'No sale in this period or sector' : 'No sales yet');

  let tip = $state(null);   // { chart, x, y, lines: [{ b, t, key }] }
  const clear = () => { hot1 = -1; hot2 = -1; hot3 = -1; tip = null; };
  const local = (e, el) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  function show1(i) {
    hot1 = i;
    if (i < 0) { tip = null; return; }
    const p = dots[i];
    const s = p.sale;
    tip = { chart: 1, x: p.x, y: p.y, lines: [
      { h: `${dayLong(p.at)} · ${new Date(p.at).toTimeString().slice(0, 5)}` },
      { b: usd(p.each), t: 'per ticket' },
      { b: short(p.section) || '?', t: `${plural(p.tickets, 'ticket')}${s.row ? ` · row ${s.row}` : ''}` }
    ] };
  }
  function show2(i) {
    hot2 = i;
    if (i < 0) { tip = null; return; }
    const b = bars[i];
    const lines = [{ h: dayLong(b.d.at) }, { b: plural(b.d.tickets, 'ticket'), t: `in ${plural(b.d.sales, 'sale')}` }];
    for (const g of [...top, 'other']) if (b.by[g]) lines.push({ b: String(b.by[g]), t: g === 'other' ? 'Other' : short(nameOf[g]), key: colorOf(g) });
    tip = { chart: 2, x: b.x + bw / 2, y: b.parts.length ? b.parts[b.parts.length - 1].y : M.t + ph2, lines };
  }
  function show3(i) {
    hot3 = i;
    if (i < 0) { tip = null; return; }
    const s = rows[i];
    tip = { chart: 3, x: xOf3(s.median), y: i * ROW + 4, lines: [
      { h: short(s.section) },
      { b: usd(s.median), t: 'median per ticket' },
      { t: `middle half ${usd(s.q1)} to ${usd(s.q3)}` },
      { t: `all ${usd(s.low)} to ${usd(s.high)}` },
      { t: `${plural(s.tickets, 'ticket')} in ${plural(s.sales, 'sale')}` }
    ] };
  }
  /* a tap or the pointer: the nearest dot, the day under it, the row under it */
  const move1 = e => { const { x, y } = local(e, e.currentTarget); show1(nearest(dots, x, y, 24)); };
  /* a mouse leaving hides it; a finger lifting keeps it, until a tap elsewhere */
  const leave = e => { if (e.pointerType === 'mouse') clear(); };
  const move2 = e => { const { x } = local(e, e.currentTarget); const i = Math.floor((x - M.l) / slot); show2(i >= 0 && i < bars.length && bars[i].d.tickets ? i : -1); };
  const move3 = e => { const { y } = local(e, e.currentTarget); const i = Math.floor(y / ROW); show3(i >= 0 && i < rows.length ? i : -1); };
  /* the keys: arrows step through the dots, the days, the rows; Escape hides */
  function keys(e, n, cur, showFn, skip) {
    const back = e.key === 'ArrowLeft' || e.key === 'ArrowUp', fwd = e.key === 'ArrowRight' || e.key === 'ArrowDown';
    if (e.key === 'Escape') { clear(); return; }
    if (!back && !fwd) return;
    e.preventDefault();
    let i = cur < 0 ? (fwd ? -1 : n) : cur;
    do { i += fwd ? 1 : -1; } while (i >= 0 && i < n && skip && skip(i));
    if (i >= 0 && i < n) showFn(i);
  }
  const tipLeft = $derived(tip ? Math.min(Math.max(0, tip.x - 100), W - 200) : 0);
  /* above the mark when there is room in the chart, else under it */
  const tipUp = $derived(!!tip && tip.y - 12 > tip.lines.length * 19 + 16);

  const summary1 = $derived(trend.points.length
    ? `Price per ticket over time: ${plural(trend.points.length, 'sale')}, median ${usd(allMedian)}.` : 'Price per ticket over time: no sales yet.');
  const summary2 = $derived(`Tickets sold per day: ${plural(days.reduce((a, d) => a + d.tickets, 0), 'ticket')} over ${plural(days.length, 'day')}.`);
  const summary3 = $derived(secs.length ? `Price per ticket by sector: ${secs.length} sectors, ${short(secs[0].section)} pays best at a median of ${usd(secs[0].median)}.` : 'Price per ticket by sector: no sales yet.');
</script>

<div class="charts" bind:clientWidth={width}>
  <!-- 1. price per ticket over time -->
  <section class="chart">
    <header>
      <h3>Price per ticket</h3>
      <p class="sub">Each dot is a sale{trend.points.length ? ` · the line is each day's median · ${usd(allMedian)} overall` : ''}</p>
    </header>
    {#if !trend.points.length}
      <div class="empty" style:height="{EMPTY_H}px">{emptyText}</div>
    {:else}
      <div class="plot">
        <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (a chart the arrow keys step through) -->
        <svg width={W} height={H1} role="application" aria-roledescription="chart" aria-label={summary1} tabindex="0"
          onpointermove={move1} onpointerdown={move1} onpointerleave={leave} onblur={clear}
          onkeydown={e => keys(e, dots.length, hot1, show1)}>
          {#each y1.ticks as v (v)}
            <line class="grid" x1={M.l} x2={W - M.r} y1={yOf1(v)} y2={yOf1(v)} />
            <text class="tick" x={M.l - 6} y={yOf1(v) + 4} text-anchor="end">{usdTick(v)}</text>
          {/each}
          {#each ticksX as i (i)}
            <text class="tick" x={xOf(days[i].at + DAY_MS / 2)} y={H1 - 6} text-anchor="middle">{dayTick(days[i].at)}</text>
          {/each}
          {#each dots as d, i (i)}
            <circle class="dot" class:over={d.over} cx={d.x} cy={d.y} r="4" />
          {/each}
          {#if medianPts.length > 1}
            <path class="median" d={medianPath} />
          {/if}
          {#each medianPts as p, i (i)}
            <circle class="median-dot" cx={p.x} cy={p.y} r={medianPts.length > 1 ? 2.5 : 4} />
          {/each}
          {#if hot1 >= 0}
            <circle class="ring" cx={dots[hot1].x} cy={dots[hot1].y} r="6" />
          {/if}
        </svg>
        {#if tip && tip.chart === 1}{@render tipBox()}{/if}
      </div>
      {#if over1 || trend.noPrice}
        <p class="note">
          {#if over1}{plural(over1, 'sale')} over {usdTick(y1.top)} {over1 === 1 ? 'is' : 'are'} drawn at the top, not to scale.{/if}
          {#if trend.noPrice}{over1 ? ' ' : ''}{plural(trend.noPrice, 'sale')} with no price per ticket {trend.noPrice === 1 ? 'is' : 'are'} left out.{/if}
        </p>
      {/if}
    {/if}
  </section>

  <!-- 2. tickets per day, on the same days as the prices -->
  <section class="chart">
    <header>
      <h3>Tickets sold per day</h3>
      {#if shownGroups.length > 1}
        <ul class="legend" aria-label="Sectors">
          {#each shownGroups as g (g)}
            <li><i style:background={colorOf(g)}></i>{g === 'other' ? 'Other' : short(nameOf[g])}</li>
          {/each}
        </ul>
      {/if}
    </header>
    {#if !days.length}
      <div class="empty" style:height="{EMPTY_H}px">{emptyText}</div>
    {:else}
      <div class="plot">
        <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (a chart the arrow keys step through) -->
        <svg width={W} height={H2} role="application" aria-roledescription="chart" aria-label={summary2} tabindex="0"
          onpointermove={move2} onpointerdown={move2} onpointerleave={leave} onblur={clear}
          onkeydown={e => keys(e, bars.length, hot2, show2, i => !bars[i].d.tickets)}>
          {#each y2.ticks as v (v)}
            <line class="grid" x1={M.l} x2={W - M.r} y1={M.t + ph2 - (v / y2.top) * ph2} y2={M.t + ph2 - (v / y2.top) * ph2} />
            <text class="tick" x={M.l - 6} y={M.t + ph2 - (v / y2.top) * ph2 + 4} text-anchor="end">{v}</text>
          {/each}
          {#each ticksX as i (i)}
            <text class="tick" x={xOf(days[i].at + DAY_MS / 2)} y={H2 - 6} text-anchor="middle">{dayTick(days[i].at)}</text>
          {/each}
          {#each bars as b, i (b.d.day)}
            <g class="bar" class:hot={hot2 === i} class:dim={hot2 >= 0 && hot2 !== i}>
              {#each b.parts as p (p.g)}
                {#if p.last}
                  <path d={roundTop(b.x, p.y, bw, p.h)} fill={colorOf(p.g)} />
                {:else}
                  <rect x={b.x} y={p.y} width={bw} height={p.h} fill={colorOf(p.g)} />
                {/if}
              {/each}
            </g>
          {/each}
        </svg>
        {#if tip && tip.chart === 2}{@render tipBox()}{/if}
      </div>
    {/if}
  </section>

  <!-- 3. the sectors by price per ticket -->
  <section class="chart">
    <header>
      <h3>Price per ticket by sector</h3>
      <p class="sub">Best-paying first · each dot is a sale, the bar is the middle half, the line the median</p>
    </header>
    {#if !secs.length}
      <div class="empty" style:height="{EMPTY_H}px">{emptyText}</div>
    {:else}
      <div class="plot">
        <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (a chart the arrow keys step through) -->
        <svg width={W} height={H3} role="application" aria-roledescription="chart" aria-label={summary3} tabindex="0"
          onpointermove={move3} onpointerdown={move3} onpointerleave={leave} onblur={clear}
          onkeydown={e => keys(e, rows.length, hot3, show3)}>
          {#each x3.ticks as v (v)}
            <line class="grid" x1={xOf3(v)} x2={xOf3(v)} y1="0" y2={rows.length * ROW} />
            <text class="tick" x={xOf3(v)} y={H3 - 6} text-anchor="middle">{usdTick(v)}</text>
          {/each}
          {#each rows as s, i (s.key)}
            {@const cy = i * ROW + ROW / 2}
            <g class="row" class:hot={hot3 === i}>
              <rect class="hit" x="0" y={i * ROW} width={W} height={ROW} />
              <text class="label" x="0" y={cy + 4}>{short(s.section)}</text>
              <line class="track" x1={xOf3(s.low)} x2={xOf3(s.high)} y1={cy} y2={cy} />
              <rect class="iqr" x={xOf3(s.q1)} y={cy - 6} width={Math.max(2, xOf3(s.q3) - xOf3(s.q1))} height="12" rx="3" />
              {#each s.prices as v, j (j)}
                <circle class="dot small" class:over={v > x3.top} cx={xOf3(v)} cy={cy + jitter(j, 10)} r="3" />
              {/each}
              <rect class="mid" x={xOf3(s.median) - 1.25} y={cy - 9} width="2.5" height="18" rx="1" />
              <text class="value" x={W} y={cy + 4} text-anchor="end">{usdTick(s.median)}</text>
            </g>
          {/each}
        </svg>
        {#if tip && tip.chart === 3}{@render tipBox()}{/if}
      </div>
      {#if secs.length > SHOW}
        <button class="btn small more" onclick={() => (allRows = !allRows)}>{allRows ? `Show the top ${SHOW}` : `Show all ${secs.length} sectors`}</button>
      {/if}
    {/if}
  </section>
</div>

{#snippet tipBox()}
  <div class="tip" class:up={tipUp} role="status" style:left="{tipLeft}px" style:top="{tipUp ? tip.y - 12 : tip.y + 14}px">
    {#each tip.lines as l, i (i)}
      <div class="tl">
        {#if l.h}<span class="th">{l.h}</span>{/if}
        {#if l.key}<i class="key" style:background={l.key}></i>{/if}
        {#if l.b}<b>{l.b}</b>{/if}
        {#if l.t}<span>{l.t}</span>{/if}
      </div>
    {/each}
  </div>
{/snippet}

<style>
  .charts { display: grid; gap: 14px; margin-top: 10px; min-width: 0; }
  .chart { background: var(--panel); border: 1px solid var(--line); border-radius: var(--r-card); padding: 12px 12px 10px; min-width: 0; }
  header { display: grid; gap: 4px; margin-bottom: 8px; }
  h3 { margin: 0; font-size: 15px; font-weight: 650; color: var(--ink); }
  .sub, .note { margin: 0; font-size: 12.5px; color: var(--muted); }
  .note { margin-top: 6px; }
  .plot { position: relative; }
  svg { display: block; overflow: visible; touch-action: pan-y; outline: none; }
  svg:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 6px; }
  .empty { display: grid; place-items: center; color: var(--muted); font-size: 13px; background: var(--soft); border-radius: 10px; }
  .grid { stroke: var(--line); stroke-width: 1; }
  .tick { fill: var(--muted); font-size: 11px; font-variant-numeric: tabular-nums; }
  .dot { fill: var(--chart-dot); fill-opacity: .42; }
  .dot.small { fill-opacity: .5; }
  .dot.over { fill-opacity: 0; stroke: var(--chart-dot); stroke-width: 1.5; }
  .median { fill: none; stroke: var(--accent); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
  .median-dot { fill: var(--accent); stroke: var(--panel); stroke-width: 1.5; }
  .ring { fill: none; stroke: var(--ink); stroke-width: 2; }
  .bar.dim { opacity: .45; }
  .row .hit { fill: transparent; }
  .row.hot .hit { fill: var(--soft); }
  .label { fill: var(--ink); font-size: 12.5px; font-weight: 650; }
  .value { fill: var(--ink); font-size: 12px; font-weight: 650; font-variant-numeric: tabular-nums; }
  .track { stroke: var(--line); stroke-width: 2; stroke-linecap: round; }
  .iqr { fill: var(--accent-soft); stroke: var(--accent); stroke-opacity: .35; stroke-width: 1; }
  .mid { fill: var(--accent); }
  .legend { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 12.5px; color: var(--ink); }
  .legend li { display: inline-flex; align-items: center; gap: 5px; }
  .legend i { width: 10px; height: 10px; border-radius: 3px; display: inline-block; }
  .more { margin-top: 8px; }
  .tip { position: absolute; z-index: 2; width: 200px; pointer-events: none;
    background: var(--panel); color: var(--ink); border: 1px solid var(--line); border-radius: 10px;
    box-shadow: 0 6px 20px var(--shadow); padding: 7px 9px; font-size: 12.5px; display: grid; gap: 2px; }
  .tip.up { transform: translateY(-100%); }
  .tl { display: flex; align-items: baseline; gap: 6px; }
  .tl b { font-weight: 700; font-variant-numeric: tabular-nums; }
  .tl span { color: var(--muted); }
  .tl .th { color: var(--ink); font-weight: 650; }
  .key { width: 10px; height: 2.5px; border-radius: 2px; display: inline-block; flex: none; align-self: center; }
</style>
