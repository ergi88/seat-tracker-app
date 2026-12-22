<script>
  /* Inventory: the tickets you bought, lot by lot. Nothing else counts:
   * no lots, 0 tickets and nothing to lose. A lot's tickets are put on
   * viagogo listings in the lot's sheet; a listing's sales come off them.
   *
   * Two short lists sit with it: listings whose tickets viagogo says are
   * uploaded but no lot covers (Add lot, after you confirm it), and, at the
   * bottom and folded, what you listed or sold with no lot: tickets still to
   * buy, until the event is over. The figures are lib/lots.js's.
   * Once an event is over, a lot's tickets not counted as sold are unsold
   * (lost); open the lot to say where they went.
   *
   * New Lot starts from the ticket PDF (one ticket a page). Above the lots:
   * the double-sale alarm (tickets sold, or maybe sold, still on another
   * active listing: take them off there; lib/model.js vitalOf, the very list
   * the PCs push every minute), and sales that did not say which tickets
   * they took (pick them).
   * Each lot shows how many of its tickets stand at each status
   * (core/stages.js); the summary's counts open the Tickets list. Lots still
   * counted (no PDF, from before tickets came that way) can make their
   * tickets in one go, on top.
   * Selling for someone else (SK.whose): a lot holding someone else's
   * tickets says so ("2 for Ana") and counts yours only; the lots teammates
   * hold for you are at the bottom, read-only (Held for you).
   * Sync listings (top right; the extension's core/listingsync.js): asks
   * your Listings sync PC to read all your viagogo listings now, so one
   * added or changed on the phone shows here without going to a PC. A line
   * under the title says how it goes; the PC pushes when it starts and ends. */
  import Page from '../ui/Page.svelte';
  import Icon from '../ui/Icon.svelte';
  import DateTile from '../ui/DateTile.svelte';
  import StatusCounts from '../ui/StatusCounts.svelte';
  import VitalList from '../ui/VitalList.svelte';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router, href } from '../lib/router.svelte.js';
  import { lek, money, plural, fromToday, win, eventDate, soldDate, saleEvent, saleRefs, startText, codeText } from '../lib/fmt.js';
  import { sumOf, stillCounted } from '../lib/lots.js';
  import { makeAllTickets, requestListingSync } from '../lib/actions.js';

  const KEY = 'st:inventory';
  const DISMISS = 'st:uploaded-ok';
  /* an event's own lots by their totals; a lot a teammate shares with you
   * (its money is not yours, so not in the totals) by its own tickets */
  const has = (g, k) => g.total[k] > 0 || g.lots.some(l => !l.mine && l[k] > 0);
  const FILTERS = [
    ['hand', 'In hand', g => has(g, 'inHand')],
    ['free', 'Not listed', g => has(g, 'free')],
    ['gone', 'Unsold', g => has(g, 'unsold')],
    ['all', 'All lots', () => true]
  ];
  const stored = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const keep = (k, x) => { try { localStorage.setItem(k, JSON.stringify(x)); } catch (e) { /* private mode */ } };
  let only = $state((() => { const x = stored(KEY, 'hand'); return FILTERS.some(f => f[0] === x) ? x : 'hand'; })());
  const pick = k => { only = k; keep(KEY, k); };
  let open = $state(new Set());
  const toggle = k => { const n = new Set(open); n.has(k) ? n.delete(k) : n.add(k); open = n; };
  let showToBuy = $state(false);
  let dismissed = $state(stored(DISMISS, {}));

  const v = $derived(store.view);
  const inv = $derived(v ? v.inventory : null);
  const counts = $derived(Object.fromEntries(FILTERS.map(([k, , t]) => [k, inv ? inv.groups.filter(t).length : 0])));
  const test = $derived((FILTERS.find(f => f[0] === only) || FILTERS[0])[2]);
  const shown = $derived(inv ? inv.groups.filter(test) : []);
  const t = $derived(inv ? (only === 'all' ? inv.total : sumOf(shown.map(g => g.total))) : null);
  /* the shown events' tickets, by status (core/stages.js) */
  const stShown = $derived({ counts: SK.stages.addCounts(shown.map(g => g.statuses)), badges: SK.stages.addCounts(shown.map(g => g.badges)) });
  const uploaded = $derived(inv ? inv.uploaded.filter(e => !dismissed[e.listing.id]) : []);
  /* "To buy", event by event */
  const toBuy = $derived.by(() => {
    if (!inv) return [];
    const by = new Map();
    for (const e of inv.toBuy) {
      if (!by.has(e.group.key)) by.set(e.group.key, { g: e.group, items: [], qty: 0 });
      const x = by.get(e.group.key);
      x.items.push(e);
      x.qty += e.qty;
    }
    return [...by.values()].sort((a, b) => (a.g.time ?? Infinity) - (b.g.time ?? Infinity));
  });
  const toBuyQty = $derived(toBuy.reduce((n, x) => n + x.qty, 0));

  const pct = (n, of) => (of ? (n / of) * 100 : 0);
  const accountOf = id => (v.accounts.find(a => a.id === id) || {}).email || 'account deleted';
  const shortDate = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? `${m[3]}.${m[2]}` : '—'; };
  const timeLine = g => (g.time !== null ? fromToday(g.time) : 'no date');

  /* New Lot: from the ticket PDF (or skip it, for a lot that counts its tickets) */
  const addLot = () => router.openSheet({ kind: 'newlot' });
  /* the double-sale alarm: one block per listing to fix */
  const vital = $derived(v && v.vital ? v.vital : { groups: [], tickets: 0 });
  /* lots still counted (no PDF, from before): their tickets in one go */
  const counted = $derived(inv ? stillCounted(inv) : []);
  let makeAs = $state('pdf');
  let making = $state(false);
  async function makeAll() {
    const n = counted.length;
    if (!confirm(`Make the tickets of ${plural(n, 'lot')}? Each then keeps its tickets one by one, waiting for ${makeAs === 'mobile' ? 'their transfer' : 'their PDF'}.`)) return;
    making = true;
    try { const k = await makeAllTickets({ delivery: makeAs }); store.toast(`${plural(k, 'lot')} now ${k === 1 ? 'has its' : 'have their'} tickets`); }
    catch (e) { store.toast(e.message, { tone: 'bad', ms: 6000 }); }
    finally { making = false; }
  }
  const toPick = $derived(inv ? inv.toPick : []);
  /* a confirmed reservation that more than one sale could be: which, you say on its listing */
  const toJoin = $derived(inv ? inv.toJoin || [] : []);
  const addFor = g => router.openSheet({ kind: 'purchase', eventKey: g.eventKey, vgEventId: g.eventKey ? null : g.vgEventId });
  /* Make this an event (phase 2, plan 2.7): a group no event has (a viagogo
   * event, or lots with only a typed title) becomes one, New event filled
   * from it; Save moves the group's things onto it, your own lots by id */
  function makeEvent(g) {
    const l = g.listings.find(x => x.venue || x.when) || {};
    router.openSheet({ kind: 'event', from: { name: g.name, start: startText(g.time), when: l.when || '', venue: l.venue || '', vgEventId: g.vgEventId || '' },
      purchases: g.lots.filter(x => x.mine).map(x => x.id) });
  }
  const lotFrom = e => router.openSheet(e.kind === 'listing' ? { kind: 'purchase', listingId: e.listing.id } : { kind: 'purchase', saleId: e.sale.id });
  function dismiss(e) {
    dismissed = Object.assign({}, dismissed, { [e.listing.id]: true });
    keep(DISMISS, dismissed);
  }
  /* the seats each sale (and each sale outside viagogo) took, as noted on the lot */
  const soldSeats = lot => [...lot.sales.map(x => x.note), ...lot.other.map(x => x.seats)].map(x => String(x || '').trim()).filter(Boolean).join(', ');
  /* a StubHub listing or sale says so, "SH" as the popup's pill (phase 3) */
  const where = x => (x.market === 'stubhub' ? 'SH ' : '') + [codeText(x.code, x.section) || '?', x.row ? `row ${x.row}` : ''].filter(Boolean).join(' · ');
  /* whose a lot's tickets are when not all yours: "for Ana", "2 for Ana" */
  const forText = lot => (lot.forOthers || []).map(o => `${o.qty >= lot.qty ? '' : o.qty + ' '}for ${SK.whose.labelOf(o.who, v.names)}`).join(' · ');
  /* the lots teammates hold for you (read-only, lib/model.js held) */
  const heldGroups = $derived(v && v.held ? v.held.inventory.groups.filter(g => g.lots.length) : []);
  const ownOf = lot => lot.own || lot;

  /* Sync listings: what the button says, and a line while it runs or just after */
  const ls = $derived(v ? v.listingSync : null);
  const LS = SK.listingSync;
  let pressing = $state(false);
  const syncLabel = $derived(!ls ? 'Sync listings' : ls.open ? (ls.open.status === 'running' ? 'Reading…' : 'Waiting…') : ls.why === 'cooldown' ? 'Just synced' : 'Sync listings');
  const syncTitle = $derived(!ls ? '' : ls.open || ls.why === 'cooldown' ? ls.button
    : ls.why ? `Can't sync now: ${LS.reasonText(ls.why)}` : `Ask ${ls.pc ? ls.pc.name : 'your PC'} to read all your viagogo listings now`);
  const syncLine = $derived(!ls ? '' : ls.open ? `${ls.button} You get a push when it ends.`
    : ls.last && Date.now() - (Date.parse(ls.last.finished_at || ls.last.created_at) || 0) < 30 * 60000 ? `Last sync: ${ls.lastLine}` : '');
  async function syncListings() {
    if (!ls || ls.open || ls.why === 'busy' || ls.why === 'cooldown') return;
    if (ls.why === 'no_pc' || ls.why === 'pc_gone') {
      store.toast(`Pick a Listings sync PC first (Settings → Sync listings): ${LS.reasonText(ls.why)}.`, { tone: 'bad', ms: 6000 });
      return;
    }
    pressing = true;
    try { await requestListingSync(); store.toast(`Asked ${ls.pc ? ls.pc.name : 'your PC'} to read your viagogo listings`); }
    catch (e) { store.toast(e.message, { tone: 'bad', ms: 6000 }); }
    finally { pressing = false; }
  }
</script>

<Page title="Inventory" subtitle={inv ? `${plural(inv.total.inHand, 'ticket')} in hand · ${plural(inv.total.lots, 'lot')}` : ''}>
  {#snippet actions()}
    {#if ls}
      <button class="btn small sync" class:busy={!!ls.open} onclick={syncListings} title={syncTitle} aria-label={syncTitle}
        disabled={pressing || !store.online || !!ls.open || ls.why === 'cooldown'}><Icon name="refresh" size={16} /> {pressing ? 'Asking…' : syncLabel}</button>
    {/if}
  {/snippet}
  {#if !v}
    <div class="skeleton"></div><div class="skeleton"></div>
  {:else}
    {#if syncLine}<p class="tiny muted sync-line">{syncLine}</p>{/if}
    {#if vital.groups.length}
      <!-- the double-sale alarm (lib/model.js vitalOf, the PCs' own rule): sold, still on another active listing -->
      <div class="card up alarm">
        <h2 class="head">🚨 Double sale risk · {plural(vital.tickets, 'ticket')}</h2>
        <VitalList groups={vital.groups} />
        <p class="tiny muted">Take each listing down on its market first (a StubHub one by its number), then Done takes the tickets off it here. Until then the PCs push this every minute.</p>
      </div>
    {/if}

    {#if counted.length}
      <!-- lots from before tickets came one by one without their PDF: their tickets, in one go -->
      <div class="card up">
        <h2 class="head"><Icon name="ticket" size={18} /> {plural(counted.length, 'lot')} still counted</h2>
        <p class="tiny muted">{plural(counted.reduce((n, l) => n + l.qty, 0), 'ticket')} known only as a number. Make their tickets: one per seat, put where each lot says they went, each waiting for
          <select class="inlsel" bind:value={makeAs} aria-label="How their tickets come"><option value="pdf">its PDF</option><option value="mobile">its mobile transfer</option></select>.</p>
        <button class="btn small primary" onclick={makeAll} disabled={making}>{making ? 'Making…' : 'Make their tickets'}</button>
      </div>
    {/if}

    {#if toPick.length}
      <!-- a sale of a listing with tickets on it, not told which ones yet -->
      <div class="card up">
        <h2 class="head"><Icon name="ticket" size={18} /> Which tickets sold?</h2>
        {#each toPick as k (k.sale.id)}
          <div class="uprow">
            <span class="grow"><b>{plural(k.need, 'ticket')} · sale #{String(k.sale.id).slice(-5)}</b>
              <small>{[saleEvent(k.sale), where(k.listing), `sold ${soldDate(k.sale)}`, k.sale.seats ? `seats ${k.sale.seats}` : ''].filter(Boolean).join(' · ')} · counted from the first on the listing until you pick</small></span>
            <button class="btn small primary" onclick={() => router.openSheet({ kind: 'listing', id: k.listing.id, tab: 'listing' })}>Pick</button>
          </div>
        {/each}
      </div>
    {/if}

    {#if toJoin.length}
      <div class="card up">
        <h2 class="head"><Icon name="ticket" size={18} /> Which sale is it?</h2>
        {#each toJoin as x (x.r.id)}
          <div class="uprow">
            <span class="grow"><b>{plural(x.r.tickets, 'ticket')} reserved, confirmed · {where(x.listing)}</b>
              <small>{x.sales.length} sales of {plural(x.r.tickets, 'ticket')} came on this listing: say which it was</small></span>
            <button class="btn small primary" onclick={() => router.openSheet({ kind: 'listing', id: x.listing.id, tab: 'listing' })}>Pick</button>
          </div>
        {/each}
      </div>
    {/if}

    {#if uploaded.length}
      <!-- viagogo says these listings' tickets are uploaded, and no lot covers them -->
      <div class="card up">
        <h2 class="head"><Icon name="ticket" size={18} /> Uploaded on viagogo, no lot</h2>
        {#each uploaded as e (e.key)}
          <div class="uprow">
            <span class="grow"><b>{e.group.name}</b>
              <small>{where(e.listing)} · {plural(e.qty, 'ticket')}{e.group.time !== null ? ` · ${fromToday(e.group.time)}` : ''}</small></span>
            <button class="btn small primary" onclick={() => lotFrom(e)}>Add lot</button>
            <button class="x" onclick={() => dismiss(e)} aria-label="Not a lot of mine: hide"><Icon name="close" size={16} /></button>
          </div>
        {/each}
        <p class="tiny muted">Add lot opens it filled in from the listing; check the account and price, then save.</p>
      </div>
    {/if}

    {#if !inv.groups.length}
      <div class="card zero">
        <b class="num big">0 tickets</b>
        <p class="muted small">No lots. You hold nothing, so nothing is at risk. When you buy tickets, New Lot reads their PDF; listings and sales never add stock on their own.</p>
        <button class="btn primary block" onclick={addLot}><Icon name="plus" size={18} /> New Lot</button>
      </div>
    {:else}
      <div class="filters" role="group" aria-label="Show events">
        {#each FILTERS.filter(([k]) => k !== 'gone' || counts.gone || only === 'gone') as [k, label] (k)}
          <button class:on={only === k} onclick={() => pick(k)} aria-pressed={only === k}>{label} <span class="num">{counts[k]}</span></button>
        {/each}
      </div>

      {#if t}
        <div class="card">
          <div class="bar" role="img" aria-label="{t.sold} sold, {t.listed} listed, {t.free} not listed of {t.bought}">
            <i class="sold" style:width="{pct(t.sold, t.bought)}%"></i>
            <i class="listed" style:width="{pct(t.listed, t.bought)}%"></i>
            <i class="reserved" style:width="{pct(t.reserved, t.bought)}%"></i>
            <i class="unlisted" style:width="{pct(t.free, t.bought)}%"></i>
            <i class="gone" style:width="{pct(t.unsold, t.bought)}%"></i>
          </div>
          <div class="legend">
            <span><i class="sold"></i>Sold <b class="num">{t.sold}</b></span>
            <span><i class="listed"></i>Listed <b class="num">{t.listed}</b></span>
            {#if t.reserved}<span><i class="reserved"></i>Reserved <b class="num">{t.reserved}</b></span>{/if}
            <span><i class="unlisted"></i>Not listed <b class="num">{t.free}</b></span>
            {#if t.unsold}<span><i class="gone"></i>Unsold <b class="num">{t.unsold}</b></span>{/if}
          </div>
          <div class="stline">
            <StatusCounts counts={stShown.counts} badges={stShown.badges} to={k => href.tickets(k)} />
            <a class="go" href={href.tickets()}>All tickets <Icon name="chev" size={16} /></a>
          </div>
          <div class="tiles">
            <div><span>In hand</span><b class="num">{plural(t.inHand, 'ticket')}</b><span>of {t.bought} bought{t.inHand ? ` · cost ${lek(t.leftCostL)}` : ''}</span></div>
            <div><span>Spent</span><b class="num">{lek(t.spentL)}</b><span>{t.unpriced ? `${plural(t.unpriced, 'ticket')} with no price left out` : `${plural(t.lots, 'lot')}`}</span></div>
            <div class:warn={t.unpaidL > 0}><span>From their sales</span><b class="num">{lek(t.payoutL)}</b><span>{t.unpaidL > 0 ? `${lek(t.unpaidL)} not paid yet` : t.sold ? 'all paid' : 'nothing sold yet'}</span></div>
            {#if t.netL >= 0}
              <div class="good"><span>Covered</span><b class="num ok">{lek(t.netL, true)}</b><span>{t.inHand ? 'the rest is profit' : 'final result'}{t.spentL > 0 ? ` · ${win(t.payoutL / t.spentL).replace(/[()]/g, '')}` : ''}</span></div>
            {:else}
              {#if t.riskL > 0}
                <div class="warn"><span>At risk</span><b class="num bad">{lek(t.riskL)}</b><span>{lek(t.toGoEachL)} per ticket left to break even{t.lostL ? ` · ${lek(t.lostL)} lost on events that are over` : ''}</span></div>
              {:else}
                <div class="warn"><span>Lost</span><b class="num bad">{lek(t.lostL || t.toGoL)}</b><span>{t.noPrice ? `${plural(t.noPrice, 'ticket')} sold with no price` : 'nothing left to sell'}</span></div>
              {/if}
            {/if}
          </div>
          {#if t.ifListedL !== null}
            <p class="line">If the {plural(t.listed, 'listed ticket')} sell at today's price, you end at <b class="num" class:ok={t.ifListedL >= 0} class:bad={t.ifListedL < 0}>{lek(t.ifListedL, true)}</b>{t.free ? `, with ${plural(t.free, 'ticket')} still to list` : ''}.</p>
          {/if}
        </div>
      {/if}

      <button class="btn primary block add" onclick={addLot}><Icon name="plus" size={18} /> New Lot</button>

      {#each shown as g (g.key)}
        {@const s = g.total}
        {@const isOpen = open.has(g.key)}
        <div class="ev">
          <button class="evtop" onclick={() => toggle(g.key)} aria-expanded={isOpen}>
            <DateTile time={g.time} />
            <span class="grow">
              <span class="title">{g.num ? `[${g.num}] ` : ''}{g.name}</span>
              <span class="sub">{timeLine(g)} · {plural(g.lots.length, 'lot')}{g.tracked ? '' : ' · viagogo'}{g.archived ? ' · archived' : ''}</span>
              <span class="minibar" aria-hidden="true">
                <i class="sold" style:width="{pct(s.sold, s.bought)}%"></i>
                <i class="listed" style:width="{pct(s.listed, s.bought)}%"></i>
                <i class="reserved" style:width="{pct(s.reserved, s.bought)}%"></i>
                <i class="unlisted" style:width="{pct(s.free, s.bought)}%"></i>
                <i class="gone" style:width="{pct(s.unsold, s.bought)}%"></i>
              </span>
              <span class="counts num">
                <span>{s.inHand} in hand</span>
                {#if s.sold}<span class="c-sold">{s.sold} sold</span>{/if}
                {#if s.listed}<span class="c-listed">{s.listed} listed</span>{/if}
                {#if s.free}<span class="c-unlisted">{s.free} not listed</span>{/if}
                {#if s.unsold}<span class="c-gone">{s.unsold} unsold</span>{/if}
              </span>
            </span>
            <span class="right">
              <b class="num {s.netL >= 0 ? 'ok' : 'bad'}">{lek(s.netL, true)}</b>
              <small>{s.netL >= 0 ? 'covered' : s.inHand ? 'at risk' : s.noPrice ? 'price missing' : 'lost'}</small>
            </span>
          </button>

          {#if isOpen}
            <div class="detail">
              <p class="money num">Spent {lek(s.spentL)} · from their sales {lek(s.payoutL)}{s.unpaidL > 0 ? ` (${lek(s.unpaidL)} not paid yet)` : ''}</p>
              {#if s.ask}<p class="money">List the {plural(s.inHand, 'ticket')} left at <b class="num">{money(s.ask.amount, s.ask.currency)}</b> or more each{s.ask.payoutOnly ? ' payout' : ''} to get your money back.</p>{/if}
              {#each g.lots as lot (lot.id)}
                <button class="lot" onclick={() => router.openSheet({ kind: 'purchase', id: lot.id })}>
                  <span class="grow">
                    <b>{codeText(lot.code, lot.p.section) || 'no section'}{lot.seats ? ` · ${lot.seats}` : ''} · {plural(lot.qty, 'ticket')}{#if lot.kind === 'tickets'} <span class="tag">PDF</span>{:else if lot.frozen} <span class="tag old">frozen</span>{/if}{#if !lot.mine} <span class="tag shared">shared · {lot.p.owner}'s lot</span>{:else if lot.shares && lot.shares.length} <span class="tag shared">shared</span>{/if}{#if lot.forOthers && lot.forOthers.length} <span class="tag for">{forText(lot)}</span>{/if}</b>
                    <small>{Number(lot.p.price) > 0 ? money(lot.p.price, lot.p.currency) + ' each' : lot.each !== null ? `${lek(lot.each)} each (price list)` : 'no price'} · {shortDate(lot.p.boughtOn)} · {lot.mine ? accountOf(lot.p.accountId) : `bought by ${lot.p.owner}`}</small>
                    <span class="minibar" aria-hidden="true">
                      <i class="sold" style:width="{pct(lot.sold, lot.qty)}%"></i>
                      <i class="listed" style:width="{pct(lot.listed, lot.qty)}%"></i>
                      <i class="reserved" style:width="{pct(lot.reserved, lot.qty)}%"></i>
                      <i class="unlisted" style:width="{pct(lot.free, lot.qty)}%"></i>
                      <i class="gone" style:width="{pct(lot.unsold, lot.qty)}%"></i>
                    </span>
                    <StatusCounts counts={lot.statuses} badges={lot.badges} />
                    <span class="counts num">
                      {#if lot.unsold}<span class="c-gone">event over · tap if you sold them</span>
                      {:else if !lot.on.length && !lot.hand.length && !lot.elsewhere}<span>on no listing yet</span>
                      {:else if lot.on.length || lot.hand.length}<span>on {plural(lot.on.length + lot.hand.length, lot.on.length ? 'listing' : 'sale')}</span>{/if}
                    </span>
                    {#if soldSeats(lot)}<small>Sold seats: {soldSeats(lot)}</small>{/if}
                  </span>
                  <Icon name="chev" size={18} />
                </button>
              {/each}
              <div class="evfoot">
                <button class="btn small" onclick={() => addFor(g)}><Icon name="plus" size={16} /> Add lot here</button>
                {#if !g.tracked}<button class="btn small" onclick={() => makeEvent(g)}>Make this an event</button>{/if}
                <span class="links">
                  <a class="go" href={href.tickets('', g.key)}>Tickets <Icon name="chev" size={16} /></a>
                  {#if g.tracked}<a class="go" href={href.event(g.eventKey)}>Event <Icon name="chev" size={16} /></a>{/if}
                </span>
              </div>
            </div>
          {/if}
        </div>
      {:else}
        <div class="empty"><p>No event like that right now.</p>
          <button class="btn small" onclick={() => pick('all')}>Show all lots</button>
        </div>
      {/each}
    {/if}

    {#if heldGroups.length}
      <!-- your tickets a teammate holds and sells for you: read-only, your share -->
      <h2 class="section-title">Held for you · {plural(heldGroups.reduce((n, g) => n + g.lots.reduce((k, l) => k + ownOf(l).qty, 0), 0), 'ticket')}</h2>
      {#each heldGroups as g (g.key)}
        <div class="ev held">
          {#each g.lots as lot (lot.id)}
            {@const o = ownOf(lot)}
            <div class="lot static">
              <span class="grow">
                <b>{g.num ? `[${g.num}] ` : ''}{g.name} · {codeText(lot.code, lot.p.section) || 'no section'} · {plural(o.qty, 'ticket')} <span class="tag for">held by {lot.heldBy || 'a teammate'}</span></b>
                <small>{timeLine(g)} · {[o.sold ? `${o.sold} sold` : '', o.listed ? `${o.listed} listed` : '', o.free ? `${o.free} not listed` : '', o.unsold ? `${o.unsold} unsold` : ''].filter(Boolean).join(' · ') || 'nothing yet'}{o.costL !== null ? ` · ${lek(o.costL)} of its cost` : ''}</small>
                <StatusCounts counts={lot.statuses} badges={lot.badges} />
              </span>
            </div>
          {/each}
        </div>
      {/each}
      <p class="tiny muted pad">Your tickets in a teammate's lot: they list and sell them, you see them here. The money is yours once they hand it over (Money → Bank).</p>
    {/if}

    {#if toBuyQty}
      <!-- listed or sold with no lot: still to buy, until the event is over -->
      <div class="tobuy">
        <button class="tbtop" onclick={() => (showToBuy = !showToBuy)} aria-expanded={showToBuy}>
          <span class="caret">›</span>
          <span class="grow">To buy · {plural(toBuyQty, 'ticket')}</span>
          <span class="muted small">listed or sold, no lot · {plural(toBuy.length, 'event')}</span>
        </button>
        {#if showToBuy}
          {#each toBuy as x (x.g.key)}
            <p class="tbev">{x.g.name}{x.g.time !== null ? ` · ${eventDate('', x.g.time)} · ${fromToday(x.g.time)}` : ''}</p>
            {#each x.items as e (e.key)}
              <div class="tbrow">
                <span class="grow">
                  {#if e.kind === 'listing'}
                    <button class="link" onclick={() => router.openSheet({ kind: 'listing', id: e.listing.id })}>{where(e.listing)}</button>
                    <small>{[e.sold ? `${e.sold} sold` : '', e.listed ? `${e.listed} listed` : ''].filter(Boolean).join(' · ')}{e.listing.uploaded ? ' · uploaded' : ''}</small>
                  {:else}
                    <span>{where(e.sale)}</span>
                    <small>{[`${e.qty} sold ${soldDate(e.sale)}`, e.sale.seats ? `seats ${e.sale.seats}` : '', saleRefs(e.sale), 'no listing'].filter(Boolean).join(' · ')}</small>
                  {/if}
                </span>
                <b class="num">{e.qty}</b>
                <button class="btn small" onclick={() => lotFrom(e)}>Add lot</button>
              </div>
            {/each}
          {/each}
          <p class="tiny muted pad">Tickets you sold or listed before buying them. Add the lot once you buy; each drops off this list after its event.</p>
        {/if}
      </div>
    {/if}
  {/if}
</Page>

<style>
  .sync { gap: 6px; white-space: nowrap; }
  .sync.busy :global(svg) { animation: spin 1.2s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .sync-line { margin: 0 2px 10px; }
  .filters { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; margin: 0 0 12px; padding-bottom: 2px; }
  .filters::-webkit-scrollbar { display: none; }
  .filters button { flex: none; display: inline-flex; align-items: center; gap: 6px; min-height: 34px; padding: 0 12px; border: 0; border-radius: 99px; background: var(--panel); box-shadow: 0 1px 0 var(--line); font: inherit; font-size: 14px; font-weight: 600; color: var(--ink); cursor: pointer; }
  .filters button .num { color: var(--muted); font-weight: 500; }
  .filters button.on { background: var(--ink); color: var(--bg); }
  .filters button.on .num { color: inherit; opacity: .7; }

  .card { background: var(--panel); border-radius: var(--r-card); box-shadow: 0 1px 0 var(--line); padding: 14px; margin-bottom: 12px; display: grid; gap: 10px; }
  .zero { text-align: center; justify-items: center; padding: 22px 16px 16px; }
  .zero .big { font-size: 30px; font-weight: 750; }
  .zero p { margin: 0; max-width: 34ch; }
  .add { margin-bottom: 14px; }
  .bar, .minibar { display: flex; border-radius: 6px; overflow: hidden; background: var(--softer); }
  .bar { height: 12px; }
  .minibar { height: 6px; margin: 6px 0 5px; border-radius: 3px; }
  .bar i, .minibar i { display: block; height: 100%; }
  .sold { background: var(--s-ok); }
  .listed { background: var(--accent); }
  .reserved { background: var(--s-bought); }
  .unlisted { background: var(--s-low); }
  .gone { background: var(--s-none); }
  .legend { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 13px; color: var(--muted); }
  .legend span { display: inline-flex; align-items: center; gap: 6px; }
  .legend i { width: 9px; height: 9px; border-radius: 3px; display: inline-block; }
  .legend b { color: var(--ink); font-weight: 700; }
  .tiles { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .tiles div { background: var(--soft); border-radius: 12px; padding: 10px 12px; display: grid; gap: 2px; min-width: 0; align-content: start; }
  .tiles div.warn { box-shadow: inset 3px 0 0 var(--s-low); }
  .tiles div.good { box-shadow: inset 3px 0 0 var(--s-ok); }
  .tiles b { font-size: 17px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tiles span { font-size: 12px; color: var(--muted); }
  .ok { color: var(--ok); } .bad { color: var(--bad); }
  .line { margin: 0; font-size: 13.5px; }

  .up { box-shadow: inset 3px 0 0 var(--accent), 0 1px 0 var(--line); gap: 6px; }
  .up .head { display: flex; align-items: center; gap: 8px; margin: 0 0 2px; font-size: 15px; }
  .uprow { display: flex; align-items: center; gap: 8px; min-height: 48px; border-top: 1px solid var(--line); }
  .uprow .grow, .tbrow .grow { display: grid; }
  .uprow b { font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .uprow small, .tbrow small { font-size: 12.5px; color: var(--muted); }
  .x { flex: none; width: 36px; height: 36px; display: grid; place-items: center; border: 0; border-radius: 10px; background: none; color: var(--muted); cursor: pointer; }
  .up.alarm { box-shadow: inset 3px 0 0 var(--bad), 0 1px 0 var(--line); }
  .up p { margin: 0; }
  .up > .btn { justify-self: start; }
  .inlsel { border: 0; border-bottom: 1px dashed var(--accent); background: none; padding: 0 2px; font: inherit; font-weight: 650; color: var(--accent); }
  .tag { display: inline-block; vertical-align: 1px; margin-left: 4px; padding: 0 6px; border-radius: 6px; background: var(--accent-soft); color: var(--accent); font-size: 11px; font-weight: 700; letter-spacing: .02em; }
  .tag.old { background: var(--softer); color: var(--muted); }
  .tag.shared { background: var(--okbg); color: var(--ok); }
  .tag.for { background: var(--forbg); color: var(--for); }
  .ev.held { padding: 0 14px; }
  .ev.held .lot:first-child { border-top: 0; }
  .lot.static { cursor: default; }

  .ev { background: var(--panel); border-radius: var(--r-card); box-shadow: 0 1px 0 var(--line); margin-bottom: 10px; overflow: hidden; }
  .evtop { display: flex; align-items: flex-start; gap: 12px; width: 100%; padding: 12px 14px; border: 0; background: none; font: inherit; color: inherit; text-align: left; cursor: pointer; }
  .evtop:active, .lot:active { background: var(--soft); }
  .grow { flex: 1; min-width: 0; display: block; }
  .evtop .title { display: block; font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .evtop .sub { display: block; font-size: 13px; color: var(--muted); }
  .counts { display: flex; flex-wrap: wrap; gap: 2px 10px; font-size: 12.5px; color: var(--muted); }
  .c-sold { color: var(--ok); } .c-listed { color: var(--accent); } .c-unlisted { color: var(--low); font-weight: 650; } .c-gone { color: var(--bad); }
  .right { flex: none; display: grid; justify-items: end; gap: 2px; }
  .right b { font-size: 15px; }
  .right small { font-size: 11.5px; color: var(--muted); }

  .detail { border-top: 1px solid var(--line); padding: 10px 14px 12px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; }
  .money { margin: 0; font-size: 13px; }
  .lot { display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px 0 8px; border: 0; border-top: 1px solid var(--line); background: none; font: inherit; color: inherit; text-align: left; cursor: pointer; }
  .lot .grow { display: grid; }
  .lot b { font-weight: 650; }
  .lot small { font-size: 12.5px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lot :global(svg) { flex: none; color: var(--muted); }
  .evfoot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; border-top: 1px solid var(--line); padding-top: 10px; }
  .evfoot .links { display: inline-flex; gap: 14px; }
  .stline { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
  .stline .go { flex: none; }
  .go { display: inline-flex; align-items: center; gap: 4px; font-size: 13.5px; font-weight: 650; color: var(--accent); }

  .tobuy { margin: 18px 0 8px; border-top: 1px solid var(--line); padding-top: 4px; }
  .tbtop { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 44px; border: 0; background: none; font: inherit; font-size: 14px; font-weight: 600; color: var(--muted); text-align: left; cursor: pointer; padding: 0 2px; }
  .tbtop .small { font-weight: 500; font-size: 12.5px; }
  .caret { display: inline-block; transition: transform .2s; }
  [aria-expanded='true'] .caret { transform: rotate(90deg); }
  .tbev { margin: 10px 2px 2px; font-size: 13px; font-weight: 650; }
  .tbrow { display: flex; align-items: center; gap: 10px; min-height: 46px; padding: 0 2px; border-top: 1px solid var(--line); font-size: 13.5px; }
  .tbrow b { flex: none; }
  .link { border: 0; background: none; padding: 0; font: inherit; font-weight: 600; color: var(--ink); text-align: left; cursor: pointer; }
  .pad { margin: 10px 2px 0; }
</style>
