<script>
  /* One deal: a request (the seats you watch on the ticket site), its
   * viagogo listing (what you sell), or both. Either half may be missing:
   * a request not listed yet, or a listing nobody tracks. The head stays put
   * (who, where to go, how it stands, the tabs); the tabs scroll. */
  import { decimal } from '../lib/decimal.js';
  import { untrack } from 'svelte';
  import Sheet from '../ui/Sheet.svelte';
  import Stepper from '../ui/Stepper.svelte';
  import Icon from '../ui/Icon.svelte';
  import WhoseField from '../ui/WhoseField.svelte';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { updateRequest, setDone, setBought, setListingBuy, editListing, addRequest, linkTickets, unlinkTicket, setTicketSale,
    reserveTickets, pickReserved, confirmReservation, joinReservation, cancelReservation,
    soldOnStubhub, editStubhubSale, deleteStubhubSale, endStubhubListing, setWhose, setMinProfit } from '../lib/actions.js';
  import { listingSyncPlan } from '../lib/model.js';
  import { ago, lek, money, day, soldDate, codeText, secText } from '../lib/fmt.js';
  import MarketChip from '../ui/MarketChip.svelte';

  let { requestId = null, listingId = null, tab: firstTab = null } = $props();
  const P = SK.profit;

  const v = $derived(store.view);
  /* a listing opened on its own still finds the request it belongs to, and the other way round */
  const r = $derived.by(() => {
    if (!v) return null;
    if (requestId) return v.requests.find(x => x.id === requestId) || null;
    const l0 = v.listings.find(x => x.id === listingId);
    return l0 && l0.requestId ? v.requests.find(x => x.id === l0.requestId) || null : null;
  });
  const l = $derived.by(() => {
    if (!v) return null;
    if (r) return r.listing ? v.listings.find(x => x.id === String(r.listing)) || null : null;
    return listingId ? v.listings.find(x => x.id === listingId) || null : null;
  });
  const ev = $derived(v && (r || l) ? v.events.find(e => e.key === (r ? r.eventKey : l.eventKey)) || null : null);
  const code = $derived(r ? r.code : l ? codeText(l.code, l.section) : '');
  const count = $derived(l && l.tickets !== null ? l.tickets : r ? r.qty : 0);
  const mon = $derived(l && l.money && !l.money.missing ? l.money : null);
  const buy = $derived((l && l.buy) || (r && r.buy) || null);
  const team = $derived((r ? r.teamPrices : l ? l.teamPrices : null) || []);
  const viagogoUrl = $derived(l ? l.url : r && r.listingUrl ? r.listingUrl : '');
  const sectorUrl = $derived(r ? r.sectorUrl : l ? l.sectorUrl : '');
  /* a StubHub listing: typed in the app, or read on StubHub's My listings
   * page by a PC (docs/plans/stubhub.md phase 4); its sales likewise */
  const isSh = $derived(!!l && l.market === 'stubhub');
  const readOn = x => !!x && !!x.seenBy && x.seenBy !== 'app';
  const shRead = $derived(isSh && readOn(l));
  const canTrack = $derived(!!(l && !r && l.eventKey && l.sectorId && !isSh));
  /* its sector's sheet, over this one: closing it brings this deal back on the same tab */
  const sectorId = $derived(r ? String(r.sec) : l && l.sectorId ? String(l.sectorId) : '');
  const hasSector = $derived(!!(ev && sectorId && ev.sectors.some(s => s.id === sectorId)));
  const openSector = () => router.swapSheet({ kind: 'sector', eventKey: ev.key, sectorId }, { tab });
  /* what was bought for this request, by which account; a purchase opens over this sheet */
  const buys = $derived(r && v ? v.purchases.filter(p => p.requestId === r.id).map(p => ({ p, a: v.accounts.find(a => a.id === p.accountId) })) : []);
  const addPurchase = () => router.swapSheet({ kind: 'purchase', eventKey: r.eventKey, requestId: r.id }, { tab });
  /* the lots this listing's tickets come from, and what no lot covers yet */
  const cov = $derived(l && v && v.inventory ? v.inventory.cover[l.id] || null : null);
  /* a teammate's lot (shared tickets): theirs, by name, not an account of yours */
  const covLots = $derived(cov ? cov.lots.map(x => ({ ...x, email: x.lot.mine === false ? `${x.lot.p.owner}'s lot · shared`
    : ((v.accounts.find(a => a.id === x.lot.p.accountId) || {}).email || 'deleted account') + (x.lot.shares && x.lot.shares.length ? ' · shared' : '') })) : []);
  const noLot = $derived(cov ? cov.sold + cov.listed : 0);
  const addLotFor = () => router.swapSheet({ kind: 'purchase', listingId: l.id }, { tab });
  const openPurchase = id => router.swapSheet({ kind: 'purchase', id }, { tab });

  /* ---------------- the tickets on this listing (lots made from their PDF) ---------------- */
  const inv = $derived(v ? v.inventory : null);
  const linked = $derived(cov ? cov.tickets : []);
  const linkedIds = $derived(new Set(linked.map(e => e.ticket.id)));
  const held = $derived(linked.filter(e => !e.ticket.saleId).length);
  const room = $derived(!l ? 0 : l.tickets === null || l.tickets === undefined ? Infinity : Math.max(0, Number(l.tickets) - held));
  const live = $derived(!!l && ['active', 'pending'].includes(l.statusKind));
  /* sales of it that did not say which tickets, and sold tickets still on it */
  const picks = $derived(l && inv ? inv.toPick.filter(k => k.listing.id === l.id) : []);
  /* the double-sale alarm's tickets on this listing (lib/model.js vitalOf) */
  const offHere = $derived(l && inv ? inv.takeOff.filter(e => String(e.listing.id) === String(l.id)) : []);
  const seatOf = t => [t.row ? `Row ${t.row}` : '', t.seat ? `Seat ${t.seat}` : ''].filter(Boolean).join(' · ') || t.serial || 'Ticket';
  const tState = e => (e.state === 'sold' ? (e.guess ? 'sold? pick which' : e.other ? 'sold elsewhere' : 'sold')
    : e.state === 'reserved' ? (e.reservation && e.reservation.confirmedAt ? 'sold, waiting for its sale' : e.guess ? 'reserved? pick which' : 'reserved')
    : e.state === 'listed' ? 'listed' : e.state === 'unsold' ? 'unsold' : 'not listed');
  /* your tickets for this event not sold yet and not on it (shared ones a
   * teammate bought too); one on another active listing of yours of the same
   * market cannot come (it is shown, greyed). A teammate's listing of a shared
   * ticket does not stop it: each of you lists them, whoever sells first. */
  const candidates = $derived.by(() => {
    if (!l || !inv) return [];
    const g = inv.byKey[inv.keyOf(l)];
    const market = l.market || 'viagogo';
    return ((g && g.lots) || []).filter(x => x.kind === 'tickets').flatMap(x => x.tickets
      .filter(e => (e.state === 'free' || e.state === 'listed') && !linkedIds.has(e.ticket.id))
      .map(e => ({ e, lot: x, on: e.links.find(o => !o.partner && o.id !== l.id && (o.market || 'viagogo') === market && ['active', 'pending'].includes(o.statusKind)) || null })));
  });
  let choosing = $state(false);
  let chosenT = $state(new Set());
  const toggleT = id => { const n = new Set(chosenT); if (n.has(id)) n.delete(id); else n.add(id); chosenT = n; };
  async function saveChosen() {
    const n = await act(() => linkTickets(l.id, [...chosenT]), k => `${SK.util.plural(k, 'ticket')} on this listing`);
    if (n !== undefined) { chosenT = new Set(); choosing = false; }
  }
  const unlink = e => act(() => unlinkTicket(l.id, e.ticket.id), `${seatOf(e.ticket)} taken off`);
  /* which tickets a sale took: as many as it sold, of the ones on the listing */
  let picked = $state({});
  const pickOf = k => picked[k.sale.id] || new Set(k.guessed.map(e => e.ticket.id));
  function togglePick(k, id) {
    const n = new Set(pickOf(k));
    if (n.has(id)) n.delete(id); else n.add(id);
    picked = Object.assign({}, picked, { [k.sale.id]: n });
  }
  const savePick = k => act(() => setTicketSale([...pickOf(k)], k.sale.id), `Sale #${String(k.sale.id).slice(-5)}: tickets picked`);

  /* ---------------- StubHub: its sales, typed here ---------------- */
  const shSales = $derived(isSh && v ? v.sales.filter(s => s.market === 'stubhub' && String(s.listingId) === String(l.id)) : []);
  const unsoldHere = $derived(linked.filter(e => !e.ticket.saleId));
  let shSelling = $state(false);
  let sh = $state({ order: '', picked: new Set(), amount: '', currency: 'USD', soldOn: '' });
  function startShSale() {
    sh = { order: '', picked: new Set(unsoldHere.length === 1 ? [unsoldHere[0].ticket.id] : []), amount: '', currency: l.currency || 'USD', soldOn: new Date().toISOString().slice(0, 10) };
    shSelling = true;
  }
  function toggleSh(id) { const n = new Set(sh.picked); if (n.has(id)) n.delete(id); else n.add(id); sh = Object.assign({}, sh, { picked: n }); }
  async function saveShSale() {
    const out = await act(() => soldOnStubhub(l.id, { order: sh.order, ticketIds: [...sh.picked], amount: sh.amount, currency: sh.currency, soldOn: sh.soldOn }),
      s => `Sold on StubHub: ${SK.util.plural(s.tickets, 'ticket')}. Now take ${s.tickets === 1 ? 'it' : 'them'} off viagogo if listed there.`);
    if (out) shSelling = false;
  }
  const shField = (s, k, value) => act(() => editStubhubSale(s.id, { [k]: value }), k === 'paid' ? (value ? 'Paid: its money came' : 'Not paid yet') : 'Saved');
  function dropShSale(s) {
    if (!confirm(`Delete StubHub order ${String(s.id).slice(3)}? Its tickets are unsold again and go back on this listing's count.`)) return;
    act(() => deleteStubhubSale(s.id), 'Sale deleted');
  }
  function endSh() {
    if (!confirm('Took this listing down on StubHub? It ends here too: nothing on it can sell twice any more.')) return;
    act(() => endStubhubListing(l.id), 'StubHub listing ended');
  }

  /* ---------------- buyers viagogo is checking (reservations, by hand) ---------------- */
  const resHere = $derived(cov ? cov.reservations || [] : []);
  const plural = (n, w) => SK.util.plural(n, w);
  /* which tickets each holds, as you tick them (unsaved: its own, else the guess) */
  let resPicked = $state({});
  const resPickOf = x => resPicked[x.r.id] || new Set([...x.picked, ...x.guessed].map(e => e.ticket.id));
  function toggleRes(x, id) {
    const n = new Set(resPickOf(x));
    if (n.has(id)) n.delete(id); else n.add(id);
    resPicked = Object.assign({}, resPicked, { [x.r.id]: n });
  }
  async function saveResPick(x) {
    const out = await act(() => pickReserved(x.r.id, [...resPickOf(x)]), 'Its tickets saved');
    if (out !== undefined) { const next = Object.assign({}, resPicked); delete next[x.r.id]; resPicked = next; }
  }
  const confirmRes = x => act(() => confirmReservation(x.r.id), s => (s ? `Confirmed: joined sale #${String(s).slice(-5)}` : 'Confirmed: sold, waiting for its sale on My Sales'));
  const joinTo = (x, s) => act(() => joinReservation(x.r.id, s.id), `Joined sale #${String(s.id).slice(-5)}`);
  function cancelRes(x) {
    if (!confirm(`Cancel the reservation of ${plural(x.r.tickets, 'ticket')}? Nothing of it is kept; viagogo puts the tickets back on the listing.`)) return;
    act(() => cancelReservation(x.r.id), 'Reservation cancelled: the tickets are listed again');
  }
  /* a new one: how many, and its seats when viagogo gave them */
  let reserving = $state(false);
  let rq = $state(1);
  let rseats = $state('');
  async function saveReserve() {
    const out = await act(() => reserveTickets(l.id, { tickets: rq, seats: rseats }), `Reserved: ${plural(rq, 'ticket')}`);
    if (out !== undefined) { reserving = false; rq = 1; rseats = ''; }
  }

  let tab = $state(firstTab || (requestId ? 'seats' : 'listing'));
  /* the open tab rides on the sheet, so a reload of the app (back from viagogo) reopens it */
  $effect(() => {
    const t = tab;
    untrack(() => { const s = router.sheet; if (s && (s.kind === 'request' || s.kind === 'listing') && s.tab !== t) s.tab = t; });
  });
  let busy = $state(false);
  const tone = $derived(r ? (r.done ? 'none' : r.tone) : 'none');
  /* bought: you have the tickets. It stands over the scan, so the scan's numbers and knobs wait */
  const bought = $derived(!!(r && r.bought && !r.done));
  const winText = x => win(x).replace(/[()]/g, '');
  function win(x) { return P.winRateText(x); }

  /* ---------------- leaving the sheet ---------------- */
  function then(open) { router.closeSheet({ all: true }); setTimeout(open, 350); }
  const tell = to => then(() => router.openSheet({ kind: 'message', eventKey: ev ? ev.key : null, section: code, to }));
  const del = () => then(() => router.openSheet({ kind: 'deleteRequest', id: r.id }));
  const delListing = () => then(() => router.openSheet({ kind: 'deleteListing', id: l.id }));

  async function act(run, okText) {
    busy = true;
    try { const out = await run(); if (okText) store.toast(typeof okText === 'function' ? okText(out) : okText); return out; }
    catch (e) { store.toast(e.message, { tone: 'bad' }); }
    finally { busy = false; }
  }
  function field(k, value) {
    if (String(value ?? '') === String(r[k] ?? '')) return;
    act(() => updateRequest(r.id, { [k]: value }));
  }
  async function toggleDone() {
    const was = r.done;
    const ok = await act(() => setDone(r.id, !was));
    if (ok !== undefined) { router.closeSheet(); store.toast(was ? `#${r.num} reopened` : `#${r.num} done`); }
  }
  const toggleBought = on => act(() => setBought(r.id, on), on ? `#${r.num} bought` : `Tracking #${r.num} again`);
  const track = () => act(
    () => addRequest({ eventKey: l.eventKey, sec: l.sectorId, qty: Math.max(1, Number(l.tickets) || 1), listing: l.id }),
    req => `Tracking ${code} as #${req.num}`
  ).then(req => { if (req) tab = 'seats'; });

  /* the prices the request watches (Posttick sells a block at several); none picked = every price */
  /* the sector's prices with free seats at its last scan, and any already picked; all when not known */
  const catList = $derived.by(() => {
    if (!r || !ev || !ev.canPrices) return [];
    const all = Object.values(ev.cats || {});
    const sec = ev.sectors.find(x => x.id === String(r.sec));
    const here = sec && sec.summary && Array.isArray(sec.summary.cats) ? sec.summary.cats.map(String) : null;
    if (!here || !here.length) return all;
    const keep = new Set([...here, ...r.cats.map(String)]);
    return all.filter(c => keep.has(String(c.key)));
  });
  function toggleCat(k) {
    const now = r.cats.map(String);
    const next = now.includes(k) ? now.filter(x => x !== k) : [...now, k];
    act(() => updateRequest(r.id, { cats: next }), next.length ? `#${r.num} watches ${next.length === 1 ? '1 price' : next.length + ' prices'}` : `#${r.num} watches every price`);
  }

  let linkInput = $state('');
  const linkListing = () => act(() => updateRequest(r.id, { listing: linkInput }), 'Listing linked').then(() => { linkInput = ''; });

  /* one buy price for the deal: the listing's wins in every sum, so both get it */
  const typedBuy = $derived((l && l.buyPrice) ?? (r && r.buyPrice) ?? '');
  const buyCurrency = $derived((l && Number(l.buyPrice) > 0 ? l.buyCurrency : r && Number(r.buyPrice) > 0 ? r.buyCurrency : buy && buy.currency) || P.BASE);
  function setBuy(price, currency) {
    act(async () => {
      if (l) await setListingBuy(l.id, price, currency);
      if (r) await updateRequest(r.id, { buyPrice: price, buyCurrency: currency });
    }, 'Buy price saved');
  }

  /* ---------------- minimum profit (the extension's docs/plans/min-profit.md) ---------------- */
  /* yours alone; empty = x1.3 of what a ticket cost; the listing's wins, so one field saves both */
  const mp = $derived((l && l.minProfit) || (r && r.minProfit) || null);
  const minPlaceholder = $derived(mp && mp.source === 'default' && mp.perTicket !== null ? `x1.3 default: ${P.formatLek(mp.perTicket)}` : mp && mp.missing === 'buy' ? 'add a buy price first' : 'lek a ticket');
  const minNote = $derived.by(() => {
    if (!mp) return '';
    if (mp.locked) return mp.why === 'over' ? 'Locked: the event is over.' : 'Locked: the whole listing is sold.';
    if (mp.missing === 'buy') return 'Add a buy price to check this.';
    if (mp.reached) return "Already reached by what's sold: any price keeps it.";
    if (!l) return `${P.formatLek(mp.perTicket)} a ticket${mp.source === 'default' ? ' (x1.3 default)' : ''}. Checked on viagogo's price pages once you list.`;
    if (!mp.price) return mp.missing === 'rate' ? `No ${l.currency || ''} rate yet, so it can't be checked.` : '';
    const sold = mp.soldTickets ? ` · ${mp.left} left, ${P.formatLek(mp.earnedL)} already in` : '';
    return `Lowest price for your minimum: ${money(mp.price, mp.currency)}${sold}${mp.below ? ` · your ${money(l.price, l.currency)} is ${P.pctText(mp.pct)} under` : ''}`;
  });
  const setMin = value => act(() => setMinProfit(l ? 'listing' : 'request', l ? l.id : r.id, value), value === '' ? 'Minimum profit: x1.3 again' : 'Minimum profit saved');

  /* ---------------- the listing: edit -> confirm -> linked request ---------------- */
  const STATUSES = SK.viagogo.LISTING_STATUSES.filter(x => x.key !== 'other');
  const kindOf = st => SK.viagogo.listingStatus(st);
  let step = $state('edit');            // edit | confirm | sync
  let draft = $state(null);
  let plan = $state([]);
  function resetDraft() {
    draft = l ? { price: l.price ?? '', tickets: l.tickets ?? 1, status: kindOf(l.status) === 'other' ? 'active' : kindOf(l.status) } : null;
  }
  $effect(() => { if (l && !draft) resetDraft(); });
  const statusOut = $derived(l && draft ? (draft.status === kindOf(l.status) ? l.status : (STATUSES.find(x => x.key === draft.status) || {}).label) : '');
  const diffs = $derived.by(() => {
    if (!l || !draft) return [];
    const out = [];
    if (Number(draft.price) !== Number(l.price)) out.push({ label: 'Price', from: money(l.price, l.currency), to: money(Number(draft.price), l.currency) });
    if (Number(draft.tickets) !== Number(l.tickets)) out.push({ label: 'Tickets', from: l.tickets ?? '?', to: draft.tickets });
    if (statusOut !== l.status) out.push({ label: 'Status', from: l.status || '—', to: statusOut });
    return out;
  });
  /* a StubHub listing may have no price: it is typed by hand */
  const priceOk = $derived(!!draft && (Number(draft.price) > 0 || isSh));
  async function saveListing() {
    const out = await act(() => editListing(l.id, { price: draft.price, tickets: draft.tickets, status: statusOut }));
    if (!out) { step = 'edit'; return; }
    plan = listingSyncPlan(store.mirror, store.user.id, out.before, out.after);
    resetDraft();
    if (plan.length) step = 'sync';
    else { step = 'edit'; store.toast('Listing saved'); }
  }
  async function syncRequests() {
    const done = await act(async () => {
      const nums = [];
      for (const p of plan) {
        const changes = {};
        for (const it of p.items) if (it.on) changes[it.key] = it.value;
        if (!Object.keys(changes).length) continue;
        await updateRequest(p.id, changes);
        nums.push('#' + p.num);
      }
      return nums;
    });
    if (done) { store.toast(done.length ? `Request ${done.join(', ')} updated` : 'Request left as it was'); step = 'edit'; }
  }

  /* ---------------- money ---------------- */
  const rates = $derived((v && v.fx && v.fx.rates) || {});
  const sellCurrency = $derived((l && l.currency) || 'USD');
  /* this listing's own share when it has one, else what your listings say viagogo pays */
  const keep = $derived((mon && mon.ratio) || P.keepRatio(v ? v.listings : []) || 1);
  /* tickets from lots cost what their lots did in lek (their Spent), whatever today's rate */
  const cost = $derived(buy ? (Number(buy.lek) > 0 ? { amount: Number(buy.lek), currency: P.BASE } : buy) : null);
  const costL = $derived(cost ? cost.amount * (P.rateOf(rates, cost.currency) || NaN) : NaN);
  let ask = $state(null);
  const askShown = $derived(ask ?? (l && l.price ? String(l.price) : ''));
  const q = $derived(cost ? P.quote({ buy: cost.amount, buyCurrency: cost.currency, sell: askShown, sellCurrency, tickets: count || 1, keep }, rates) : null);
  const breakEven = $derived(cost ? P.breakEvenAsk({ buy: cost.amount, buyCurrency: cost.currency, sellCurrency, keep }, rates) : null);
  const targets = $derived(breakEven > 0 ? P.WIN_TARGETS.map(w => ({ w, price: P.askFor(breakEven, w), profit: costL * (w - 1) })) : []);
</script>

{#if r || l}
  <Sheet label={`${r ? '#' + r.num + ' ' : ''}${code}`} fixed>
    {#snippet head()}
      <div class="hd">
        <div class="id">
          {#if r}<span class="no">#{r.num}</span>{/if}
          <span class="code">{code}</span>
          <span class="qty num">×{r ? r.qty : count}</span>
          {#if l}<MarketChip market={l.market || 'viagogo'} />{/if}
          {#if r && r.done}<span class="pill none">DONE</span>{/if}
          {#if hasSector}<button class="to-sector" onclick={openSector}><Icon name="map" size={16} />Sector</button>{/if}
        </div>
        <div class="muted small ev">
          {ev ? `[${ev.num}] ${ev.info.name}` : (l && l.title) || ''}{ev && ev.time !== null ? ' · ' + day(ev.time) : l && l.when ? ' · ' + l.when : ''}{r && r.client ? ' · ' + r.client : ''}
        </div>
      </div>

      <!-- every way out of the sheet, in one strip -->
      <nav class="links" aria-label="Open elsewhere">
        {#if viagogoUrl}<a class="link" href={viagogoUrl} target="_blank" rel="noopener"><Icon name="external" size={16} />viagogo</a>{/if}
        {#if sectorUrl}<a class="link" href={sectorUrl} target="_blank" rel="noopener"><Icon name="ticket" size={16} />{code} · {ev ? ev.siteLabel : 'site'}</a>{/if}
        <button class="link" onclick={() => tell(null)}><Icon name="send" size={16} />Tell team</button>
      </nav>

      <div class="sum">
        {#if r}
          <div class="cell seat {tone}">
            <span class="k">Seats</span>
            <b class="big {tone}">{r.done ? 'DONE' : r.status}</b>
            <span class="s num">{bought ? 'not tracked' : `${r.free ?? '—'} free · ${r.options} opt.`}</span>
          </div>
        {:else if isSh}
          <!-- a StubHub listing watches no seats: typed in the app, or read on StubHub -->
          <div class="cell">
            <span class="k">Market</span><b class="big">StubHub</b><span class="s">{shRead ? `read ${ago(l.seenAt)}` : 'typed in the app'}</span>
          </div>
        {:else}
          <button class="cell add" onclick={() => (tab = 'seats')}>
            <span class="k">Seats</span><b class="big muted">Not watched</b><span class="s plus">+ Track</span>
          </button>
        {/if}
        {#if l}
          <div class="cell">
            <span class="k">Listed</span>
            <b class="big num">{money(l.price, l.currency).replace(/\.00$/, '')} ×{l.tickets ?? '?'}</b>
            <span class="s accent">{l.status || '—'}</span>
          </div>
        {:else}
          <button class="cell add" onclick={() => (tab = 'listing')}>
            <span class="k">Listed</span><b class="big muted">{r && r.listing ? 'Not read' : 'Not yet'}</b><span class="s plus">{r && r.listing ? r.listing : '+ Add ID'}</span>
          </button>
        {/if}
        <div class="cell">
          <span class="k">Profit</span>
          {#if mon}
            <b class="big num {mon.perTicket >= 0 ? 'ok' : 'bad'}">{lek(mon.perTicket, true)}</b>
            <span class="s">a ticket · {winText(mon.winRate)}</span>
          {:else}
            <b class="big muted">—</b>
            {#if l && l.money && l.money.missing === 'buy'}
              <button class="s plus linkish" onclick={() => (tab = 'money')}>+ Buy price</button>
            {:else}<span class="s">{!l ? 'not listed yet' : 'no rate yet'}</span>{/if}
          {/if}
        </div>
      </div>

      <div class="tabs" role="tablist" aria-label="Sections">
        {#each [['seats', 'Seats'], ['listing', 'Listing'], ['money', 'Money'], ['details', 'Details']] as [key, label] (key)}
          <button role="tab" aria-selected={tab === key} class:on={tab === key} onclick={() => (tab = key)}>{label}</button>
        {/each}
      </div>
    {/snippet}

    <!-- ================= Seats ================= -->
    {#if tab === 'seats'}
      {#if r}
        <div class="status {tone}">
          <span class="pill {tone}">{r.done ? 'DONE' : r.status}</span>
          {#if bought}
            <span class="strong">You have these tickets</span>
            <span class="muted small">{r.sectorName}{r.priceTag ? ' · ' + r.priceTag : ''} · no scans, no alerts</span>
          {:else}
            <span class="num strong">{r.free ?? '—'} free · {SK.util.plural(r.options, 'option')}</span>
            <span class="muted small">{r.sectorName}{r.priceTag ? ' · ' + r.priceTag : ''} · {r.scannedAt ? `scanned ${ago(r.scannedAt)}` : 'not scanned yet'}{r.preview ? ' · preview' : ''}</span>
            {#if r.scanNote}<span class="muted small">{r.scanNote}</span>{/if}
            {#if r.muffled}<span class="muted small">Its listing is switched off: no scans, no alerts.</span>{/if}
          {/if}
        </div>
        <div class="box">
          {#if !r.done}
            <label class="line"><span>Bought</span><input class="switch" type="checkbox" role="switch" checked={r.bought} disabled={busy} onchange={e => toggleBought(e.currentTarget.checked)} /></label>
          {/if}
          <div class="line"><span>Tickets wanted</span><Stepper value={r.qty} onchange={n => act(() => updateRequest(r.id, { qty: n }))} /></div>
          <!-- a bought request never warns: these wait, kept, until it is tracked again -->
          {#if !bought}
            {#if catList.length}
              <div class="line cats-line"><span>Prices<small>{r.cats.length ? 'only the picked' : 'none picked = every price'}</small></span>
                <div class="cats">
                  {#each catList as c (c.key)}
                    <button type="button" class="cat" class:on={r.cats.map(String).includes(String(c.key))} disabled={busy}
                      aria-pressed={r.cats.map(String).includes(String(c.key))} onclick={() => toggleCat(String(c.key))}>
                      {#if c.color}<i style:background={c.color}></i>{/if}{SK.rules.priceText(ev.cats, c.key, ev.currency)}
                    </button>
                  {/each}
                </div>
              </div>
            {/if}
            <label class="line"><span>Side by side</span><input type="checkbox" checked={r.together} onchange={e => act(() => updateRequest(r.id, { together: e.currentTarget.checked }))} /></label>
            <label class="line"><span>Block warn</span><input class="input mini num" type="number" inputmode="numeric" value={r.warn} onchange={e => field('warn', e.currentTarget.value)} /></label>
            <label class="line"><span>Options warn</span><input class="input mini num" type="number" inputmode="numeric" value={r.opts} onchange={e => field('opts', e.currentTarget.value)} /></label>
          {/if}
        </div>

        <h3 class="section-title">Purchases{r.purchased ? ` · ${r.purchased} of ${r.qty}` : ''}</h3>
        <div class="box">
          {#each buys as { p, a } (p.id)}
            <button class="line buy" onclick={() => openPurchase(p.id)}>
              <span class="who">{a ? a.email : 'deleted account'}</span>
              <b class="num">×{p.qty}</b><Icon name="chev" size={16} />
            </button>
          {/each}
          <button class="line add-buy" onclick={addPurchase}><Icon name="plus" size={18} /> {buys.length ? 'Add another purchase' : 'Add purchase'}</button>
        </div>
      {:else}
        <div class="empty-card">
          <b>{code} is not watched</b>
          {#if canTrack}
            <span class="muted small">Track it to see free seats and get told when they run low. The request starts linked to this listing, for {Math.max(1, Number(l.tickets) || 1)} tickets: Track, below.</span>
          {:else}
            <span class="muted small">This listing's event or section is not one the team tracks yet. Track the event on a PC first, then it can be watched here.</span>
          {/if}
        </div>
      {/if}

      <h3 class="section-title">Team in {code}</h3>
      {#each team as t}
        <button class="mate" onclick={() => tell([t.userId])}>
          <span class="avatar">{(t.owner || '?').slice(0, 1).toUpperCase()}</span>
          <span class="grow"><b>{t.owner}{t.tickets ? ` · ${t.tickets} at ` : ' · '}{money(t.price, t.currency)}</b>{#if t.market === 'stubhub'} <MarketChip market="stubhub" />{/if}<span class="muted tiny">Tap to message {t.owner}</span></span>
          <Icon name="send" size={18} />
        </button>
      {:else}
        <p class="muted small pad">Nobody else on the team lists {code}.</p>
      {/each}
    {/if}

    <!-- ================= Listing ================= -->
    {#if tab === 'listing'}
      {#if l && draft}
        {#if step === 'sync'}
          <div class="confirm">
            <b><Icon name="check" size={16} /> Listing saved. Update the linked request too?</b>
            <p class="tiny muted">So it searches for what the listing now holds.</p>
            {#each plan as p (p.id)}
              <div class="req">
                <span class="rnum">#{p.num}</span>
                <div class="checks">
                  {#each p.items as it (it.key)}<label class="check"><input type="checkbox" bind:checked={it.on} /> {it.text}</label>{/each}
                </div>
              </div>
            {/each}
          </div>
        {:else}
          <div class="editor" class:locked={step === 'confirm'}>
            <label class="field"><span>Price a ticket ({l.currency || '—'})</span>
              <input class="input num big-input" type="text" inputmode="decimal" use:decimal bind:value={draft.price} disabled={step === 'confirm'} /></label>
            <div class="line-card"><span>Tickets listed</span>
              {#if step === 'confirm'}<b class="num">{draft.tickets}</b>{:else}<Stepper value={draft.tickets} min={0} onchange={n => (draft.tickets = n)} />{/if}
            </div>
            <div class="seg" role="radiogroup" aria-label="Status">
              {#each STATUSES as st (st.key)}
                <button type="button" role="radio" aria-checked={draft.status === st.key} class:on={draft.status === st.key}
                  disabled={step === 'confirm'} onclick={() => (draft.status = st.key)}>{st.key === 'deactivated' ? 'Off' : st.label}</button>
              {/each}
            </div>
            {#if !priceOk}<p class="small bad-text">Type a price above 0.</p>{/if}
            {#if isSh && step !== 'confirm'}<p class="tiny muted">A StubHub listing: lower its tickets or set it Off when you change it on StubHub. Off, nothing on it can sell twice any more.</p>{/if}
          </div>
          {#if step === 'confirm'}
            <div class="confirm" role="alert">
              <b>Save these changes?</b>
              {#each diffs as d (d.label)}<div class="kv"><span>{d.label}</span><b class="num"><s>{d.from}</s> → {d.to}</b></div>{/each}
              <p class="tiny muted">{isSh ? (shRead ? 'Change it on StubHub too: the next read of your StubHub My listings page on a PC writes StubHub\'s numbers over these.' : 'Change it on StubHub too: until a PC reads your StubHub My listings page, this is all Seat Tracker knows of it.') : 'Only the app\'s copy changes. Change it on viagogo too: the next read of your listings page on a PC writes viagogo\'s numbers over these.'}</p>
            </div>
          {/if}
          <h3 class="section-title">Lots{cov ? ` · ${covLots.reduce((n, x) => n + x.sold + x.listed, 0)} of ${covLots.reduce((n, x) => n + x.sold + x.listed, 0) + noLot} tickets covered` : ''}</h3>
          <div class="box">
            {#each covLots as x (x.lot.id)}
              <button class="line buy" onclick={() => openPurchase(x.lot.id)}>
                <span class="grow lotline"><b>{codeText(x.lot.code, x.lot.p && x.lot.p.section) || 'Lot'} · {x.qty} on this listing</b>
                  <small>{x.sold ? `${x.sold} sold · ` : ''}{x.listed ? `${x.listed} listed · ` : ''}{x.lot.paidEach !== null && x.lot.paidEach !== undefined ? `${money(x.lot.paidEach, x.lot.p.currency)} a ticket` : 'no price'} · {x.email}</small></span>
                <Icon name="chev" size={16} />
              </button>
            {/each}
            {#if noLot}
              <div class="line nolot"><span class="grow lotline"><b>{noLot} with no lot</b><small>{cov.sold ? `${cov.sold} sold` : ''}{cov.sold && cov.listed ? ' · ' : ''}{cov.listed ? `${cov.listed} listed` : ''} · still to buy</small></span></div>
            {:else if !covLots.length}
              <div class="line nolot"><span class="grow lotline"><b>No lot behind it</b><small>Nothing listed or sold here yet</small></span></div>
            {/if}
            <button class="line add-buy" onclick={addLotFor}><Icon name="plus" size={18} /> {covLots.length ? 'Add another lot' : 'Add lot'}</button>
          </div>
          <p class="tiny muted pad">A lot's price is this listing's buy price for its tickets.</p>
          <!-- selling for someone: a lot's mark says whose its tickets are; the listing's covers only what no lot does -->
          {#if noLot || !covLots.length || l.forTag}
            <div class="box whose">
              <WhoseField label={covLots.length ? 'Whose the tickets with no lot are' : 'Whose this listing is'} who={SK.whose.whoOf(l)}
                team={v.team} names={v.namesUsed || []} disabled={busy}
                onpick={w => act(() => setWhose({ kind: 'listing', ids: [l.id], who: w }), w ? `Marked as ${SK.whose.labelOf(w, v.names)}'s: its money leaves your totals${w.user ? `, and ${SK.whose.labelOf(w, v.names)} hears it` : ''}` : 'Marked as yours')} />
              <p class="tiny muted">{l.forTag ? `${l.forTag}: ${l.part ? `${l.part.total - l.part.ownUnits} of ${l.part.total}` : 'its'} tickets, so their money is not yours.` : 'Selling it for a teammate or someone outside the team? Mark it: its money leaves your totals.'}{covLots.length ? ' The mark on a lot comes first: set it on the lot.' : ''}</p>
            </div>
          {/if}

          <!-- StubHub: its sales, read on StubHub's My sales page or typed here; it ends here too -->
          {#if isSh}
            <h3 class="section-title">Sold on StubHub{shSales.length ? ` · ${shSales.reduce((n, s) => n + (Number(s.tickets) || 0), 0)}` : ''}</h3>
            {#each shSales as s (s.id)}
              {@const paid = SK.sales.isPaid(s)}
              <div class="pick shsale" class:rsv-ok={paid}>
                <b>Order {String(s.id).slice(3)} · {plural(s.tickets || 0, 'ticket')}{s.seats ? ` · seats ${s.seats}` : ''}</b>
                <span class="tiny muted">{readOn(s) ? `Read on StubHub ${ago(s.seenAt)}${s.status && !paid ? ` · ${s.status}` : ''}: a new read writes StubHub's amount and date over these, never Paid.` : 'Typed in the app.'}</span>
                <div class="shrow">
                  <label class="field"><span>You get</span><input class="input num" type="text" inputmode="decimal" use:decimal value={s.amount ?? ''} placeholder="—"
                    onchange={e => shField(s, 'amount', e.currentTarget.value)} disabled={busy} /></label>
                  <label class="field"><span>Currency</span><select class="input" value={s.currency} onchange={e => shField(s, 'currency', e.currentTarget.value)} disabled={busy}>
                    {#each P.CURRENCIES as c}<option value={c}>{c}</option>{/each}</select></label>
                  <label class="field"><span>Sold on</span><input class="input" type="date" value={s.soldOn} onchange={e => shField(s, 'soldOn', e.currentTarget.value)} disabled={busy} /></label>
                </div>
                <div class="row2">
                  <label class="check"><input type="checkbox" class="switch" role="switch" checked={paid} onchange={e => shField(s, 'paid', e.currentTarget.checked)} disabled={busy} /> Paid: StubHub's money came</label>
                  <button class="iconx" onclick={() => dropShSale(s)} disabled={busy} aria-label="Delete order {String(s.id).slice(3)}"><Icon name="trash" size={16} /></button>
                </div>
              </div>
            {/each}
            {#if live}
              {#if shSelling}
                <div class="choose">
                  <b>Sold on StubHub</b>
                  <label class="field"><span>StubHub's order number</span><input class="input" bind:value={sh.order} inputmode="numeric" autocomplete="off" /></label>
                  <span class="tiny muted">Which tickets sold?</span>
                  {#each unsoldHere as e (e.ticket.id)}
                    <label class="check"><input type="checkbox" checked={sh.picked.has(e.ticket.id)} onchange={() => toggleSh(e.ticket.id)} /> {seatOf(e.ticket)}{e.ticket.serial ? ` · ${e.ticket.serial}` : ''}</label>
                  {:else}<span class="tiny muted">No unsold ticket of yours is on it: put them on it first (Tickets on it, below).</span>{/each}
                  <div class="shrow">
                    <label class="field"><span>You get (optional)</span><input class="input num" type="text" inputmode="decimal" use:decimal bind:value={sh.amount} /></label>
                    <label class="field"><span>Currency</span><select class="input" bind:value={sh.currency}>{#each P.CURRENCIES as c}<option value={c}>{c}</option>{/each}</select></label>
                    <label class="field"><span>Sold on</span><input class="input" type="date" bind:value={sh.soldOn} /></label>
                  </div>
                  <div class="row2">
                    <button class="btn" onclick={() => (shSelling = false)} disabled={busy}>Cancel</button>
                    <button class="btn primary grow1" onclick={saveShSale} disabled={busy || !sh.order.trim() || !sh.picked.size}>Sold {sh.picked.size || ''}</button>
                  </div>
                </div>
              {:else}
                <div class="box">
                  <button class="line add-buy" onclick={startShSale} disabled={!unsoldHere.length}><Icon name="plus" size={18} /> Sold on StubHub…</button>
                  <button class="line add-buy" onclick={endSh} disabled={busy}><Icon name="close" size={18} /> Taken down on StubHub: end it</button>
                </div>
              {/if}
            {/if}
          {/if}

          <!-- buyers viagogo is checking: marked by hand, confirmed or cancelled here (viagogo's alone) -->
          {#if !isSh && (resHere.length || live)}
            <h3 class="section-title">Reserved{resHere.length ? ` · ${resHere.reduce((n, x) => n + x.r.tickets, 0)}` : ''}</h3>
          {/if}
          {#each isSh ? [] : resHere as x (x.r.id)}
            {@const sel = resPickOf(x)}
            <div class="pick rsv" class:rsv-ok={!!x.r.confirmedAt}>
              <b>{x.r.confirmedAt ? 'Sold' : 'Reserved'} · {plural(x.r.tickets, 'ticket')}{x.r.seats ? ` · seats ${x.r.seats}` : ''}</b>
              <span class="tiny muted">{x.r.confirmedAt ? `Confirmed ${ago(x.r.confirmedAt)}: sold, waiting for its sale on My Sales` : `Since ${ago(x.r.createdAt)}: viagogo is checking the buyer`}{x.noLot ? ` · ${x.noLot} with no lot` : ''}</span>
              {#if x.candidates.length}
                <span class="tiny muted">{x.picked.length ? 'Its tickets:' : 'Which tickets? Until you pick, the first unsold ones on the listing stand for it.'}</span>
                {#each x.candidates as e (e.ticket.id)}
                  <label class="check"><input type="checkbox" checked={sel.has(e.ticket.id)} disabled={busy || (!sel.has(e.ticket.id) && sel.size >= x.r.tickets)}
                    onchange={() => toggleRes(x, e.ticket.id)} /> {seatOf(e.ticket)}{e.ticket.serial ? ` · ${e.ticket.serial}` : ''}</label>
                {/each}
                {#if resPicked[x.r.id]}<button class="btn small" onclick={() => saveResPick(x)} disabled={busy}>Save {sel.size} as its tickets</button>{/if}
              {/if}
              {#if x.r.confirmedAt && x.sales.length === 1}
                <span class="tiny">Its sale #{String(x.sales[0].id).slice(-5)} is read: it holds the tickets, and the reservation joins it by itself.</span>
                <button class="btn small" onclick={() => joinTo(x, x.sales[0])} disabled={busy}>Join it now</button>
              {:else if x.r.confirmedAt && x.sales.length > 1}
                <span class="tiny"><b>Which sale is it?</b> More than one sale of {plural(x.r.tickets, 'ticket')} came on this listing.</span>
                {#each x.sales as s (s.id)}
                  <button class="btn small" onclick={() => joinTo(x, s)} disabled={busy}>Sale #{String(s.id).slice(-5)} · sold {soldDate(s)}{s.seats ? ` · seats ${s.seats}` : ''}</button>
                {/each}
              {/if}
              <div class="row2">
                {#if !x.r.confirmedAt}<button class="btn small primary" onclick={() => confirmRes(x)} disabled={busy}>Confirm</button>{/if}
                <button class="btn small" onclick={() => cancelRes(x)} disabled={busy}>Cancel</button>
              </div>
            </div>
          {/each}
          {#if live && !isSh}
            {#if reserving}
              <div class="choose">
                <b>A buyer reserved tickets</b>
                <span class="tiny muted">viagogo asked you to reserve them while it checks the buyer. Confirm once it says yes; cancel if the sale falls through.</span>
                <div class="line-card"><span>Tickets</span><Stepper value={rq} min={1} max={99} onchange={n => (rq = n)} /></div>
                <label class="field"><span>Seats, if viagogo gave them</span><input class="input" bind:value={rseats} autocomplete="off" placeholder="e.g. 3-4" /></label>
                <div class="row2">
                  <button class="btn" onclick={() => (reserving = false)} disabled={busy}>Cancel</button>
                  <button class="btn primary grow1" onclick={saveReserve} disabled={busy}>Reserve {plural(rq, 'ticket')}</button>
                </div>
              </div>
            {:else}
              <div class="box"><button class="line add-buy" onclick={() => (reserving = true)}><Icon name="plus" size={18} /> A buyer reserved tickets</button></div>
            {/if}
          {/if}

          <!-- the double-sale alarm: sold (or maybe sold) elsewhere, still on this listing -->
          {#each offHere as e (e.key)}
            <div class="alarm">
              <span class="grow lotline"><b>🚨 Take {seatOf(e.ticket)} off this listing</b>
                <small>{SK.ticketAlerts.soldText(e)}: lower the listing on {isSh ? 'StubHub' : 'viagogo'}, then Done</small></span>
              <button class="btn small primary" onclick={() => unlink(e)} disabled={busy}>Done</button>
            </div>
          {/each}
          {#each picks as k (k.sale.id)}
            {@const sel = pickOf(k)}
            {@const want = Math.max(0, (Number(k.sale.tickets) || 0) - k.matched)}
            <div class="pick">
              <b>Sale #{String(k.sale.id).slice(-5)} took {want}{k.sale.seats ? ` · seats ${k.sale.seats}` : ''}: which?</b>
              <span class="tiny muted">Until you pick, the first tickets on the listing count as sold.</span>
              {#each k.candidates as e (e.ticket.id)}
                <label class="check"><input type="checkbox" checked={sel.has(e.ticket.id)} onchange={() => togglePick(k, e.ticket.id)} />
                  {seatOf(e.ticket)}{e.ticket.serial ? ` · ${e.ticket.serial}` : ''}</label>
              {/each}
              <button class="btn small primary" onclick={() => savePick(k)} disabled={busy || sel.size !== want}>{sel.size === want ? `These ${want}` : `Pick ${want}`}</button>
            </div>
          {/each}

          <h3 class="section-title">Tickets on it{linked.length ? ` · ${linked.length}` : ''}{live && room !== Infinity ? ` · room for ${room}` : ''}</h3>
          <div class="box">
            {#each linked as e (e.ticket.id)}
              <div class="line">
                <button class="grow lotline linkish" onclick={() => openPurchase(e.lotId)}><b>{seatOf(e.ticket)}{e.ticket.serial ? ` · ${e.ticket.serial}` : ''}</b>
                  <small>{tState(e)}{Number(e.ticket.price) > 0 ? ` · ${money(e.ticket.price, e.ticket.currency)}` : ''}{e.ticket.filePath ? ' · PDF' : ''}</small></button>
                <button class="iconx" onclick={() => unlink(e)} disabled={busy} aria-label="Take {seatOf(e.ticket)} off this listing"><Icon name="close" size={16} /></button>
              </div>
            {/each}
            {#if !choosing}
              <button class="line add-buy" onclick={() => { choosing = true; chosenT = new Set(); }} disabled={!candidates.length}>
                <Icon name="plus" size={18} /> {candidates.length ? 'Choose tickets' : linked.length ? 'No other tickets of yours for this event' : 'No tickets of yours for this event: New Lot from their PDF'}</button>
            {/if}
          </div>
          {#if choosing}
            <div class="choose">
              {#each candidates as c (c.e.ticket.id)}
                <label class="check" class:dim={!!c.on}>
                  <input type="checkbox" checked={chosenT.has(c.e.ticket.id)} disabled={!!c.on || (!chosenT.has(c.e.ticket.id) && live && chosenT.size >= room)}
                    onchange={() => toggleT(c.e.ticket.id)} />
                  {seatOf(c.e.ticket)}{c.e.ticket.serial ? ` · ${c.e.ticket.serial}` : ''} · {codeText(c.lot.code, c.lot.p && c.lot.p.section) || 'lot'}{c.on ? ` · on #${String(c.on.id).slice(-5)}` : ''}
                </label>
              {/each}
              {#if live && room !== Infinity}<p class="tiny muted">The listing holds {l.tickets}: room for {room} more unsold ticket{room === 1 ? '' : 's'}.</p>{/if}
              <div class="row2">
                <button class="btn" onclick={() => (choosing = false)} disabled={busy}>Cancel</button>
                <button class="btn primary grow1" onclick={saveChosen} disabled={busy || !chosenT.size}>Put {chosenT.size || ''} on it</button>
              </div>
            </div>
          {/if}

          <div class="box">
            {#if !isSh || l.payout !== null}<div class="kv row"><span>You'll get</span><b class="num">{money(l.payout, l.currency)}{l.tickets ? ` · ${money(l.payout / l.tickets, l.currency)} a ticket` : ''}</b></div>{/if}
            <div class="kv row"><span>Listing</span><b class="num">{isSh ? `StubHub ${String(l.id).slice(3)}` : l.id}</b></div>
          </div>
          <p class="tiny muted pad">{isSh ? (shRead ? `Read on StubHub ${ago(l.seenAt)} (${l.seenBy}).` : `Typed in the app ${ago(l.seenAt)}: change it here when you change it there, or open your StubHub My listings page on a PC to read it.`) : `Read on viagogo ${ago(l.seenAt)}.`}</p>
        {/if}
      {:else if r && r.listing}
        <div class="empty-card">
          <b>Listing {r.listing} is linked</b>
          <span class="muted small">Its price and tickets show once a PC reads your viagogo listings page. A wrong number can be changed under Details.</span>
        </div>
      {:else if r}
        <div class="empty-card">
          <b>Not listed on viagogo yet</b>
          <span class="muted small">Paste the listing ID or link once you list it. Price, tickets and profit then show here.</span>
          <input class="input" bind:value={linkInput} inputmode="text" placeholder="Listing ID or viagogo link" />
        </div>
      {/if}
    {/if}

    <!-- ================= Money ================= -->
    {#if tab === 'money'}
      <div class="totals">
        <div class="tot">
          <span>Spent</span>
          <b class="num">{Number.isFinite(costL) && count ? lek(costL * count) : '—'}</b>
          <small class="num">{buy && count ? `${count} × ${money(buy.amount, buy.currency)}${buy.currency !== P.BASE && Number(buy.lek) > 0 ? ' (lots\' Spent)' : ''}` : 'no buy price'}</small>
        </div>
        <div class="tot">
          <span>You'll get</span>
          <b class="num">{mon ? lek(mon.payoutL * mon.tickets) : '—'}</b>
          <small class="num">{l ? money(l.payout, l.currency) : 'not listed'}</small>
        </div>
        <div class="tot {mon ? (mon.total >= 0 ? 'good' : 'loss') : ''}">
          <span>Profit</span>
          <b class="num">{mon ? lek(mon.total, true) : '—'}</b>
          <small>{mon ? winText(mon.winRate) : 'list to see'}</small>
        </div>
      </div>

      <div class="two">
        <label class="field"><span>Cost a ticket, fees in</span>
          <input class="input num" type="text" inputmode="decimal" use:decimal value={typedBuy} placeholder={buy ? String(buy.amount) : '—'}
            onchange={e => setBuy(e.currentTarget.value, buyCurrency)} /></label>
        <label class="field"><span>Currency</span>
          <select class="input" value={buyCurrency} onchange={e => setBuy(typedBuy, e.currentTarget.value)}>
            {#each P.CURRENCIES as c}<option value={c}>{c}</option>{/each}
          </select></label>
      </div>
      <p class="tiny muted pad">{#if buy && buy.fromLots}Uses {buy.source}: {money(buy.amount, buy.currency)} a ticket.{Number(typedBuy) > 0 ? ' Your typed price counts only for tickets no lot covers.' : ''}{:else}{Number(typedBuy) > 0 ? 'Typed by you.' : buy ? `Empty uses the ${buy.source}: ${money(buy.amount, buy.currency)}.` : 'Type what one ticket cost to see the profit and the multiplier, also for an event nobody tracks.'}{/if}{l && r ? ' One price for the request and its listing.' : ''}</p>

      <label class="field"><span>Minimum profit a ticket (L)</span>
        <input class="input num" type="text" inputmode="decimal" use:decimal value={mp && mp.typed !== null ? mp.typed : ''} placeholder={minPlaceholder}
          disabled={busy || !!(mp && mp.locked)} onchange={e => setMin(e.currentTarget.value)} /></label>
      <p class="tiny pad {mp && mp.below ? 'bad' : 'muted'}">{minNote}{mp && !mp.locked ? ' Only you see it.' : ''}</p>

      <h3 class="section-title">Calculator</h3>
      <div class="calc">
        <label class="ask"><span>Ask a ticket ({sellCurrency})</span>
          <input class="input num" type="text" inputmode="decimal" use:decimal placeholder="0" value={askShown} oninput={e => (ask = e.currentTarget.value)} /></label>
        <div class="muted tiny meta"><span>{count || 1} tickets · viagogo pays {Math.round(keep * 1000) / 10}%</span><span>{v && v.fx && v.fx.day ? `rates of ${v.fx.day}${v.fx.ratesAt ? ` · ${v.fx.source ? v.fx.source + ' ' : ''}${P.fxStamp(v.fx.ratesAt)}` : ''}` : 'rates of today'}</span></div>
        <div class="res">
          <div><span class="muted tiny">You get a ticket</span><b class="num">{q && q.payoutL ? lek(q.payoutL) : '—'}</b></div>
          <div><span class="muted tiny">Profit a ticket</span><b class="num {q && q.perTicket >= 0 ? 'ok' : 'bad'}">{q && Number.isFinite(q.perTicket) ? lek(q.perTicket, true) : '—'}</b></div>
          <div><span class="muted tiny">All {count || 1}</span><b class="num {q && q.total >= 0 ? 'ok' : 'bad'}">{q && Number.isFinite(q.total) ? `${lek(q.total, true)} ${win(q.winRate)}` : '—'}</b></div>
        </div>
      </div>
      {#if targets.length}
        <div class="targets">
          <div class="th muted tiny"><span>Win</span><span>Ask a ticket</span><span>Profit a ticket</span></div>
          {#each targets as tg (tg.w)}
            <button class:on={Number(askShown) === tg.price} onclick={() => (ask = String(tg.price))}>
              <b class="w">x{tg.w}</b><b class="num">{money(tg.price, sellCurrency)}</b><span class="num ok">{lek(tg.profit, true)}</span>
            </button>
          {/each}
        </div>
        <p class="tiny muted pad">Break-even {money(breakEven, sellCurrency)}. Tap a row to try that price.</p>
      {:else}
        <p class="muted small pad">A buy price gives what to ask for x1.5, x2, x2.5 and x3.</p>
      {/if}
    {/if}

    <!-- ================= Details ================= -->
    {#if tab === 'details'}
      <div class="fields">
        {#if r}
          <label class="field"><span>Client</span><input class="input" value={r.client} onchange={e => field('client', e.currentTarget.value)} placeholder="—" /></label>
          <label class="field"><span>viagogo listing ID</span><input class="input" value={r.listing} inputmode="numeric" onchange={e => field('listing', e.currentTarget.value)} placeholder="—" /></label>
        {/if}
      </div>
      <div class="box">
        <div class="kv row"><span>Event</span><b>{ev ? `[${ev.num}] ${ev.info.name}` : (l && l.title) || '—'}</b></div>
        <div class="kv row"><span>Section</span><b>{r ? r.sectorName : l ? l.sectorName || secText(l.section) : '—'}</b></div>
        <div class="kv row"><span>Request</span><b>{r ? `#${r.num}${r.client ? ' · ' + r.client : ''}` : 'none'}</b></div>
        {#if l}<div class="kv row"><span>Listing</span><b class="num">{l.id}</b></div>{/if}
      </div>
    {/if}

    {#snippet footer()}
      {@render actions()}
      <!-- always last, at the right edge: the same size as the delete button -->
      <button class="btn close" onclick={() => router.closeSheet()} aria-label="Close"><Icon name="down" size={18} /></button>
    {/snippet}
  </Sheet>
{/if}

<!-- what the footer offers on each tab; the close button follows it -->
{#snippet actions()}
  {#if tab === 'listing' && l && step === 'confirm'}
    <button class="btn" disabled={busy} onclick={() => (step = 'edit')}>Back</button>
    <button class="btn primary block" disabled={busy} onclick={saveListing}>{busy ? 'Saving…' : 'Confirm and save'}</button>
  {:else if tab === 'listing' && l && step === 'sync'}
    <button class="btn" disabled={busy} onclick={() => { step = 'edit'; store.toast('Request left as it was'); }}>Skip</button>
    <button class="btn primary block" disabled={busy || !plan.some(p => p.items.some(i => i.on))} onclick={syncRequests}>{busy ? 'Updating…' : 'Update request'}</button>
  {:else if tab === 'listing' && l}
    <button class="btn danger" onclick={delListing} aria-label="Delete listing"><Icon name="trash" size={18} /></button>
    <button class="btn primary block" disabled={!priceOk || !diffs.length} onclick={() => (step = 'confirm')}>{diffs.length ? 'Save listing…' : 'Change price, tickets or status'}</button>
  {:else if tab === 'listing' && r && !r.listing}
    <button class="btn primary block" disabled={busy || !linkInput.trim()} onclick={linkListing}>Link listing</button>
  {:else if r}
    <button class="btn danger" onclick={del} aria-label="Delete request"><Icon name="trash" size={18} /></button>
    <button class="btn {r.done ? '' : 'good'} block" disabled={busy} onclick={toggleDone}><Icon name="check" size={18} /> {r.done ? 'Reopen' : 'Mark done'}</button>
  {:else if canTrack}
    <button class="btn primary block" disabled={busy} onclick={track}>Track {code} ×{Math.max(1, Number(l.tickets) || 1)}</button>
  {/if}
{/snippet}

<style>
  .hd { display: grid; gap: 2px; }
  .id { display: flex; align-items: baseline; gap: 8px; }
  .no { font-size: 15px; font-weight: 650; color: var(--muted); }
  .code { font-size: 24px; font-weight: 750; letter-spacing: -.02em; }
  .qty { font-size: 17px; font-weight: 600; }
  .id .pill { align-self: center; }
  .to-sector {
    align-self: center; margin-left: auto; display: inline-flex; align-items: center; gap: 6px;
    min-height: 36px; padding: 0 12px; border: 0; border-radius: 99px; cursor: pointer;
    background: var(--accent-soft); color: var(--accent); font: inherit; font-size: 14px; font-weight: 650;
  }
  .to-sector:active { filter: brightness(.95); transform: scale(.97); }
  .ev { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  .links { display: flex; gap: 6px; margin-top: 10px; }
  .link {
    flex: 1 1 0; min-width: 0; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    min-height: 44px; padding: 0 8px; border: 0; border-radius: 12px; cursor: pointer;
    background: var(--accent-soft); color: var(--accent); font: inherit; font-size: 14px; font-weight: 650;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .link :global(svg) { flex: none; }
  .link:active { filter: brightness(.95); transform: scale(.98); }

  .sum { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin-top: 10px; border-radius: 16px; background: var(--panel); border: 1px solid var(--line); overflow: hidden; }
  .cell { display: flex; flex-direction: column; gap: 3px; min-width: 0; padding: 11px 10px; border: 0; background: none; color: inherit; font: inherit; text-align: left; }
  .cell + .cell { border-left: 1px solid var(--line); }
  .cell .k { font-size: 11px; font-weight: 650; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }
  .cell .big { font-size: 17px; font-weight: 750; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .cell .s { font-size: 12px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .cell .s.accent, .cell .s.plus { color: var(--accent); font-weight: 600; }
  .cell.add { cursor: pointer; }
  .cell.seat { padding-left: 14px; box-shadow: inset 4px 0 0 var(--s-none); }
  .cell.seat.ok { box-shadow: inset 4px 0 0 var(--s-ok); }
  .cell.seat.low { box-shadow: inset 4px 0 0 var(--s-low); }
  .cell.seat.bad { box-shadow: inset 4px 0 0 var(--s-bad); }
  .cell.seat.bought { box-shadow: inset 4px 0 0 var(--s-bought); }
  .big.ok { color: var(--ok); } .big.low { color: var(--low); } .big.bad { color: var(--bad); } .big.none { color: var(--muted); } .big.bought { color: var(--bought); }

  .tabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin-top: 10px; padding: 3px; border-radius: 11px; background: var(--softer); }
  .tabs button { min-height: 36px; border: 0; border-radius: 9px; background: none; font: inherit; font-size: 14px; font-weight: 600; color: var(--muted); cursor: pointer; transition: background .2s, color .2s; }
  .tabs button.on { background: var(--panel); color: var(--ink); box-shadow: inset 0 0 0 1px var(--line); }

  .status { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; padding: 12px 14px; border-radius: var(--r-card); background: var(--panel); border: 1px solid var(--line); }
  .strong { font-weight: 650; }
  .box { background: var(--panel); border: 1px solid var(--line); border-radius: var(--r-card); padding: 0 14px; margin-top: 12px; }
  .line { display: flex; align-items: center; justify-content: space-between; min-height: 52px; gap: 12px; }
  .line + .line { border-top: 1px solid var(--line); }
  .line input[type=checkbox] { width: 24px; height: 24px; accent-color: var(--accent); }
  /* the Bought switch: a track and a knob, violet when on */
  .line input.switch {
    appearance: none; -webkit-appearance: none; position: relative; flex: none; margin: 0;
    width: 50px; height: 30px; border-radius: 99px; background: var(--s-none); cursor: pointer; transition: background .2s;
  }
  .line input.switch::after {
    content: ''; position: absolute; top: 3px; left: 3px; width: 24px; height: 24px; border-radius: 50%;
    background: #fff; transition: transform .2s;
  }
  .line input.switch:checked { background: var(--s-bought); }
  .line input.switch:checked::after { transform: translateX(20px); }
  .line input.switch:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .line input.switch:disabled { opacity: .6; }
  .input.mini { width: 84px; min-height: 40px; padding: 6px 10px; text-align: right; }
  .kv { display: flex; justify-content: space-between; gap: 12px; font-size: 14px; }
  .kv span { color: var(--muted); }
  .kv.row { padding: 11px 0; font-size: 15px; }
  .kv.row + .kv.row { border-top: 1px solid var(--line); }
  .kv b { text-align: right; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pad { margin: 8px 4px 0; }

  .empty-card { display: grid; gap: 10px; padding: 16px; border-radius: 12px; border: 1.5px dashed var(--line); }
  .mate {
    display: flex; align-items: center; gap: 12px; width: 100%; min-height: 56px; margin-bottom: 8px; padding: 8px 14px;
    border: 0; border-radius: 12px; background: var(--soft); color: var(--accent); font: inherit; text-align: left; cursor: pointer;
  }
  .mate .grow { flex: 1; min-width: 0; display: grid; gap: 1px; color: var(--ink); }
  .mate b { font-weight: 650; }
  .avatar { width: 32px; height: 32px; border-radius: 50%; background: var(--softer); color: var(--ink); display: grid; place-items: center; font-size: 13px; font-weight: 700; flex: none; }

  .editor { display: grid; gap: 12px; }
  .editor.locked { opacity: .55; }
  .big-input { font-size: 18px; font-weight: 650; }
  .line-card { display: flex; align-items: center; justify-content: space-between; padding: 6px 6px 6px 14px; border-radius: var(--r-card); background: var(--panel); border: 1px solid var(--line); }
  .line-card b { font-size: 18px; padding-right: 10px; }
  .seg { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); padding: 3px; border-radius: 11px; background: var(--softer); }
  .seg button { min-height: 36px; padding: 0 4px; border: 0; border-radius: 9px; background: none; font: inherit; font-weight: 600; font-size: 13.5px; color: var(--muted); cursor: pointer; }
  .seg button.on { background: var(--panel); color: var(--ink); box-shadow: inset 0 0 0 1px var(--line); }
  .bad-text { color: var(--bad); margin: 0; }
  .confirm { display: grid; gap: 8px; padding: 14px; margin-top: 12px; border-radius: 12px; background: var(--accent-soft); }
  .confirm s { color: var(--muted); font-weight: 500; }
  .confirm p { margin: 0; }
  .req { display: flex; gap: 10px; align-items: flex-start; padding-top: 4px; }
  .rnum { font-weight: 750; min-width: 34px; }
  .checks { display: grid; gap: 8px; }
  .check { display: flex; align-items: center; gap: 10px; font-size: 15px; }
  .check input { width: 22px; height: 22px; accent-color: var(--accent); margin: 0; }

  /* the totals: one strip, its cells split by lines */
  .totals { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin-bottom: 12px; background: var(--panel); border: 1px solid var(--line); border-radius: var(--r-card); overflow: hidden; }
  .tot { display: grid; gap: 2px; padding: 12px 10px; min-width: 0; align-content: start; box-shadow: -1px 0 0 var(--line); }
  .tot span { font-size: 12px; color: var(--muted); }
  .tot b { font-size: 16px; font-weight: 750; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .tot small { font-size: 11px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .tot.good { background: var(--okbg); } .tot.good span, .tot.good b, .tot.good small { color: var(--ok); }
  .tot.loss { background: var(--badbg); } .tot.loss span, .tot.loss b, .tot.loss small { color: var(--bad); }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }

  .calc { display: grid; gap: 10px; padding: 14px; border-radius: var(--r-card); background: var(--panel); border: 1px solid var(--line); }
  .ask { display: flex; align-items: center; gap: 10px; font-size: 15px; }
  .ask span { flex: 1; }
  .ask .input { width: 130px; text-align: right; font-size: 18px; font-weight: 650; }
  .meta { display: flex; justify-content: space-between; gap: 8px; }
  .res { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; padding-top: 10px; border-top: 1px solid var(--line); }
  .res div { display: grid; gap: 2px; min-width: 0; }
  .res b { font-size: 15px; font-weight: 700; }
  .ok { color: var(--ok); } .bad { color: var(--bad); }
  .targets { margin-top: 10px; border-radius: var(--r-card); background: var(--panel); border: 1px solid var(--line); overflow: hidden; }
  .targets .th, .targets button { display: grid; grid-template-columns: 52px minmax(0, 1fr) minmax(0, 1fr); gap: 8px; align-items: center; padding: 0 14px; }
  .targets .th { padding-top: 10px; padding-bottom: 6px; }
  .targets .th span:last-child, .targets button span { text-align: right; }
  .targets button { width: 100%; min-height: 48px; border: 0; border-top: 1px solid var(--line); background: none; color: var(--ink); font: inherit; font-size: 15px; text-align: left; cursor: pointer; }
  .targets button.on { background: var(--accent-soft); }
  .targets .w { color: var(--accent); font-weight: 750; }
  .targets span.ok { font-weight: 600; }

  /* at the right edge even when the tab offers nothing else */
  .close { flex: none; margin-left: auto; }

  .buy, .add-buy { width: 100%; border: 0; background: none; font: inherit; color: var(--ink); text-align: left; cursor: pointer; }
  .buy .who { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .add-buy { justify-content: flex-start; gap: 8px; color: var(--accent); font-weight: 650; }

  .fields { display: grid; gap: 12px; }
  .fields:empty { display: none; }
  .cats-line { flex-wrap: wrap; align-items: flex-start; padding-top: 10px; padding-bottom: 10px; }
  .cats-line > span { display: grid; }
  .cats-line small { font-size: 11px; color: var(--muted); font-weight: 500; }
  .cats { display: flex; flex-wrap: wrap; gap: 6px; justify-content: flex-end; flex: 1; }
  .cat { display: inline-flex; align-items: center; gap: 6px; min-height: 34px; padding: 0 12px; border-radius: 99px; border: 1.5px solid var(--line); background: var(--panel); color: var(--ink); font-weight: 600; font-size: 13px; cursor: pointer; }
  .cat i { width: 10px; height: 10px; border-radius: 50%; }
  .cat.on { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); }
  .lotline { display: grid; min-width: 0; text-align: left; }
  .lotline small { font-size: 12px; color: var(--muted); font-weight: 500; }
  .nolot b { color: var(--low); }   /* text: the readable amber, not the stripe one */
  .box.whose { padding: 10px 14px 12px; }
  .box.whose p { margin: 6px 0 0; }
  .linkish { border: 0; background: none; padding: 0; cursor: pointer; font: inherit; text-align: left; }
  .lotline.linkish { flex: 1; color: inherit; }
  .iconx { flex: none; width: 36px; height: 36px; display: grid; place-items: center; border: 0; border-radius: 10px; background: none; color: var(--muted); cursor: pointer; }
  .alarm { display: flex; align-items: center; gap: 10px; margin-top: 12px; padding: 10px 12px; border-radius: 12px; background: var(--badbg); }
  .alarm b { color: var(--bad); }
  .pick, .choose { display: grid; gap: 8px; margin-top: 12px; padding: 12px; border-radius: 12px; background: var(--accent-soft); }
  .pick.rsv { background: var(--boughtbg); }
  .pick.rsv.rsv-ok { background: var(--okbg); }
  .pick.rsv .row2 .btn { flex: 1; }
  .check.dim { opacity: .5; }
  .row2 { display: flex; gap: 8px; }
  .pick.shsale { background: var(--soft); }
  .pick.shsale.rsv-ok { background: var(--okbg); }
  .shsale .row2 { align-items: center; justify-content: space-between; }
  .shrow { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .shrow .field { margin: 0; min-width: 0; }
  .shrow .field:last-child { grid-column: 1 / -1; }
  .shrow .input { width: 100%; min-width: 0; box-sizing: border-box; }
  .grow1 { flex: 1; }
</style>
