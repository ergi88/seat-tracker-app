<script>
  /* Money → Sales: your viagogo sales as the extension's My Sales drawer
   * shows them — totals (profit, sold, spent, you get), then each event with
   * its date beside its name and its sections or all its sales, every sale
   * with when it sold (to the minute), tickets, row, seats, sale, listing and
   * request numbers, buy price, what it sold for, profit and spent + profit.
   * A sale in the bank counts its share of the deposit ("in bank"); one not
   * yet, today's rate. What it cost is its lots' Spent, when lots cover it.
   *
   * Sales are numbered per event, oldest first, so a number stays the same
   * when new sales come in. "Select" lets you tick any sales — say 1, 6 and 8
   * of one event — and the bar at the bottom adds them up.
   *
   * Selling for someone else (SK.whose): a sale with someone else's tickets
   * says whose ("for Ana") and counts only your share; one all theirs is
   * greyed. A teammate's sale of your tickets (read-only) says who sold it
   * and counts your share, "With Sam" until Sam hands the money over. */
  import { SK } from '../lib/sk.js';
  import { lek, money, win, fromToday, eventDate, soldDate, saleRefs, ago } from '../lib/fmt.js';
  import { byNearest } from '../lib/model.js';
  import { namesShown } from '../lib/vgview.js';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import EventName from './EventName.svelte';
  import MarketChip from './MarketChip.svelte';

  /* sales: the ones shown (the search may hide some); every: all of yours,
   * for the numbers and the ticked ones, so a search never changes them */
  let { sales = [], every = null, empty } = $props();
  /* sales of a listing holding tickets that did not say which ones (lib/lots.js toPick) */
  const toPick = $derived(new Set(((store.view && store.view.inventory && store.view.inventory.toPick) || []).map(k => k.sale.id)));
  const pickTickets = s => router.openSheet({ kind: 'listing', id: s.listingId, tab: 'listing' });
  const all = $derived(every || sales);
  const names = $derived((store.view && store.view.names) || {});

  const P = SK.profit;
  const S = SK.sales;
  /* each sale's money stage (lib/model.js sets s.stage: sold, awaiting payout, paid out, done) */
  const ST = SK.stages;

  /* ---------------- grouping and numbering --------------------------- */

  const g = $derived.by(() => {
    const out = S.groupSales(sales);
    for (const e of out.events) {
      const first = e.sections[0] && e.sections[0].sales[0];
      e.all = e.sections.flatMap(x => x.sales).sort(byDate);
      e.time = (e.all.find(s => Number.isFinite(s.time)) || {}).time ?? null;
      e.num = first ? first.eventNum : null;
      /* beside its name: viagogo's date, else its tracked event's (lib/model.js sale.time) */
      e.date = eventDate(e.when, e.time);
    }
    out.events.sort((a, b) => byNearest()(a, b) || String(b.lastSold).localeCompare(String(a.lastSold)));
    return out;
  });
  const byDate = (a, b) => String(b.soldAt || b.soldOn || '').localeCompare(String(a.soldAt || a.soldOn || '')) || String(b.id).localeCompare(String(a.id));
  /* sale id -> its number in its event, 1 = the oldest */
  const numbers = $derived.by(() => {
    const out = {};
    for (const e of S.groupSales(all).events) e.sections.flatMap(x => x.sales).sort(byDate).reverse().forEach((s, i) => { out[s.id] = i + 1; });
    return out;
  });

  /* ---------------- open, view, selection ---------------------------- */

  let openEv = $state(new Set());
  let openSec = $state(new Set());
  let openSale = $state('');
  let views = $state({});                          // event key -> 'sections' | 'all'
  let selecting = $state(false);
  let picked = $state(new Set());

  const flip = (set, k) => { const n = new Set(set); if (n.has(k)) n.delete(k); else n.add(k); return n; };
  const viewOf = e => views[e.key] || 'sections';

  function tapSale(s) {
    if (selecting) { picked = flip(picked, s.id); navigator.vibrate?.(5); }
    else openSale = openSale === s.id ? '' : s.id;
  }
  /* a whole event or section at once: all on, or all off if they already are */
  const allPicked = list => list.length > 0 && list.every(s => picked.has(s.id));
  const somePicked = list => list.some(s => picked.has(s.id));
  function pickAll(list) {
    const n = new Set(picked);
    const on = !allPicked(list);
    for (const s of list) { if (on) n.add(s.id); else n.delete(s.id); }
    picked = n;
    navigator.vibrate?.(5);
  }
  function startSelect() { selecting = true; }
  function stopSelect() { selecting = false; picked = new Set(); }

  /* what the ticked sales come to, the same sums as everywhere else */
  const chosen = $derived(all.filter(s => picked.has(s.id)));
  const chosenTotal = $derived(chosen.length ? S.groupSales(chosen).total : null);
  /* "Albania vs Finland 1, 6, 8 · Kosovo 2" */
  const chosenNames = $derived(S.groupSales(chosen).events.map(e => {
    const ns = e.sections.flatMap(x => x.sales).map(s => numbers[s.id]).sort((a, b) => a - b);
    return `${shortTitle(e)} ${ns.join(', ')}`;
  }).join(' · '));

  /* ---------------- words -------------------------------------------- */

  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  /* "2026-10-06T20:45:00" -> "Tue, 06 Oct 2026 · 20:45", as the drawer writes it */
  function fmtDate(v, withTime) {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(String(v || ''));
    if (!m) return String(v || '');
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    const day = `${DAYS[d.getUTCDay()]}, ${m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}`;
    return withTime && m[4] ? `${day} · ${m[4]}:${m[5]}` : day;
  }
  /* "06 Oct", with the year only when it is not this one */
  const shortDate = v => { const f = fmtDate(v); return f ? f.replace(/^\w+, /, '').replace(` ${new Date().getFullYear()}`, '') : '—'; };
  const soldText = sold => Object.entries(sold || {}).map(([c, n]) => money(n, c)).join(' + ') || '—';
  const bare = (n, signed) => lek(n, signed).replace(/\s*L$/, '');
  const tone = n => (n >= 0 ? 'ok' : 'bad');
  const titleOf = e => (e.num ? `[${e.num}] ${e.title || 'Unknown event'}` : e.title || 'Unknown event');
  const shortTitle = e => String(e.title || '?').split(/\s+-\s+|\s+·\s+/)[0];
</script>

{#snippet sumLine(t)}
  <span class="sum">
    <span class="sr1">
      <span>{t.tickets} ticket{t.tickets === 1 ? '' : 's'} · {t.sales} sale{t.sales === 1 ? '' : 's'}{#if t.others && t.others.tickets}{' '}<span class="muted" title="Sold for someone else: their money is theirs, left out of these totals">+ {t.others.tickets} for others</span>{/if}</span>
      {#if t.counted}<b class="num {tone(t.profitL)}">{lek(t.profitL, true)} <small>{win(t.winRate)}</small></b>
      {:else}<span class="muted">no buy price</span>{/if}
    </span>
    <span class="sr2 num">
      sold {soldText(t.sold)} · {t.counted ? `spent ${lek(t.costL)}${t.counted < t.sales ? ` (${t.counted} of ${t.sales})` : ''}` : 'spent —'}{#if t.counted} · <b class="nw">you get {lek(t.costL + t.profitL)}</b>{/if}
    </span>
  </span>
{/snippet}

{#snippet check(on, some)}
  <span class="tick" class:on class:some={!on && some} aria-hidden="true">{on ? '✓' : some ? '–' : ''}</span>
{/snippet}

{#snippet saleRow(s, withSection)}
  {@const m = s.money || {}}
  {@const paid = S.isPaid(s)}
  {@const pt = s.part && s.part.parts && s.part.parts.length ? s.part : null}
  <button class="sale" class:unpaid={!paid} class:others={pt && !(pt.own > 0)} class:sel={picked.has(s.id)} aria-pressed={selecting ? picked.has(s.id) : undefined}
    aria-expanded={selecting ? undefined : openSale === s.id} onclick={() => tapSale(s)}>
    {#if selecting}{@render check(picked.has(s.id), false)}{/if}
    <span class="no num" title="Sale {numbers[s.id]} of this event, oldest first">{numbers[s.id]}</span>
    <span class="body">
      <span class="l1">
        <span class="sd num" title={s.soldAt ? `Sold ${fmtDate(s.soldAt, true)}` : 'The day it sold'}>{soldDate(s)}</span>
        {#if s.market === 'stubhub'}<MarketChip market="stubhub" />{/if}
        <span class="sq">{[withSection ? s.section : '', `${s.tickets || '?'} tkt`, s.row ? 'row ' + s.row : '', s.seats ? 'seats ' + s.seats : ''].filter(Boolean).join(' · ')}</span>
        <span class="sp num">{money(s.amount, s.currency)}</span>
      </span>
      <span class="l2">
        <span class="sn num">{saleRefs(s)}</span>
        <b class="num {m.missing === null ? tone(m.profitL) : 'muted'}">{m.missing === null ? lek(m.profitL, true) : '—'}{#if m.missing === null && m.winRate}{' '}<small>{win(m.winRate)}</small>{/if}</b>
      </span>
      <span class="sb num">{s.buy ? `bought ${money(s.buy.amount, s.buy.currency)} each${s.buy.currency !== 'ALL' && Number(s.buy.lek) > 0 ? ` (${lek(s.buy.lek)})` : ''}` : 'no buy price'}</span>
      {#if m.missing === null}
        <span class="sg num">spent {bare(m.costL)} + profit {bare(m.profitL, true)} = <b class="nw">you get {lek(m.costL + m.profitL)}</b></span>
      {/if}
      {#if s.readOnly}<span class="pill accent" title="{s.heldBy || 'A teammate'} sold it for you: their sale, shown read-only">sold by {s.heldBy || 'a teammate'}</span>{/if}
      {#if pt && s.forTag}<span class="pill for-other" title="{pt.total - pt.ownUnits} of {pt.total} tickets are someone else's: their money is theirs, left out of your totals">{s.forTag}{pt.own > 0 ? ` · ${pt.total - pt.ownUnits} of ${pt.total}` : ''}</span>{/if}
      {#if s.stage}<span class="pill {ST.tone(s.stage)}">{s.stageLabel || ST.label(s.stage)}</span>
      {:else if !paid}<span class="pill low">not paid yet</span>{:else if m.deposited}<span class="pill ok">in bank</span>{/if}
      {#if toPick.has(s.id)}<span class="pill low">which tickets? pick them</span>{/if}
      {#if !selecting && openSale === s.id}
        <span class="more">
          <span>Sold {s.soldAt ? fmtDate(s.soldAt, true) : s.soldOn ? `${fmtDate(s.soldOn)}${s.market === 'stubhub' ? '' : ' (no time yet: Rescan all on a PC\'s My Sales)'}` : '—'}</span>
          {#if s.readOnly}<span>{s.heldBy || 'A teammate'} sold {s.tickets} of {s.wholeTickets ?? s.tickets} ticket{(s.wholeTickets ?? s.tickets) === 1 ? '' : 's'} of yours: what is shown is your share{s.stage === 'to_pass_on' ? `, with ${s.heldBy || 'them'} until handed over (Money → Others selling for you)` : ''}</span>{/if}
          {#if pt}<span>{pt.parts.map(x => `${x.units} ticket${x.units === 1 ? '' : 's'} ${SK.whose.labelOf(x.who, names)}'s`).join(' · ')}: sold for them. {pt.own > 0 ? `Your share (${pt.ownUnits} of ${pt.total}) is in your totals` : 'None of it is in your totals'}.</span>{/if}
          {#if s.market === 'stubhub'}<span>StubHub order {String(s.id).slice(3)}, {s.seenBy && s.seenBy !== 'app' ? `read on StubHub ${ago(s.seenAt)}` : 'typed in the app'} (Paid on its listing)</span>{/if}
          <span>{s.status || 'status unknown'}{s.when ? ` · event ${fmtDate(s.when, true)}` : ''}</span>
          <span>{s.buy ? `Bought at ${money(s.buy.amount, s.buy.currency)} a ticket (${s.buy.source || 'buy price'})` : 'No buy price known: type one on the extension\'s sales drawer'}</span>
          {#if m.missing === null}<span>Sold {lek(m.payoutL)} − spent {lek(m.costL)} = {lek(m.profitL, true)} · {win(m.winRate)}</span>
          {:else if Number.isFinite(m.payoutL)}<span>Sold {lek(m.payoutL)} in lek</span>{/if}
          {#if m.deposited}<span>In the bank {m.rateDay}: {P.rateText(s.amount, m.payoutL, s.currency) || 'its deposit\'s lek'}, fees included</span>
          {:else if m.rateDay}<span>At today's rate ({m.rateDay}): not in the bank yet</span>{/if}
          {#if s.buy && s.buy.fromLots && Number(s.buy.lek) > 0}<span>Cost: what {s.buy.fromLots === 1 ? 'its lot' : 'its lots'} cost in lek (Spent)</span>{/if}
        </span>
      {/if}
    </span>
  </button>
  {#if !selecting && toPick.has(s.id) && s.listingId}
    <button class="pickrow" onclick={() => pickTickets(s)}>Pick the tickets sale #{String(s.id).slice(-5)} took ›</button>
  {/if}
{/snippet}

{#if g.total.sales}
  {@const t = g.total}
  <div class="tiles">
    <div><b class="num {t.counted ? tone(t.profitL) : ''}">{t.counted ? lek(t.profitL, true) : '—'}</b><span>profit{t.counted ? ` · ${win(t.winRate).replace(/[()]/g, '')}` : ''}</span></div>
    <div class:warn={t.unpaid}><b class="num">{soldText(t.sold)}</b><span>sold · {t.tickets} tickets{t.unpaid ? ` · ${lek(t.unpaidL)} not paid` : ''}{t.banked ? ` · ${lek(t.bankedL)} in the bank` : ''}</span></div>
    <div><b class="num">{t.counted ? lek(t.costL) : '—'}</b><span>spent{t.noBuy ? ` · ${t.noBuy} no buy price` : ''}</span></div>
    <div><b class="num">{t.counted ? lek(t.costL + t.profitL) : '—'}</b><span>you get · spent + profit</span></div>
  </div>
  {#if t.noBuy}<p class="muted small note">{t.noBuy} sale{t.noBuy === 1 ? ' has' : 's have'} no buy price, so {t.noBuy === 1 ? 'it is' : 'they are'} left out of profit, spent and you get.</p>{/if}

  <div class="head">
    <h2 class="section-title">Events · {g.events.length}</h2>
    {#if selecting}
      <button class="btn small" onclick={stopSelect}>Done</button>
    {:else}
      <button class="btn small" onclick={startSelect} title="Tick sales to add them up">Select</button>
    {/if}
  </div>
  {#if selecting}<p class="muted small note">Tap sales to add them up. Numbers go 1, 2, 3… from each event's oldest sale.</p>{/if}
{/if}

<!-- one group per event; on a wide page they sit side by side -->
<div class="evs">
{#each g.events as e (e.key)}
  {@const open = openEv.has(e.key) || selecting}
  <div class="ev group" class:open>
    <div class="evhead">
      {#if selecting}
        <button class="tickbtn" onclick={() => pickAll(e.all)} aria-label="Select every sale of {e.title}">{@render check(allPicked(e.all), somePicked(e.all))}</button>
      {/if}
      <button class="evtop" onclick={() => (openEv = flip(openEv, e.key))} aria-expanded={open}>
        <span class="caret" aria-hidden="true">▸</span>
        <span class="grow">
          <span class="title"><EventName name={titleOf(e)} date={e.date} title={/^\d{4}-\d{2}-\d{2}/.test(String(e.when || '')) ? `When the event takes place: ${fmtDate(e.when, true)}` : 'When the event takes place'} /></span>
          <span class="sub">{e.time !== null ? `${fromToday(e.time)} · ` : ''}last sale {shortDate(e.lastSold)}</span>
        </span>
        {#if e.total.unpaid}<span class="pill low">{e.total.unpaid} unpaid</span>{/if}
      </button>
    </div>
    <div class="evsum">{@render sumLine(e.total)}</div>

    {#if open}
      <div class="tabs" role="tablist">
        {#each [['sections', 'By section'], ['all', 'All sales']] as [k, label] (k)}
          <button role="tab" aria-selected={viewOf(e) === k} class:on={viewOf(e) === k} onclick={() => (views = { ...views, [e.key]: k })}>{label}</button>
        {/each}
      </div>
      {#if viewOf(e) === 'all'}
        <div class="list">{#each e.all as s (s.id)}{@render saleRow(s, true)}{/each}</div>
      {:else}
        <!-- each section by its short name; two that read the same say which (the extension's sector-short-names.md) -->
        {@const nm = namesShown(e.sections.map(x => x.section))}
        {#each e.sections as sec (sec.section)}
          {@const k = e.key + '|' + sec.section}
          {@const so = openSec.has(k) || selecting}
          <div class="sec" class:open={so}>
            <div class="sechead">
              {#if selecting}
                <button class="tickbtn" onclick={() => pickAll(sec.sales)} aria-label="Select every sale in {nm(sec.section).text}">{@render check(allPicked(sec.sales), somePicked(sec.sales))}</button>
              {/if}
              <button class="sectop" onclick={() => (openSec = flip(openSec, k))} aria-expanded={so}>
                <span class="caret" aria-hidden="true">▸</span><b title={nm(sec.section).title}>{nm(sec.section).text}</b>
                {@render sumLine(sec.total)}
              </button>
            </div>
            {#if so}<div class="list">{#each sec.sales as s (s.id)}{@render saleRow(s, false)}{/each}</div>{/if}
          </div>
        {/each}
      {/if}
    {/if}
  </div>
{:else}
  {@render empty?.()}
{/each}
</div>

{#if selecting}
  <div class="spacer" aria-hidden="true"></div>
  <div class="selbar" role="status" aria-live="polite">
    {#if chosenTotal}
      {@const t = chosenTotal}
      <div class="s1">
        <b>{t.sales} selected · {t.tickets} ticket{t.tickets === 1 ? '' : 's'}</b>
        <button class="btn small" onclick={() => (picked = new Set())}>Clear</button>
      </div>
      <p class="which">{chosenNames}</p>
      <div class="grid num">
        <span><small>sold</small>{soldText(t.sold)}</span>
        <span><small>spent</small>{t.counted ? lek(t.costL) : '—'}</span>
        <span class={t.counted ? tone(t.profitL) : ''}><small>profit {t.counted ? win(t.winRate) : ''}</small>{t.counted ? lek(t.profitL, true) : '—'}</span>
        <span class="get"><small>you get</small>{t.counted ? lek(t.costL + t.profitL) : '—'}</span>
      </div>
      {#if t.noBuy || t.unpaid}
        <p class="which">{t.noBuy ? `${t.noBuy} without a buy price left out of spent and profit` : ''}{t.noBuy && t.unpaid ? ' · ' : ''}{t.unpaid ? `${t.unpaid} not paid yet (${lek(t.unpaidL)})` : ''}</p>
      {/if}
    {:else}
      <div class="s1"><b>Tap sales to add them up</b><button class="btn small" onclick={stopSelect}>Done</button></div>
    {/if}
  </div>
{/if}

<style>
  /* the totals: one strip, its cells split by lines */
  .tiles { display: grid; grid-template-columns: 1fr 1fr; margin-top: 14px; background: var(--panel); border: 1px solid var(--line); border-radius: var(--r-card); overflow: hidden; }
  .tiles div { padding: 12px; display: grid; gap: 2px; align-content: start; min-width: 0; box-shadow: -1px 0 0 var(--line), 0 -1px 0 var(--line); }
  .tiles div.warn { box-shadow: -1px 0 0 var(--line), 0 -1px 0 var(--line), inset 0 3px 0 var(--s-low); }
  @container page (min-width: 700px) { .tiles { grid-template-columns: repeat(4, minmax(0, 1fr)); } .tiles div { padding: 12px 16px; } }
  .evs { display: grid; gap: 10px; align-items: start; }
  @container page (min-width: 1100px) { .evs { grid-template-columns: repeat(auto-fill, minmax(440px, 1fr)); } }
  .tiles b { font-size: 18px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tiles span { font-size: 12px; color: var(--muted); }
  .ok { color: var(--ok); } .bad { color: var(--bad); }
  .note { margin: 8px 4px 0; }
  .head { display: flex; align-items: flex-end; justify-content: space-between; gap: 8px; }
  .head .btn { margin-bottom: 6px; }

  .ev { margin: 0; }
  .evhead, .sechead { display: flex; align-items: stretch; }
  .evtop, .sectop { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; border: 0; background: none; text-align: left; cursor: pointer; color: inherit; font: inherit; }
  .evtop { padding: 12px 14px 4px; }
  .evtop .grow { flex: 1; min-width: 0; display: grid; }
  /* the name and its date (ui/EventName.svelte): the name is cut first */
  .evtop .title { min-width: 0; font-weight: 650; overflow: hidden; }
  .evtop .sub { font-size: 12.5px; color: var(--muted); }
  .caret { flex: none; width: 14px; color: var(--muted); transition: transform .2s; display: inline-block; font-size: 15px; line-height: 1; text-align: center; }
  .open > .evhead .caret, .sec.open .caret { transform: rotate(90deg); }
  .evsum { padding: 0 14px 12px 36px; }

  .sum { display: grid; gap: 1px; min-width: 0; flex: 1; }
  .sr1 { display: flex; justify-content: space-between; gap: 8px; font-size: 13px; }
  .sr1 small { font-weight: 500; opacity: .8; }
  .sr2 { font-size: 12.5px; color: var(--muted); }
  .sr2 b { color: var(--ink); font-weight: 650; }
  .nw { white-space: nowrap; }

  .tabs { display: grid; grid-template-columns: 1fr 1fr; margin: 0 14px 8px; padding: 3px; border-radius: 10px; background: var(--softer); }
  .tabs button { min-height: 30px; border: 0; border-radius: 8px; background: none; font-weight: 600; font-size: 13px; color: var(--muted); cursor: pointer; }
  .tabs button.on { background: var(--panel); color: var(--ink); box-shadow: inset 0 0 0 1px var(--line); }

  .sec { border-top: 1px solid var(--line); }
  .sectop { padding: 10px 14px; align-items: flex-start; }
  .sectop > b { min-width: 52px; }
  .list { border-top: 1px solid var(--line); background: var(--soft); }

  .sale { display: flex; gap: 10px; width: 100%; padding: 10px 14px; border: 0; background: none; text-align: left; cursor: pointer; color: inherit; font: inherit; align-items: flex-start; }
  .sale + .sale { border-top: 1px solid var(--line); }
  .sale:active { background: var(--softer); }
  .sale.sel { background: var(--accent-soft); }
  .sale.unpaid { box-shadow: inset 3px 0 0 var(--s-low); }
  /* all someone else's: its money is not yours */
  .sale.others .sp, .sale.others .sg, .sale.others .l2 b { opacity: .5; }
  .pickrow { display: block; width: 100%; padding: 0 14px 10px 46px; border: 0; background: none; font: inherit; font-size: 13.5px; font-weight: 650; color: var(--accent); text-align: left; cursor: pointer; }
  .no { flex: none; min-width: 24px; height: 24px; padding: 0 6px; border-radius: 99px; background: var(--softer); display: grid; place-items: center; font-size: 12px; font-weight: 700; color: var(--muted); }
  .sel .no { background: var(--accent); color: var(--accent-ink); }
  .body { flex: 1; min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 2px; justify-items: start; }
  .l1, .l2 { display: flex; gap: 8px; width: 100%; align-items: baseline; }
  .sd { font-weight: 650; flex: none; }
  /* section, tickets, row and seats: a long one wraps rather than hiding the seats */
  .sq { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .sp { font-weight: 650; flex: none; }
  /* sale, listing and request numbers: wrapped, never cut */
  .sn { flex: 1; min-width: 0; font-size: 12.5px; color: var(--muted); overflow-wrap: anywhere; }
  .l2 b { flex: none; font-size: 14px; }
  .l2 b small { font-weight: 500; font-size: 12.5px; opacity: .8; }
  .sb { font-size: 12.5px; color: var(--muted); }
  .sg { font-size: 12.5px; color: var(--muted); }
  .sg b { color: var(--ink); font-weight: 650; }
  /* a sale's details: an indented block under it, marked by a line (not a box) */
  .more { display: grid; gap: 2px; margin-top: 4px; padding: 2px 0 2px 10px; border-left: 2px solid var(--line); font-size: 12.5px; color: var(--muted); width: 100%; box-sizing: border-box; }

  .tickbtn { flex: none; border: 0; background: none; padding: 0 0 0 14px; cursor: pointer; display: grid; place-items: center; }
  .tick { flex: none; width: 22px; height: 22px; border-radius: 7px; border: 2px solid var(--line); display: grid; place-items: center; font-size: 13px; font-weight: 800; color: var(--accent-ink); background: var(--panel); margin-top: 1px; box-sizing: border-box; }
  .tick.on { background: var(--accent); border-color: var(--accent); }
  .tick.some { border-color: var(--accent); color: var(--accent); }

  .spacer { height: 150px; }
  .selbar {
    position: fixed; z-index: 6; left: calc(10px + var(--safe-l)); right: calc(10px + var(--safe-r));
    bottom: calc(var(--tabbar-h) + var(--safe-b) + 8px); max-width: 660px; margin: 0 auto;
    padding: 10px 14px; border-radius: 16px; display: grid; gap: 4px;
    background: color-mix(in srgb, var(--panel) 92%, transparent); -webkit-backdrop-filter: blur(16px); backdrop-filter: blur(16px);
    box-shadow: 0 6px 24px var(--shadow), 0 0 0 1px var(--line);
  }
  .s1 { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .which { margin: 0; font-size: 12.5px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
  .grid span { display: grid; font-weight: 700; font-size: 14px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .grid small { font-weight: 500; font-size: 11.5px; color: var(--muted); }
  .grid .get { color: var(--accent); }
</style>
