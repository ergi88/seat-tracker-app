<script>
  /* Money → Return: return on capital (the extension's
   * docs/plans/return-on-capital.md). How hard each lek worked: a sale's
   * profit for the money put in, per day that money was locked, from the
   * day its tickets were bought to the day they sold and the day the payout
   * reached the bank, the two weighed with the slider (R6).
   *
   * Ranked by return per day (or by profit), with Most efficient and Most
   * profit (R16); small stakes listed apart, unranked (R17); grouped by any
   * of lib/returns.js GROUPS (R19); "Compare" ticks two or more rows and
   * sets them side by side (R18). Each row says how it stands against your
   * average for the period (R20). Yours only (R21).
   *
   * filter: the Money page's search and platform filter (a row -> bool).
   * Period, weights, grouping and ranking are kept per device. */
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { lek, plural } from '../lib/fmt.js';
  import { returnRows, groupRows, PERIODS, GROUPS, periodFrom, inPeriod } from '../lib/returns.js';
  import CompareCard from './CompareCard.svelte';

  let { filter = () => true } = $props();

  const R = SK.returns;
  const v = $derived(store.view);
  const ds = store.deviceSettings;

  let period = $state(ds.rocPeriod || 'month');
  let group = $state(ds.rocGroup || 'sale');
  let sort = $state(ds.rocSort || 'perDay');
  let weight = $state(R.weightOf(ds.rocWeight));
  /* the slider moves this one; the rows follow once it is let go */
  let dragging = $state(R.weightOf(ds.rocWeight));

  function setPeriod(p) { period = p; store.saveDeviceSettings({ rocPeriod: p }); }
  function setGroup(g) { group = g; picked = []; open = null; store.saveDeviceSettings({ rocGroup: g }); }
  function setSort(s) { sort = s; store.saveDeviceSettings({ rocSort: s }); }
  function setWeight(w) { weight = R.weightOf(w); dragging = weight; store.saveDeviceSettings({ rocWeight: weight }); }

  const built = $derived(returnRows(v, { weight }));
  const from = $derived(periodFrom(period));
  const shown = $derived(built.items.filter(x => inPeriod(x, from) && filter(x)));
  const noLot = $derived(built.noLot.filter(s => inPeriod({ on: s.soldOn }, from) && filter({ sale: s, kind: 'sale' })));
  const noMoney = $derived(built.noMoney.filter(s => inPeriod({ on: s.soldOn }, from) && filter({ sale: s, kind: 'sale' })));
  const total = $derived(R.totalOf(shown));
  /* small stakes: measured against the sales, not the lots left unsold */
  const bar = $derived(R.smallBar(shown.filter(x => x.kind !== 'unsold')));
  const groups = $derived(group === 'sale' ? null : groupRows(shown, group, { events: v ? v.events : [], accounts: v ? v.accounts : [], weight }));
  const rows = $derived(groups || shown);
  const rank = $derived(R.ranked(rows, sort, groups ? 0 : bar));
  const badge = $derived(R.badges(rows, groups ? 0 : bar));

  /* ---- open one row, tick rows to compare ---- */
  let open = $state(null);
  let comparing = $state(false);
  let picked = $state([]);
  const isPicked = x => picked.includes(x.key);
  function tap(x) {
    if (comparing) picked = isPicked(x) ? picked.filter(k => k !== x.key) : [...picked, x.key];
    else open = open === x.key ? null : x.key;
  }
  function toggleCompare() { comparing = !comparing; if (!comparing) picked = []; open = null; }
  const pickedRows = $derived(picked.map(k => rows.find(x => x.key === k)).filter(Boolean));

  let showNoLot = $state(false);

  const tone = x => (x.profitL > 0 ? 'ok' : x.profitL < 0 ? 'bad' : '');
  const fmtDays = d => R.daysText(d);
  const dayText = d => (d ? new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  const openLot = lot => router.openSheet({ kind: 'purchase', id: lot.id });
  const linkLot = s => router.openSheet({ kind: 'purchase', saleId: s.id });
  const subOf = x => {
    if (x.items) {
      const sold = x.items.filter(y => y.kind !== 'unsold').length, not = x.items.length - sold;
      return [sold ? plural(sold, 'sale') : '', not ? `${not} not sold` : '', `${lek(x.costL)} → ${lek(x.payoutL)}`].filter(Boolean).join(' · ');
    }
    if (x.kind === 'unsold') return `${plural(x.qty || 0, 'ticket')} left · bought ${dayText(x.boughtOn)} · ${lek(x.costL)} lost`;
    return `${lek(x.costL)} → ${lek(x.payoutL)}`;
  };
  const clockOf = x => {
    if (x.kind === 'unsold') return `out ${fmtDays(x.days)} to the event`;
    /* a group: its sold and cash days over the tickets that sold */
    if (x.items) {
      const sold = x.items.filter(y => y.kind !== 'unsold');
      if (!sold.length) return `out ${fmtDays(x.days)} to the event`;
      const t = R.totalOf(sold);
      return [Number.isFinite(t.soldDays) ? `sold in ${fmtDays(t.soldDays)}` : '', Number.isFinite(t.cashDays) ? `cash back in ${fmtDays(t.cashDays)}` : ''].filter(Boolean).join(' · ');
    }
    const s = Number.isFinite(x.soldDays) ? `sold in ${fmtDays(x.soldDays)}` : '';
    const c = Number.isFinite(x.cashDays) ? (x.out && !x.items ? `out ${fmtDays(x.cashDays)} so far` : `cash back in ${fmtDays(x.cashDays)}`) : '';
    return [s, c].filter(Boolean).join(' · ');
  };
</script>

{#if !v}
  <div class="skeleton"></div>
{:else}
  <h2 class="section-title">Return on capital</h2>

  <div class="seg periods" role="group" aria-label="Which sales">
    {#each PERIODS as [k, label] (k)}
      <button class:on={period === k} aria-pressed={period === k} onclick={() => setPeriod(k)}>{label}</button>
    {/each}
  </div>

  <!-- a wide page: the totals and the two clocks on the left, the ranking on the right -->
  <div class="rt">
  <div class="rt-sum">
  <div class="tiles">
    <div>
      <span>Return per day</span>
      <b class="num {total.perDay > 0 ? 'ok' : total.perDay < 0 ? 'bad' : ''}">{R.perDayText(total.perDay)}</b>
      <small class="muted">{Number.isFinite(total.per30) ? `${R.pctText(total.per30)} per 30 days` : 'no sales yet'}</small>
    </div>
    <div>
      <span>Return</span>
      <b class="num {total.ret > 0 ? 'ok' : total.ret < 0 ? 'bad' : ''}">{R.pctText(total.ret, true)}</b>
      <small class="muted">{Number.isFinite(total.days) ? `money out ${fmtDays(total.days)} on average` : '—'}</small>
    </div>
    <div>
      <span>Profit</span>
      <b class="num {total.profitL > 0 ? 'ok' : total.profitL < 0 ? 'bad' : ''}">{lek(total.profitL, true)}</b>
      <small class="muted">{lek(total.costL)} put in</small>
    </div>
    <div title="What your unsold tickets of events still to come cost, and the sales whose payout is not in the bank yet">
      <span>Money locked now</span>
      <b class="num">{lek(built.locked.totalL)}</b>
      <small class="muted">{Number.isFinite(built.locked.days) ? `out ${fmtDays(built.locked.days)} on average` : 'nothing out'}</small>
    </div>
  </div>
  {#if built.locked.totalL > 0}
    <p class="note muted small">Locked: {[built.locked.stockL > 0 ? `${lek(built.locked.stockL)} in tickets not sold yet` : '', built.locked.outL > 0 ? `${lek(built.locked.outL)} in sales waiting for their payout` : ''].filter(Boolean).join(', ')}.</p>
  {/if}

  <!-- the two clocks (R6): how much each date counts in the days the money was out -->
  <div class="weights">
    <div class="wl"><span>Sold date <b class="num">{dragging}%</b></span><span>Deposit date <b class="num">{100 - dragging}%</b></span></div>
    <input type="range" min="0" max="100" step={R.WEIGHT_STEP} value={dragging} aria-label="How much the sold date counts against the deposit date"
      oninput={e => (dragging = Number(e.currentTarget.value))} onchange={e => setWeight(e.currentTarget.value)} />
    <p class="muted small">How much each date counts in the days the money was out. A sale whose payout is not in the bank yet counts the days to today.</p>
  </div>

  </div>
  <div class="rt-list">
  <div class="controls">
    <label class="field grow">
      <span class="muted small">Group by</span>
      <select class="input" value={group} onchange={e => setGroup(e.currentTarget.value)}>
        {#each GROUPS as [k, label] (k)}<option value={k}>{label}</option>{/each}
      </select>
    </label>
    <div class="field">
      <span class="muted small">Rank by</span>
      <div class="seg rank" role="radiogroup" aria-label="Rank by">
        <button role="radio" aria-checked={sort === 'perDay'} class:on={sort === 'perDay'} onclick={() => setSort('perDay')}>Return/day</button>
        <button role="radio" aria-checked={sort === 'profit'} class:on={sort === 'profit'} onclick={() => setSort('profit')}>Profit</button>
      </div>
    </div>
  </div>

  {#if rows.length}
    <div class="head">
      <p class="muted small">{comparing ? 'Tick two or more to compare them.' : `${plural(rows.length, groups ? 'group' : 'row')}, best first.`}</p>
      {#if rows.length > 1}<button class="btn small" class:primary={comparing} onclick={toggleCompare}>{comparing ? 'Done' : 'Compare'}</button>{/if}
    </div>

    {#if comparing && pickedRows.length >= 2}
      <CompareCard rows={pickedRows} />
    {/if}

    {#snippet row(x, n)}
      {@const vs = R.vsAverage(x, total)}
      <div class="item" class:sel={comparing && isPicked(x)} class:small={n === null}>
        <button class="top" onclick={() => tap(x)} aria-expanded={!comparing ? open === x.key : undefined}>
          {#if comparing}<span class="tick" class:on={isPicked(x)}>{isPicked(x) ? '✓' : ''}</span>
          {:else}<span class="no">{n === null ? '·' : n}</span>{/if}
          <span class="grow">
            <span class="title">{x.label}</span>
            <span class="pills">
              {#if badge.efficient === x}<span class="pill ok">Most efficient</span>{/if}
              {#if badge.profit === x}<span class="pill accent">Most profit</span>{/if}
              {#if x.kind === 'unsold'}<span class="pill bad">Not sold</span>{/if}
              {#if x.out && !x.items}<span class="pill low" title="Its payout is not in the bank yet: the days keep counting">still out</span>{/if}
              {#if x.items && x.out}<span class="pill low">{x.out} still out</span>{/if}
              {#if x.estimate}<span class="pill none" title="A lot's Spent was never typed (the rate of the day it was bought), or lots cover only some of its tickets">estimate</span>{/if}
              {#if n === null}<span class="pill none" title="Under a third of the usual cost of your sales in this period: shown, never ranked">small stake</span>{/if}
              {#if x.forTag}<span class="pill for-other">{x.forTag}</span>{/if}
              {#if x.heldBy}<span class="pill accent">sold by {x.heldBy}</span>{/if}
            </span>
            <span class="sub">{clockOf(x)}</span>
            <span class="sub num">{subOf(x)}</span>
          </span>
          <span class="right num">
            <b class={tone(x)}>{R.perDayText(x.perDay)}</b>
            <small>{R.pctText(x.ret, true)}{vs !== null ? ` · ${R.timesText(vs)} avg` : ''}</small>
          </span>
        </button>

        {#if !comparing && open === x.key}
          <div class="more">
            {#if x.items}
              {@const inner = R.ranked(x.items, sort, 0).ranked}
              {#each inner as y (y.key)}
                <div class="mini">
                  <span class="grow"><span class="title">{y.label}</span><span class="sub">{clockOf(y)} · {lek(y.costL)} → {lek(y.payoutL)}</span></span>
                  <span class="right num"><b class={tone(y)}>{R.perDayText(y.perDay)}</b><small>{R.pctText(y.ret, true)}</small></span>
                </div>
              {/each}
              {#if x.lot}<button class="btn small" onclick={() => openLot(x.lot)}>Open the lot</button>{/if}
            {:else}
              <div class="kv">
                {#each x.parts as p (p.lot.id)}
                  <span>Bought</span><span>{dayText(p.boughtOn)} · {plural(p.qty, 'ticket')}{Number.isFinite(p.costL) ? ` · ${lek(p.costL)}` : ''}</span>
                {/each}
                {#if x.kind !== 'unsold'}
                  <span>Sold</span><span>{dayText(x.soldOn)}</span>
                  <span>In the bank</span><span>{x.out ? 'not yet' : dayText(x.depositOn)}</span>
                {:else}
                  <span>Event</span><span>{dayText(x.on)}</span>
                {/if}
                <span>Cost</span><span class="num">{lek(x.costL)}</span>
                <span>Payout</span><span class="num">{lek(x.payoutL)}</span>
                <span>Profit</span><span class="num {tone(x)}">{lek(x.profitL, true)}</span>
                <span>Days counted</span><span class="num">{fmtDays(x.days)} ({weight}% sold, {100 - weight}% deposit)</span>
                <span>Per 30 days</span><span class="num">{R.pctText(x.per30)}</span>
                <span>Profit per day</span><span class="num">{lek(x.profitPerDay)}</span>
              </div>
              <div class="btns">
                {#each x.parts as p (p.lot.id)}<button class="btn small" onclick={() => openLot(p.lot)}>Open lot{x.parts.length > 1 ? ` bought ${dayText(p.boughtOn)}` : ''}</button>{/each}
              </div>
            {/if}
          </div>
        {/if}
      </div>
    {/snippet}

    <div class="group list">
      {#each rank.ranked as x, i (x.key)}{@render row(x, i + 1)}{/each}
    </div>
    {#if rank.small.length}
      <h2 class="section-title">Not ranked: small stakes</h2>
      <p class="note muted small">Cost under {lek(bar)}, a third of what your sales usually cost in this period.</p>
      <div class="group list">
        {#each rank.small as x (x.key)}{@render row(x, null)}{/each}
      </div>
    {/if}
  {:else}
    <div class="empty"><div class="big">📈</div><p>No sale with a lot behind it in this period.</p></div>
  {/if}

  {#if noLot.length || noMoney.length}
    <div class="left">
      {#if noLot.length}
        <button class="linkish" onclick={() => (showNoLot = !showNoLot)} aria-expanded={showNoLot}>
          {plural(noLot.length, 'sale')} with no lot behind {noLot.length === 1 ? 'it' : 'them'}: link a lot to see {noLot.length === 1 ? 'its' : 'their'} return
        </button>
        {#if showNoLot}
          <div class="group list">
            {#each noLot as s (s.id)}
              <button class="mini link" onclick={() => linkLot(s)}>
                <span class="grow"><span class="title">{s.eventTitle ? `[${s.eventNum}] ${s.eventTitle}` : s.title}</span><span class="sub">{s.section} · {plural(Number(s.tickets) || 0, 'ticket')} · sold {dayText(s.soldOn)}</span></span>
                <span class="right add small">Link a lot</span>
              </button>
            {/each}
          </div>
        {/if}
      {/if}
      {#if noMoney.length}
        <p class="muted small">{plural(noMoney.length, 'sale')} left out: {noMoney.length === 1 ? 'its' : 'their'} money can't be worked out yet (no exchange rate).</p>
      {/if}
    </div>
  {/if}
  </div>
  </div>
{/if}

<style>
  .seg { display: grid; padding: 3px; border-radius: 11px; background: var(--softer); }
  .seg button { min-height: 34px; border: 0; border-radius: 9px; background: none; font-weight: 600; font-size: 14px; color: var(--muted); cursor: pointer; }
  .seg button.on { background: var(--panel); color: var(--ink); box-shadow: inset 0 0 0 1px var(--line); }
  .seg.periods { grid-template-columns: repeat(3, 1fr); }
  .seg.rank { grid-template-columns: 1fr 1fr; }
  .seg.rank button { font-size: 13px; padding: 0 10px; white-space: nowrap; }

  /* the totals: one strip, its cells split by lines */
  .tiles { display: grid; grid-template-columns: 1fr 1fr; margin-top: 12px; background: var(--panel); border: 1px solid var(--line); border-radius: var(--r-card); overflow: hidden; }
  .tiles div { padding: 12px; display: grid; gap: 2px; min-width: 0; align-content: start; box-shadow: -1px 0 0 var(--line), 0 -1px 0 var(--line); }
  .rt { display: grid; gap: 0 var(--sp-5); align-items: start; }
  .rt-sum, .rt-list { min-width: 0; }
  @container page (min-width: 1000px) {
    .rt { grid-template-columns: minmax(320px, 1fr) minmax(0, 1.6fr); }
    .rt-sum { position: sticky; top: 12px; }
  }
  .tiles b { font-size: 18px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tiles span { font-size: 12px; color: var(--muted); }
  .tiles small { font-size: 11.5px; }
  .ok { color: var(--ok); } .bad { color: var(--bad); }
  .note { margin: 6px 4px 0; }

  .weights { margin-top: 12px; padding: 12px 14px; border-radius: var(--r-card); background: var(--panel); border: 1px solid var(--line); display: grid; gap: 6px; }
  .wl { display: flex; justify-content: space-between; font-size: 13px; color: var(--muted); }
  .wl b { color: var(--ink); }
  .weights input { width: 100%; accent-color: var(--accent); }
  .weights p { margin: 0; }

  .controls { display: flex; gap: 10px; align-items: flex-end; margin-top: 12px; }
  .controls .field { display: grid; gap: 4px; margin: 0; }
  .controls .grow { flex: 1; min-width: 0; }

  .head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: 14px 4px 6px; }
  .head p { margin: 0; }

  .list { overflow: hidden; }
  .item + .item { border-top: 1px solid var(--line); }
  .item.sel { background: var(--accent-soft); }
  .item.small .top { opacity: .75; }
  .top { display: flex; gap: 10px; width: 100%; padding: 11px 14px; border: 0; background: none; text-align: left; cursor: pointer; color: inherit; font: inherit; align-items: flex-start; }
  .top:active { background: var(--softer); }
  .grow { flex: 1; min-width: 0; display: grid; gap: 2px; }
  .title { font-weight: 650; overflow-wrap: anywhere; }
  .sub { font-size: 12.5px; color: var(--muted); }
  .pills { display: flex; flex-wrap: wrap; gap: 4px; }
  .pills:empty { display: none; }
  .right { display: grid; justify-items: end; flex: none; }
  .right b { font-size: 15px; }
  .right small { font-size: 12px; color: var(--muted); }
  .right.add { color: var(--accent); font-weight: 650; }
  .no { flex: none; min-width: 24px; height: 24px; padding: 0 6px; border-radius: 99px; background: var(--softer); display: grid; place-items: center; font-size: 12px; font-weight: 700; color: var(--muted); }
  .tick { flex: none; width: 22px; height: 22px; border-radius: 7px; border: 2px solid var(--line); display: grid; place-items: center; font-size: 13px; font-weight: 800; color: var(--accent-ink); background: var(--panel); box-sizing: border-box; }
  .tick.on { background: var(--accent); border-color: var(--accent); }

  .more { padding: 0 14px 12px 48px; display: grid; gap: 8px; }
  .kv { display: grid; grid-template-columns: auto 1fr; gap: 3px 12px; font-size: 13px; }
  .kv span:nth-child(odd) { color: var(--muted); }
  .btns { display: flex; flex-wrap: wrap; gap: 6px; }
  .mini { display: flex; gap: 10px; align-items: flex-start; padding: 8px 0; border: 0; background: none; width: 100%; text-align: left; font: inherit; color: inherit; }
  .mini + .mini { border-top: 1px solid var(--line); }
  .mini.link { padding: 10px 14px; cursor: pointer; }
  .mini .title { font-weight: 600; font-size: 13.5px; }

  .left { margin: 14px 4px 0; display: grid; gap: 8px; }
  .left p { margin: 0; }
  .linkish { border: 0; background: none; padding: 0; text-align: left; font: inherit; font-size: 13.5px; font-weight: 650; color: var(--accent); cursor: pointer; }
</style>
