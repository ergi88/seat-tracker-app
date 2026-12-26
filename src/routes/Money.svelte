<script>
  /* Your viagogo listings and sales, as the PCs last read them, with the
   * profit in lek worked out exactly as the extension does; and the Bank:
   * the payouts that reached your bank, at the bank's own rate. Sales open
   * on where their money stands: sold -> awaiting payout -> paid out -> done
   * (core/stages.js), in lek.
   * Selling for someone else (SK.whose): the totals count your share only;
   * what teammates sell for you (v.held, read-only) counts as yours, shown
   * with who sells it; Money → Bank has what you owe and are owed. */
  import ForOthersCard from '../ui/ForOthersCard.svelte';
  import Page from '../ui/Page.svelte';
  import Icon from '../ui/Icon.svelte';
  import Calculator from './Calculator.svelte';
  import SalesBook from '../ui/SalesBook.svelte';
  import BankBook from '../ui/BankBook.svelte';
  import ReturnBook from '../ui/ReturnBook.svelte';
  import ReviewBook from '../ui/ReviewBook.svelte';
  import ShareCard from '../ui/ShareCard.svelte';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { lek, money, win, ago, fromToday, plural, codeText } from '../lib/fmt.js';
  import { byNearest, tone, pipelineOf, spentBySeller } from '../lib/model.js';
  import { PLATS } from '../lib/vgview.js';
  import MarketChip from '../ui/MarketChip.svelte';

  let tab = $state(store.deviceSettings.moneyTab || 'listings');
  let all = $state(false);
  let q = $state('');
  const v = $derived(store.view);

  function setTab(t) { tab = t; store.saveDeviceSettings({ moneyTab: t }); }

  /* the platform filter (the extension's docs/plans/stubhub.md phase 3): only
   * once a StubHub listing or sale exists; "All" otherwise */
  let platPick = $state(store.deviceSettings.moneyPlat || 'all');
  function setPlat(p) { platPick = p; store.saveDeviceSettings({ moneyPlat: p }); }
  const mk = x => x.market || 'viagogo';
  const hasSh = $derived(!!v && v.listings.concat(v.sales, (v.held && v.held.listings) || [], (v.held && v.held.sales) || []).some(x => mk(x) === 'stubhub'));
  const plat = $derived(hasSh ? platPick : 'all');
  const onPlat = x => plat === 'all' || mk(x) === plat;

  /* The listings page's own search (content/sites/viagogo.js panelMatches):
   * a section ("e10" finds E105 and E106), else a listing or sale number
   * (4+ digits), else a word of the event (3+ letters). */
  function matches(code, section, ids, title, text) {
    const k = SK.util.normKey(text);
    if (!k) return true;
    if (SK.util.normKey(code || section).includes(k) || SK.util.normKey(section).includes(k)) return true;
    const digits = text.replace(/\D/g, '');
    if (digits.length >= 4 && ids.some(id => String(id || '').includes(digits))) return true;
    return k.length >= 3 && SK.util.normKey(title).includes(k);
  }
  const listingHit = l => onPlat(l) && matches(l.code, l.section, [l.id], `${l.title} ${l.eventTitle || ''}`, q);
  const saleHit = s => onPlat(s) && matches(s.section, s.section, [s.id, s.listingId], `${s.title} ${s.eventTitle || ''}`, q);
  /* Return (lib/returns.js): a sale as on Sales; a lot's row (sold outside
   * viagogo, not sold) by its section or event, and only under "All" */
  const returnHit = x => (x.sale ? saleHit(x.sale) : plat === 'all' && matches(x.lot && x.lot.code, x.section, [], x.label || '', q));
  /* Review (lot review): a lot by its section, event or venue */
  const reviewHit = r => matches(r.code, r.section, [r.id], `${r.eventName || ''} ${r.venue || ''}`, q);

  /* yours, then the listings teammates hold your tickets on (read-only) */
  const listingsAll = $derived(v ? v.listings.concat((v.held && v.held.listings) || []) : []);
  const listings = $derived(v ? listingsAll.filter(l => (all || l.statusKind === 'active' || l.statusKind === 'pending') && listingHit(l)) : []);
  /* what the search hides only because of the status switch, so it can say so */
  const hiddenByStatus = $derived(v && q.trim() && !all ? listingsAll.filter(l => !(l.statusKind === 'active' || l.statusKind === 'pending') && listingHit(l)).length : 0);
  const listingTotals = $derived.by(() => {
    /* your share: a listing holding someone else's tickets counts yours only
     * (l.ownMoney, SK.whose.listingShare); others = their tickets on yours */
    let profit = 0, counted = 0, losing = 0, tickets = 0, others = 0;
    for (const l of listings) {
      const p = l.ownMoney || l.money;
      const pt = partOf(l);
      tickets += pt ? pt.ownUnits : Number(l.tickets) || 0;
      if (pt) others += pt.total - pt.ownUnits;
      if (pt && !(pt.own > 0)) continue;
      if (p && !p.missing) { profit += p.total; counted++; if (p.perTicket < 0) losing++; }
    }
    return { profit, counted, losing, tickets, others };
  });
  const partOf = l => (l.part && l.part.parts && l.part.parts.length ? l.part : null);
  const listingGroups = $derived.by(() => {
    const map = new Map();
    for (const l of listings) {
      const k = l.eventKey || l.title || '?';
      if (!map.has(k)) map.set(k, { key: k, title: l.eventTitle ? `[${l.eventNum}] ${l.eventTitle}` : l.title, when: l.when, time: l.time, items: [] });
      map.get(k).items.push(l);
    }
    for (const g of map.values()) g.items.sort((a, b) => String(a.code).localeCompare(String(b.code), 'en', { numeric: true }));
    return [...map.values()].sort((a, b) => byNearest()(a, b) || String(a.title).localeCompare(String(b.title)));
  });
  /* sales: grouped, totalled and numbered in SalesBook, as the extension's drawer does */
  /* yours, then teammates' sales of your tickets (read-only, your share) */
  const salesAll = $derived(v ? v.sales.concat((v.held && v.held.sales) || []) : []);
  const sales = $derived(v ? salesAll.filter(saleHit) : []);
  /* the money pipeline of the sales shown (core/stages.js MONEY) */
  const pipe = $derived(pipelineOf(sales));
  /* Spent by seller (Bought on): your lots of the period, in lek */
  let spentPeriod = $state('month');                 // month | year | all
  const spentFrom = $derived.by(() => {
    const d = new Date();
    const ymd = (y, m) => `${y}-${String(m).padStart(2, '0')}-01`;
    return spentPeriod === 'month' ? ymd(d.getFullYear(), d.getMonth() + 1) : spentPeriod === 'year' ? ymd(d.getFullYear(), 1) : '';
  });
  /* your share of your lots and of the lots teammates hold for you */
  const sellers = $derived(v && store.mirror ? spentBySeller(store.mirror, v.purchases.concat((v.held && v.held.purchases) || []), spentFrom, v.me) : []);
  /* the steps that have something: To pass on only when someone's money waits */
  const steps = $derived(SK.stages.MONEY.filter(k => k !== 'to_pass_on' || (pipe[k] && (pipe[k].sales || (pipe[k].others && pipe[k].others.sales)))));
  const lastRead = $derived(v && v.listings.length ? Math.max(...v.listings.map(l => l.seenAt || 0)) : 0);
</script>

<Page title="Money" subtitle={lastRead ? `Listings read on viagogo ${ago(lastRead)}` : ''} wide>
  <!-- the tabs, the search and the platform: one bar on a wide page -->
  <div class="mbar">
  <div class="seg" role="tablist">
    <button role="tab" class:on={tab === 'listings'} aria-selected={tab === 'listings'} onclick={() => setTab('listings')}>Listings</button>
    <button role="tab" class:on={tab === 'sales'} aria-selected={tab === 'sales'} onclick={() => setTab('sales')}>Sales</button>
    <button role="tab" class:on={tab === 'return'} aria-selected={tab === 'return'} onclick={() => setTab('return')}>Return</button>
    <button role="tab" class:on={tab === 'review'} aria-selected={tab === 'review'} onclick={() => setTab('review')}>Review</button>
    <button role="tab" class:on={tab === 'bank'} aria-selected={tab === 'bank'} onclick={() => setTab('bank')}>Bank</button>
    <button role="tab" class:on={tab === 'calc'} aria-selected={tab === 'calc'} onclick={() => setTab('calc')}>Calculator</button>
  </div>

  {#if tab === 'listings' || tab === 'sales' || tab === 'return' || tab === 'review'}
  <label class="search">
    <Icon name="search" size={18} />
    <input class="input" type="search" bind:value={q} enterkeyhint="search" autocapitalize="characters" autocomplete="off"
      placeholder={tab === 'listings' ? 'Section, listing number or event' : tab === 'review' ? 'Section, event or venue' : 'Section, sale number or event'} />
  </label>
  {#if hasSh}
  <div class="seg periods plat" role="radiogroup" aria-label="Platform">
    {#each PLATS as [k, label] (k)}
      <button role="radio" aria-checked={plat === k} class:on={plat === k} onclick={() => setPlat(k)}>{label}</button>
    {/each}
  </div>
  {/if}
  {/if}
  </div>
  {#if tab === 'listings' || tab === 'sales' || tab === 'return' || tab === 'review'}
  {#if q.trim()}<p class="filtered muted small">Totals below count only what matches “{q.trim()}”.</p>
  {:else if plat !== 'all'}<p class="filtered muted small">Totals below count only {plat === 'stubhub' ? 'StubHub' : 'viagogo'}.</p>{/if}
  {/if}

  {#if !v}
    <div class="skeleton"></div>
  {:else if tab === 'calc'}
    <div class="measure calcbox"><Calculator /></div>
  {:else if tab === 'return'}
    <ReturnBook filter={returnHit} />
  {:else if tab === 'review'}
    <ReviewBook filter={reviewHit} />
  {:else if tab === 'bank'}
    <!-- the bank's book; beside it, who sells for whom and where lots were bought -->
    <div class="cols main-side">
    <div class="stack0"><BankBook /></div>
    <div class="stack0">
    {#if (v.forOthers && v.forOthers.length) || (v.held && v.held.forMe.length)}
      <ForOthersCard />
    {/if}
    <!-- where your lots were bought (Bought on), and what they cost in lek -->
    <h2 class="section-title">Spent by seller</h2>
    <div class="seg periods" role="group" aria-label="Which lots">
      {#each [['month', 'This month'], ['year', 'This year'], ['all', 'All time']] as [k, label] (k)}
        <button class:on={spentPeriod === k} aria-pressed={spentPeriod === k} onclick={() => (spentPeriod = k)}>{label}</button>
      {/each}
    </div>
    <div class="group">
      {#each sellers as s (s.seller)}
        <div class="row static">
          <span class="grow"><span class="title">{s.label}</span>
            <span class="sub">{plural(s.lots, 'lot')} · {plural(s.tickets, 'ticket')}{s.noLek ? ` · ${s.noLek} with no price` : ''}</span></span>
          <span class="right num">{lek(s.lek)}</span>
        </div>
      {:else}
        <div class="row static muted small">No lots bought in this period.</div>
      {/each}
    </div>
    </div>
    </div>
  {:else if tab === 'listings'}
    <div class="box kpis hero" role="group" aria-label="Your listings">
      <div class="kpi"><span class="k">Profit if all sell</span><b class="v num {listingTotals.profit >= 0 ? 'ok' : 'bad'}">{lek(listingTotals.profit, true)}</b></div>
      <div class="kpi"><span class="k">Tickets listed</span><b class="v num">{listingTotals.tickets}</b>{#if listingTotals.others}<small class="s" title="Someone else's tickets on your listings: their money is theirs, left out of these totals">+ {listingTotals.others} for others</small>{/if}</div>
      <div class="kpi" class:warn={listingTotals.losing}><span class="k">Below break-even</span><b class="v num {listingTotals.losing ? 'bad' : ''}">{listingTotals.losing}</b></div>
    </div>
    <label class="toggle small muted"><input type="checkbox" bind:checked={all} /> Show deactivated and sold</label>

    <div class="flow">
    {#each listingGroups as g (g.key)}
      <section>
      <h2 class="section-title">{g.title}{#if g.time !== null}<span class="days">{' · ' + fromToday(g.time)}</span>{/if}</h2>
      <div class="group">
        {#each g.items as l (l.id)}
          {@const pt = partOf(l)}
          {#if l.readOnly}
          <!-- a teammate's listing holding your tickets: read-only, your share -->
          <div class="row static held">
            <span class="dot"></span>
            <span class="grow">
              <span class="title">{codeText(l.code, l.section)} <span class="muted num">× {l.tickets}{l.wholeTickets > l.tickets ? ` of ${l.wholeTickets}` : ''}</span>{#if mk(l) === 'stubhub'} <MarketChip market="stubhub" />{/if} <span class="pill accent">listed by {l.heldBy || 'a teammate'}</span></span>
              <span class="sub num">{money(l.price, l.currency)} · {l.status || '—'} · your tickets on {l.heldBy ? `${l.heldBy}'s` : 'their'} listing</span>
            </span>
            {#if l.ownMoney && !l.ownMoney.missing}
              <span class="right num {l.ownMoney.total >= 0 ? 'ok' : 'bad'}">{lek(l.ownMoney.total, true)}<small>{win(l.ownMoney.winRate)}</small></span>
            {:else}<span class="right muted small">—</span>{/if}
          </div>
          {:else}
          <!-- no buy price yet: straight to where it is typed -->
          <button class="row" class:others={pt && !(pt.own > 0)} onclick={() => router.openSheet({ kind: 'listing', id: l.id, tab: l.money && l.money.missing === 'buy' ? 'money' : null })}>
            <span class="dot {l.reqStatus ? tone(l.reqStatus) : ''}"></span>
            <span class="grow">
              <span class="title">{codeText(l.code, l.section)} <span class="muted num">× {l.tickets ?? '?'}</span>{#if mk(l) === 'stubhub'} <MarketChip market="stubhub" />{/if}{#if l.forTag}{' '}<span class="pill for-other" title={pt ? `${pt.total - pt.ownUnits} of ${pt.total} tickets are someone else's: their money is theirs, left out of your totals` : 'Sold for someone else: its money is theirs'}>{l.forTag}{pt && pt.own > 0 ? ` · ${pt.total - pt.ownUnits} of ${pt.total}` : ''}</span>{/if}{#if l.minProfit && l.minProfit.below}{' '}<span class="pill bad" title="Its price is under the lowest that keeps your minimum profit">Below minimum −{SK.profit.pctText(l.minProfit.pct)}</span>{/if}</span>
              <span class="sub num">{money(l.price, l.currency)} · {l.status || '—'}{l.num ? ` · #${l.num}` : ''}</span>
            </span>
            {#if l.money && !l.money.missing}
              {@const lm = l.ownMoney && pt && pt.own > 0 ? l.ownMoney : l.money}
              <span class="right num {lm.total >= 0 ? 'ok' : 'bad'}" title={pt ? (pt.own > 0 ? 'Your share' : 'All someone else\'s: not in your totals') : undefined}>{lek(lm.total, true)}<small>{win(lm.winRate)}</small></span>
            {:else}
              {#if l.money && l.money.missing === 'buy'}<span class="right add small">+ buy price</span>
              {:else}<span class="right muted small">—</span>{/if}
            {/if}
          </button>
          {/if}
        {/each}
      </div>
      </section>
    {:else}
      {#if q.trim()}
        <div class="empty"><p>No listing matches “{q.trim()}”.</p>
          {#if hiddenByStatus}<button class="btn small" onclick={() => (all = true)}>{hiddenByStatus} more among deactivated and sold</button>{/if}
        </div>
      {:else}
        <div class="empty"><div class="big">💸</div><p>No listings saved yet. Open your viagogo listings page on a PC with the extension.</p></div>
      {/if}
    {/each}
    </div>
  {:else}
    {#if sales.length}
      <!-- where the money stands: sold -> awaiting payout -> paid out -> done -->
      <div class="pipe" role="list" aria-label="Where your sales' money stands">
        {#each steps as k (k)}
          {@const p = pipe[k]}
          <div class="step {SK.stages.tone(k)}" class:empty={!p.sales} role="listitem">
            <span class="l">{SK.stages.label(k)}</span>
            <b class="num">{p.sales ? lek(p.lek) : '—'}</b>
            <span class="n">{plural(p.sales, 'sale')} · {p.tickets} tkt{p.noLek ? ` · ${p.noLek} no rate` : ''}</span>
            {#if p.others && p.others.sales}<span class="n" title="Sold for someone else: their money, not counted above">+ {lek(p.others.lek)} theirs</span>{/if}
          </div>
        {/each}
      </div>
      <p class="pipenote muted small">Done is in the bank at its deposit's rate; the rest at today's rate. Paid out = viagogo says Complete; awaiting payout = the event is over.</p>
    {/if}
    {@const withShares = !!(v.shares && v.shares.length && !q.trim())}
    <!-- the sales; beside them on a wide page, what is shared with teammates -->
    <div class="cols" class:main-side={withShares}>
    <div class="stack0">
    <SalesBook {sales} every={salesAll}>
      {#snippet empty()}
        <div class="empty">
          {#if q.trim()}<p>No sale matches “{q.trim()}”.</p>
          {:else}<div class="big">🧾</div><p>No sales saved yet. Open My Sales on viagogo on a PC with the extension.</p>{/if}
        </div>
      {/snippet}
    </SalesBook>
    </div>
    {#if withShares}
    <div class="stack0 side-first">
      <!-- tickets bought with teammates: your share's result, and who owes whom
           (the totals above stay what passed through your own accounts) -->
      <h2 class="section-title">Shared · who owes whom</h2>
      <div class="group shares">
        {#each v.shares as s (s.id)}
          <ShareCard split={s} me={v.me} compact onopen={x => router.openSheet({ kind: 'purchase', id: x.lot.id })} />
        {/each}
      </div>
      <p class="pipenote muted small">An estimate at today's rate until each sale's payout reaches its seller's bank; final then, at what the bank credited.</p>
    </div>
    {/if}
    </div>
  {/if}
</Page>

<style>
  .seg { display: grid; grid-template-columns: repeat(4, 1fr); padding: 3px; margin-top: 14px; border-radius: 11px; background: var(--softer); }
  .seg button { min-height: 34px; border: 0; border-radius: 9px; background: none; font-weight: 600; font-size: 14px; color: var(--muted); cursor: pointer; transition: background .2s, color .2s; }
  .seg button.on { background: var(--panel); color: var(--ink); box-shadow: inset 0 0 0 1px var(--line); }
  .hero { grid-template-columns: repeat(3, minmax(0, 1fr)); margin-top: 14px; }
  .hero .kpi { padding: 10px 12px; }
  .hero .v { font-size: 18px; }
  @container page (min-width: 760px) {
    .hero .kpi { padding: 12px 16px; }
    .hero .v { font-size: var(--fs-xl); }
  }
  .ok { color: var(--ok); } .bad { color: var(--bad); }
  .stack0 { min-width: 0; }
  /* one column (a phone): what is shared with teammates comes before the sales, as it always did */
  @container page (max-width: 879.98px) { .side-first { order: -1; } }
  .cols { margin-top: 0; }
  .mbar { display: flex; flex-wrap: wrap; align-items: center; gap: 0 10px; }
  .mbar > * { flex: 1 1 100%; min-width: 0; }
  @container page (min-width: 900px) {
    .mbar { gap: 10px; margin-top: 0; }
    .mbar > * { margin-top: 0 !important; }
    .mbar > .seg[role='tablist'] { flex: 0 1 600px; }
    .mbar > .search { flex: 1 1 220px; }
    .mbar > .plat { flex: 0 0 280px; }
    .seg[role='tablist'] button { font-size: 13.5px !important; }
  }
  .search { position: relative; display: block; margin-top: 12px; color: var(--muted); }
  .search :global(svg) { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); }
  .search .input { padding-left: 38px; background: var(--softer); border-color: transparent; }
  .filtered { margin: 6px 4px 0; }
  .days { text-transform: none; font-weight: 500; letter-spacing: 0; }
  .toggle { display: flex; align-items: center; gap: 8px; margin: 12px 4px 0; }
  .toggle input { width: 18px; height: 18px; accent-color: var(--accent); }
  .row .title, .row .sub { display: block; }
  .right { display: grid; justify-items: end; font-weight: 700; font-size: 15px; }
  .right small { font-weight: 500; font-size: 12px; }
  .static { cursor: default; }
  .static:active { background: none; }
  .right.add { color: var(--accent); font-weight: 650; }
  /* the money's steps: one strip, cells split by lines (no boxes) */
  .pipe { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); margin-top: 14px; background: var(--panel); border: 1px solid var(--line); border-radius: var(--r-card); overflow: hidden; }
  @container page (min-width: 700px) { .pipe { grid-template-columns: none; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); } }
  .row.others .right { opacity: .5; }
  .row.held .title .pill { margin-left: 4px; vertical-align: 1px; }
  .hero small { font-size: 11px; }
  .step { --edge: -1px 0 0 var(--line), 0 -1px 0 var(--line); position: relative; padding: 10px 10px 9px; display: grid; gap: 2px; min-width: 0; align-content: start; box-shadow: var(--edge), inset 0 3px 0 var(--s-none); }
  @container page (min-width: 760px) { .step { padding: 12px 14px; } .step b { font-size: 17px !important; } }
  .step.ok { box-shadow: var(--edge), inset 0 3px 0 var(--s-ok); }
  .step.low { box-shadow: var(--edge), inset 0 3px 0 var(--s-low); }
  .step.accent { box-shadow: var(--edge), inset 0 3px 0 var(--accent); }
  .step.empty { opacity: .55; }
  .step .l { font-size: 11.5px; font-weight: 650; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .step b { font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .step .n { font-size: 11px; color: var(--muted); }
  .pipenote { margin: 6px 4px 0; font-size: 12px; }
  .group.shares { padding: 0 14px; }
  .seg.periods { grid-template-columns: repeat(3, 1fr); margin: 0 0 10px; }
  .seg.plat { margin: 10px 0 0; }
  /* six tabs: Listings, Sales, Return, Review, Bank, Calculator */
  .seg[role='tablist'] { grid-template-columns: repeat(6, minmax(0, 1fr)); }
  .seg[role='tablist'] button { font-size: 12px; padding: 0 1px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  /* the Calculator with its keypad beside it (desktops) */
  @media (min-width: 1024px) and (hover: hover) and (pointer: fine) { .calcbox { max-width: none; } }
</style>
