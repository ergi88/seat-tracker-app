<script>
  /* One lot of the inventory: tickets you bought for an event, with which
   * account and at what price, and where they went: on which viagogo
   * listings (a lot can be split over several) and, for a sale with no
   * listing, on which sale. A listing's sales come off its lots on their own.
   *
   * Opened from Inventory with no event, it asks for one first: a tracked
   * event, or a viagogo event you list or sold on. Opened from a listing
   * (Add lot on "To buy" or on an uploaded listing) it comes filled in.
   *
   * An existing lot opens read-only: what it is, where its tickets went
   * (listings, sales, sold outside viagogo, each opening its own sheet),
   * the money, and two actions: Sell (sold outside viagogo, or a viagogo
   * sale with no lot) and Edit, which shows the form. A new lot opens on
   * the form.
   *
   * The lot's seats are a note; each sale that came off the lot gets one
   * too (which of its seats went). Tickets sold outside viagogo are typed
   * here and count as sold.
   *
   * A lot of tickets lists its tickets instead, each with its status
   * (core/stages.js) and its PDF: view, share, save, replace; Save all PDFs
   * saves every ticket of the lot as one PDF file. Tick some to
   * put them on a listing, mark them sold in a sale, or sold outside
   * viagogo. Tap one for its details, where its status can also be set by
   * hand (it holds until the facts change) and how it comes (a PDF, or a
   * mobile transfer with Came). ticketId opens on that ticket.
   *
   * A new lot made here (no PDF yet) has its tickets at once, each waiting
   * for its PDF or its transfer; Upload PDF then fills them in, all or some.
   * Its boxes fill each other (lib/tickets.js): one seat in Seats becomes
   * the run of its tickets ("20" for 5: "20-24", kept up with Tickets until
   * you edit it), a run typed sets Tickets (until you set it), the line
   * under Seats says what each ticket gets, and the Sector picks its one
   * open request (until you pick one). A seat saved on a ticket offers to
   * fill the blank seats right after it (Fill the rest). One order number
   * covers the whole lot: tickets from two orders are two lots.
   * Edit can add or drop tickets (only ones with nothing on them). A lot
   * still counted (from before) can get its PDF (Upload PDF) or its tickets
   * now (Make tickets); a frozen one (from before tickets) only shows, and
   * can be deleted.
   *
   * Its money, apart (2026-12-24): Face value (one ticket, one for the lot)
   * and Paid (what the order came to, fees in), in its currency: the fees
   * and what a ticket cost are worked out (SK.profit.lotMoney). Spent (L) is
   * what the bank charged for the lot, in lek: auto, the total paid at the
   * rate of the day it was bought, until you type the real charge (in the
   * form, or straight on the lot's Spent line, frozen lots too), which beats
   * any rate. A sale outside viagogo keeps what it brought in lek the same
   * way (Received). */
  import { decimal } from '../lib/decimal.js';
  import Sheet from '../ui/Sheet.svelte';
  import Stepper from '../ui/Stepper.svelte';
  import Icon from '../ui/Icon.svelte';
  import SpentField from '../ui/SpentField.svelte';
  import PaidField from '../ui/PaidField.svelte';
  import ExpectField from '../ui/ExpectField.svelte';
  import ReviewCard from '../ui/ReviewCard.svelte';
  import StatusPill from '../ui/StatusPill.svelte';
  import StatusCounts from '../ui/StatusCounts.svelte';
  import EventPicker from '../ui/EventPicker.svelte';
  import SellerField from '../ui/SellerField.svelte';
  import WhoseField from '../ui/WhoseField.svelte';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { savePurchase, saveLotSpent, deletePurchase, saveAccount, linkTickets, unlinkTicket, setTicketSale, updateTicket, replaceTicketPdf, deleteTicket, setTicketPin,
    makeTickets, setLotSize, setTicketDelivery, setReceived, addStubhubListing, saveShare, dropShare, sellSharedElsewhere, unsellSharedElsewhere, setWhose, saveLotExpect } from '../lib/actions.js';
  import ShareCard from '../ui/ShareCard.svelte';
  import { isReceived, blankTickets, noteSeats, seatRun, restSeats } from '../lib/tickets.js';
  import { viewTicket, downloadTicket, downloadLotPdf, shareTicket, bytesOf } from '../lib/ticketfile.js';
  import { splitPages } from '../lib/ticketpdf.js';
  import { buysOf, autoSpentOf, lekOn } from '../lib/model.js';
  import { assignedOf, placedOf, expectLocked } from '../lib/lots.js';
  import { lotReview } from '../lib/reviews.js';
  import { transferable, offerOn } from '../lib/transfers.js';
  import { money, lek, plural, fromToday, eventDate, soldDate, saleRefs, secText, secTitle, codeText } from '../lib/fmt.js';
  import { href } from '../lib/router.svelte.js';

  let { id = null, eventKey = null, vgEventId = null, requestId = null, listingId = null, saleId = null, ticketId = null } = $props();
  const P = SK.profit;
  const v = $derived(store.view);
  const inv = $derived(v ? v.inventory : null);
  /* yours, or a teammate's whose tickets they share with you (partner: only
   * the shared tickets, and only what a partner may do to them) */
  const p = $derived(id && v ? v.purchases.find(x => x.id === id) || (v.sharedPurchases || []).find(x => x.id === id) || null : null);
  const partner = $derived(!!(p && p.partner));
  const listing0 = $derived(listingId && v ? v.listings.find(l => l.id === listingId) || null : null);
  const sale0 = $derived(saleId && v ? v.sales.find(s => s.id === saleId) || null : null);

  /* the event: the lot's, the one asked for, the listing's or sale's, else picked here */
  let picked = $state(null);
  /* a viagogo event a tracked one is sold on counts as that one (lib/lots.js) */
  const keyOf = x => (inv ? inv.keyOf(x) : x.eventKey || null);
  const gkey = $derived(!inv ? null : p ? keyOf(p) : eventKey ? eventKey : vgEventId ? keyOf({ vgEventId }) : listing0 ? keyOf(listing0) : sale0 ? keyOf(sale0) : picked);
  const ev = $derived(v && gkey ? v.events.find(e => e.key === gkey) || null : null);
  const g = $derived(inv && gkey ? inv.byKey[gkey] || null : null);
  const evName = $derived(ev ? ev.info.name : g ? g.name : p ? p.eventTitle : '');
  const vgId = $derived(!ev && gkey && gkey.startsWith('vg:') ? gkey.slice(3) : '');

  /* events to pick from (ui/EventPicker.svelte: every event to come, past ones
   * on asking, + New event), and the viagogo ones you list or sold on that
   * nobody made an event of */
  const vgGroups = $derived(!inv ? [] : Object.values(inv.byKey).filter(x => !x.tracked && x.key.startsWith('vg:'))
    .map(x => ({ key: x.key, name: x.name, time: x.time, past: x.past })));

  const rows = $derived(!v || !gkey ? [] : ev ? ev.buys.rows
    : buysOf(v.accounts, v.purchases.map(x => Object.assign({}, x, { eventKey: keyOf(x) })), gkey, null).rows);
  const limit = $derived(ev ? ev.buys.limit : null);
  const requests = $derived(v && ev ? v.requests.filter(r => r.eventKey === ev.key && (!r.done || (f && r.id === f.requestId))) : []);

  let f = $state(null);
  /* a saved lot opens read-only; Edit shows the form */
  let editing = $state(!id);
  const fromP = x => ({ accountId: x.accountId, qty: x.qty, sectorId: x.sectorId || '', section: x.section || '', requestId: x.requestId || '', price: x.price ?? '',
    /* Paid: empty while the lot has no fees (it stands as face value × tickets) */
    paid: Number(x.fees) > 0 && P.paidOf(x) !== null ? String(P.paidOf(x)) : '',
    currency: x.currency, boughtOn: x.boughtOn, boughtFrom: x.boughtFrom || '', orderRef: x.orderRef, notes: x.notes, assigned: assignedOf(x),
    spentAll: x.spentAuto === false ? x.spentAll : null, spentAuto: x.spentAuto !== false });
  function startEdit() { f = fromP(p); priceAuto = false; allSales = false; editing = true; }
  $effect(() => {
    if (f || !v || !gkey || (!ev && !g)) return;
    if (p) { f = fromP(p); return; }
    const r = requestId ? v.requests.find(x => x.id === requestId) : null;
    requestPicked = !!r;
    qtyTyped = !!(listing0 || sale0);
    f = {
      accountId: ev && ev.buys.next ? ev.buys.next.account.id : (rows[0] ? rows[0].account.id : ''),
      qty: r ? Math.max(1, Number(r.qty) - (r.purchased || 0)) : 1,
      sectorId: r ? String(r.sec) : '',
      section: '',
      requestId: r ? r.id : '',
      price: r && r.buy ? r.buy.amount : '',
      paid: '',
      currency: (r && r.buy && r.buy.currency) || (ev ? ev.priceCurrency : 'ALL'),
      boughtOn: new Date().toISOString().slice(0, 10), orderRef: '', notes: '',
      /* Bought on: the event's ticket site, else where you bought last */
      boughtFrom: SK.events.sellerDefault(ev, v.lastSeller),
      assigned: { listings: {}, sales: {}, seats: '', notes: {}, other: [] },
      spentAll: null, spentAuto: true,
      /* what you expect the whole lot to pay out (lot review, LR1) */
      expectPayout: '',
      /* its tickets are made with the lot, each waiting for this */
      delivery: 'pdf'
    };
    /* from a listing or a sale with no lot: its tickets, its section, its buy price */
    const from = listing0 || sale0;
    if (from) {
      const e = inv.toBuy.find(x => x.key === (listing0 ? 'l:' + listing0.id : 's:' + sale0.id));
      const n = e ? e.qty : Number(from.tickets) || 1;
      f.qty = Math.max(1, n);
      f.sectorId = ev && from.sectorId ? String(from.sectorId) : '';
      f.section = from.section || '';
      if (from.buy && from.buy.amount > 0) { f.price = from.buy.amount; f.currency = from.buy.currency || f.currency; }
      if (listing0) f.assigned.listings[listing0.id] = f.qty;
      else f.assigned.sales[sale0.id] = f.qty;
    }
    if (f.price === '' && f.sectorId) {
      const pr = priceOfSector(f.sectorId);
      if (pr) { f.price = pr.amount; f.currency = pr.currency; }
    }
  });

  /* The price follows the sector (the event's price list, else the site's,
   * else what you last paid there) until you type one yourself. */
  let priceAuto = $state(true);
  const priceOfSector = sid => (ev && sid ? (ev.sectors.find(s => s.id === String(sid)) || {}).price || null : null);
  const autoPrice = $derived(f ? priceOfSector(f.sectorId) : null);
  const SOURCE = { list: 'from the price list', site: "the site's price", paid: 'what you paid last time' };
  function fillPrice() {
    if (!priceAuto && f.price !== '') return;
    const pr = priceOfSector(f.sectorId);
    if (pr) { f.price = pr.amount; f.currency = pr.currency; priceAuto = true; }
  }
  function pickSector(sid) { f.sectorId = sid; fillPrice(); autoRequest(); }
  const typedPrice = val => { f.price = val; priceAuto = val === ''; };

  /* picking a request brings its sector and price along */
  function pickRequest(rid) {
    requestPicked = true;
    takeRequest(rid);
  }
  function takeRequest(rid) {
    f.requestId = rid;
    const r = requests.find(x => x.id === rid);
    if (!r) return;
    f.sectorId = String(r.sec);
    if ((priceAuto || f.price === '') && r.buy) { f.price = r.buy.amount; f.currency = r.buy.currency || f.currency; priceAuto = true; }
    else fillPrice();
  }

  /* ---- autofill, a new lot: what its boxes work out from each other ---- */
  let requestPicked = $state(false);         // a request picked by hand (or the lot opened from one)
  let qtyTyped = $state(false);              // Tickets set by hand (or by the listing or sale it came from)
  let seatsRun = $state(null);               // Seats rewritten as a run: { row, start }, until you edit it
  /* the sector picks its one open request */
  function autoRequest() {
    if (p || requestPicked) return;
    const here = f.sectorId ? requests.filter(r => String(r.sec) === String(f.sectorId) && !r.done && !r.bought) : [];
    if (here.length === 1) takeRequest(here[0].id);
    else f.requestId = '';
  }
  const runBase = () => (seatsRun ? `${seatsRun.row ? `row ${seatsRun.row}, ` : ''}${seatsRun.start}` : noteSeats(f.assigned.seats).length === 1 ? f.assigned.seats : null);
  /* Seats as a run of n from its one seat ("20" for 5: "20-24") */
  function runSeats(n) {
    const base = runBase();
    if (base === null) return false;
    const r = seatRun(base, n);
    if (r) { f.assigned.seats = r.text; seatsRun = { row: r.row, start: r.start }; }
    else if (seatsRun) f.assigned.seats = base;
    return !!r;
  }
  function setQty(n) {
    f.qty = n;
    if (p) return;
    qtyTyped = true;
    runSeats(n);
  }
  function typeSeats(val) { f.assigned.seats = val; seatsRun = null; }
  /* Seats left: one seat becomes the run; a run of another size sets Tickets */
  function seatsDone() {
    if (p) return;
    if (runSeats(Number(f.qty))) return;
    const n = noteSeats(f.assigned.seats).length;
    if (n > 1 && n !== Number(f.qty) && !qtyTyped) f.qty = n;
  }
  /* what each ticket gets from Seats (lib/tickets.js blankTickets) */
  const seatsSay = $derived.by(() => {
    if (!f || (p && isTickets) || !String(f.assigned.seats || '').trim()) return null;
    const n = Number(f.qty) || 0;
    const list = blankTickets(n, f.assigned.seats);
    if (!list.some(x => x.seat)) return { ok: false, text: `It doesn't name ${plural(n, 'seat')}: the tickets' seats stay blank, to fill one by one or from the PDF.` };
    const rows = [...new Set(list.map(x => x.row))];
    return { ok: true, text: `Tickets get: ${rows.length === 1 ? `${rows[0] ? `row ${rows[0]} · ` : ''}${n > 1 ? 'seats' : 'seat'} ${list.map(x => x.seat).join(', ')}` : list.map(x => `R${x.row} S${x.seat}`).join(', ')}` };
  });

  /* what the picked account would hold for this event after this lot */
  const acct = $derived(f ? rows.find(r => r.account.id === f.accountId) || null : null);
  const after = $derived(acct ? acct.qty - (p && p.accountId === acct.account.id ? p.qty : 0) + Number(f.qty || 0) : 0);
  const over = $derived(!!limit && after > limit);

  /* ---- where the tickets went ---- */
  const code = $derived(f ? (ev && f.sectorId ? (ev.sectors.find(s => s.id === f.sectorId) || {}).code || '' : f.section) : '');
  const same = x => !!code && SK.viagogo.sectionKey && SK.viagogo.sectionKey(x.code || x.section || '') === SK.viagogo.sectionKey(code);
  const lotOf = $derived(g && p ? g.lots.find(x => x.id === p.id) || null : null);

  /* ---- Spent (L): what the bank charged ---- */
  const lotTickets = $derived(lotOf && lotOf.kind === 'tickets' ? lotOf.tickets.map(e => e.ticket) : []);
  /* the form's money: face value and Paid -> face value, fees, the order's total */
  const formMoney = $derived(f ? P.lotMoney(f.price, f.paid, f.qty, f.currency) : null);
  /* while auto: the order's total at the rate of the day it was bought, as the save works it out */
  const formAutoL = $derived(f ? autoSpentOf(store.mirror, { price: formMoney.price, fees: formMoney.fees, currency: f.currency, qty: f.qty, boughtOn: f.boughtOn }, []) : null);
  const viewAutoL = $derived(p ? autoSpentOf(store.mirror, p, lotTickets) : null);
  /* the lot's money as it is: its face value, fees, the order's total and a ticket, in its currency */
  const viewMoney = $derived(p && lotOf ? { price: Number(p.price) > 0 ? Number(p.price) : null, fees: Number(p.fees) || 0, each: lotOf.paidEach,
    paid: P.paidOf({ price: p.price, fees: p.fees, qty: lotOf.held ? p.qty : lotOf.qty }) } : null);
  /* straight on the lot's Spent line (a frozen lot's too) */
  let spending = $state(false);
  let sp = $state(null);
  function startSpent() { sp = { total: p.spentAuto === false ? p.spentAll : null, auto: p.spentAuto !== false }; spending = true; }
  async function saveSpent() {
    const ok = await run(() => saveLotSpent(p.id, { spentAll: sp.total, spentAuto: sp.auto }), sp.auto ? 'Spent back to the rate' : 'Spent saved, as charged');
    if (ok !== undefined) spending = false;
  }
  const spentTag = x => (x.spentL !== null ? (x.spentAuto ? 'auto' : 'as charged') : x.estimate ? 'estimate' : '');
  /* Expected payout (the extension's docs/plans/lot-review.md): typed on
   * its line until a ticket of the lot is sold, then locked (LR4) */
  let expecting = $state(false);
  let ex = $state('');
  function startExpect() { ex = Number(p.expectPayout) > 0 ? p.expectPayout : ''; expecting = true; }
  async function saveExpect() {
    const amount = ex === '' || ex === null || !(Number(ex) > 0) ? null : Number(ex);
    const ok = await run(() => saveLotExpect(p.id, amount), amount === null ? 'Expected payout cleared' : 'Expected payout saved');
    if (ok !== undefined) expecting = false;
  }
  /* How it went: the lot's review (lib/reviews.js) */
  const review = $derived(p && v && !partner ? lotReview(v, store.mirror, p.id) : null);
  /* this event's listings: active ones, ones with sales, ones this lot is on; your section first */
  const lst = $derived(!g || !f ? [] : g.listings
    .filter(l => ['active', 'pending'].includes(l.statusKind) || f.assigned.listings[l.id] || g.sales.some(s => s.listingId === l.id))
    .map(l => {
      const e = g.toBuy.find(x => x.key === 'l:' + l.id);
      const on = lotOf ? lotOf.on.find(o => o.listing && o.listing.id === l.id) : null;
      return { l, open: e ? e.qty : 0, sold: g.sales.filter(s => s.listingId === l.id).reduce((n, s) => n + (s.tickets || 0), 0), on, near: same(l) };
    })
    .sort((a, b) => Number(b.near) - Number(a.near) || Number(!!f.assigned.listings[b.l.id]) - Number(!!f.assigned.listings[a.l.id]) || b.open - a.open));
  /* sales no listing of yours is known for, or this lot already took by hand */
  const loose = $derived(!g || !f ? [] : g.sales
    .filter(s => f.assigned.sales[s.id] || !s.listingId || !v.listings.some(l => l.id === s.listingId))
    .map(s => ({ s, open: (g.toBuy.find(x => x.key === 's:' + s.id) || {}).qty || 0, near: same(s), on: !!f.assigned.sales[s.id] }))
    .filter(x => x.open || x.on));
  /* the lot's own section first; other sections' sales only when asked */
  let allSales = $state(false);
  const looseShown = $derived(allSales || !code ? loose : loose.filter(x => x.near || x.on));
  const elsewhere = $derived(f ? f.assigned.other.reduce((n, x) => n + (Number(x.qty) || 0), 0) : 0);
  const onVg = $derived(f ? [...Object.values(f.assigned.listings), ...Object.values(f.assigned.sales)].reduce((n, q) => n + (Number(q) || 0), 0) : 0);
  const placed = $derived(onVg + elsewhere);
  const room = $derived(f ? Number(f.qty) - placed : 0);
  const setOn = (kind, k, n) => {
    const next = Object.assign({}, f.assigned[kind]);
    if (n > 0) next[k] = n; else delete next[k];
    f.assigned = Object.assign({}, f.assigned, { [kind]: next });
  };
  const today = () => new Date().toISOString().slice(0, 10);
  const shortDate = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? `${m[3]}.${m[2]}` : ''; };
  const listingLine = l => [l.code || l.section, l.row ? `row ${l.row}` : '', `#${String(l.id).slice(-5)}`].filter(Boolean).join(' · ');

  /* ---------------- the read-only view ---------------- */
  const base = () => ({ id, eventKey: ev ? ev.key : null, vgEventId: vgId, eventTitle: evName });
  /* save the lot as it is, with where its tickets went changed */
  async function persist(assigned, msg) {
    busy = true;
    try { await savePurchase(Object.assign(base(), fromP(p), { assigned })); store.toast(msg); return true; }
    catch (e) { store.toast(e.message, { tone: 'bad' }); return false; } finally { busy = false; }
  }
  const req = $derived(p && p.requestId && v ? v.requests.find(r => r.id === p.requestId) || null : null);
  const email = $derived(p && v ? (v.accounts.find(a => a.id === p.accountId) || {}).email || 'account deleted' : '');
  const sectorName = $derived(lotOf ? codeText(lotOf.code, p.section) || (ev ? '' : secText(p.section)) : '');
  const pct = n => (lotOf && lotOf.qty ? (n / lotOf.qty) * 100 : 0);
  const netL = $derived(lotOf && lotOf.costL !== null ? lotOf.payoutL - lotOf.costL : null);
  const isPaid = s => (SK.sales.isPaid ? SK.sales.isPaid(s) : /^complete/i.test(String(s.status || '')));
  const listingOf = id => (v ? v.listings.find(l => l.id === id) || null : null);
  /* away from the sheets: the event's page */
  function goEvent() { router.closeSheet({ all: true }); setTimeout(() => router.go(href.event(ev.key)), 320); }
  /* over this one: closing it brings the lot back */
  const openListing = lid => router.swapSheet({ kind: 'listing', id: lid });
  const openRequest = () => router.swapSheet({ kind: 'request', id: req.id });
  /* Transfer (selling for others, phase 2): the lot, or some of its tickets,
   * handed to a teammate for good; the offer waiting on it, if any */
  const offer = $derived(p && !p.partner && store.mirror ? offerOn(store.mirror, p.id) : null);
  const giveable = $derived(p && !p.partner && v && store.mirror && v.team.some(x => !x.me) ? transferable(store.mirror, p.id, v.me) : null);
  const openTransfer = () => router.swapSheet({ kind: 'transfer', id: p.id });

  /* What just opened or was just added scrolls into view and flashes, so
   * it is plain where it went: the Add sale and Change panels when they
   * open, a sale's row once it is saved. */
  let fresh = $state('');
  let freshTimer;
  function flashRow(key) { fresh = key; clearTimeout(freshTimer); freshTimer = setTimeout(() => (fresh = ''), 2500); }
  function reveal(node, on) {
    const go = v => {
      if (!v) return;
      requestAnimationFrame(() => {
        const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
        node.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: v === 'start' ? 'start' : 'center' });
        node.classList.remove('flash'); void node.offsetWidth; node.classList.add('flash');
        setTimeout(() => node.classList.remove('flash'), 2000);
      });
    };
    go(on);
    return { update: go };
  }

  async function saveNote(sid, text) {
    const a = assignedOf(p);
    if ((a.notes[sid] || '') === text.trim()) return;
    a.notes[sid] = text.trim();
    if (!a.notes[sid]) delete a.notes[sid];
    await persist(a, 'Seats saved');
  }

  /* Sell: tickets not on any listing first; then ones listed and unsold,
   * which come off their listing (take them off viagogo too) */
  let selling = $state(false);
  let sell = $state(null);
  const freeRoom = $derived(isTickets ? sellable.length : p ? Math.max(0, p.qty - placedOf(p)) : 0);
  const offListings = $derived(isTickets ? 0 : lotOf ? lotOf.on.filter(o => o.listing).reduce((n, o) => n + Math.max(0, o.qty - o.sold), 0) : 0);
  const sellMax = $derived(freeRoom + offListings);
  /* viagogo sales of this event no lot covers: put on this lot in one tap */
  const openSales = $derived(!g || !p ? [] : g.toBuy.filter(e => e.kind === 'sale')
    .map(e => ({ e, near: same(e.sale) })).sort((a, b) => Number(b.near) - Number(a.near)));
  function startSell() {
    placing = false;
    sell = { qty: Math.max(1, Math.min(sellMax, freeRoom || (lotOf ? lotOf.listed : 0) || 1)), price: '', currency: p.currency, where: '', seats: '', on: today(), lek: null };
    selling = true;
  }
  /* Received (L): what the sale brought in lek, all its tickets: typed, else
   * its price at the rate of the day it sold */
  const sellAutoL = $derived(sell ? lekOn(store.mirror, Number(sell.price) * Number(sell.qty), sell.currency, sell.on) : null);
  /* the box is text (a comma works), the lot keeps a number: null when empty */
  const sellPrice = () => (sell.price === '' || sell.price == null || !Number.isFinite(Number(sell.price)) ? null : Number(sell.price));
  const sellLek = () => (Number(sell.lek) > 0 ? { lek: Number(sell.lek), lekAuto: false } : { lek: sellAutoL, lekAuto: true });
  async function saveSell() {
    const q = Number(sell.qty) || 0;
    if (q < 1 || q > sellMax) return;
    const a = assignedOf(p);
    if (partner) {
      /* shared tickets of a teammate's lot, sold by you: on their lot, the money with you */
      const took = sellable.slice(0, q);
      const lekNow = sellLek();
      const out = await run(() => sellSharedElsewhere(p.id, { ticketIds: took.map(e => e.ticket.id), price: sell.price, currency: sell.currency,
        lek: lekNow.lekAuto ? null : lekNow.lek, on: sell.on, where: sell.where, seats: sell.seats || took.map(e => e.ticket.seat).filter(Boolean).join(', ') }),
        `${plural(took.length, 'ticket')} sold: every partner hears now${took.some(e => e.listings.length) ? '. Take them off their listings too' : ''}`);
      if (out !== undefined) { selling = false; chosen = new Set(); flashRow('o:' + out.id); }
      return;
    }
    if (isTickets) {
      /* the ticked tickets (else the first not sold); the ones listed say so */
      const took = sellable.slice(0, q);
      const oid = 'o' + Date.now().toString(36);
      a.other.push(Object.assign({ id: oid, qty: took.length, price: sellPrice(), currency: sell.currency, on: sell.on, where: sell.where,
        seats: sell.seats || took.map(e => e.ticket.seat).filter(Boolean).join(', '), tickets: took.map(e => e.ticket.id) }, sellLek()));
      const listed = took.filter(e => e.listings.length).length;
      if (await persist(a, `${plural(took.length, 'ticket')} sold${listed ? ': take them off their listing too' : ''}`)) { selling = false; chosen = new Set(); flashRow('o:' + oid); }
      return;
    }
    let over = q - freeRoom;
    const off = [];
    for (const o of (lotOf ? lotOf.on : []).filter(o => o.listing).slice().reverse()) {
      if (over <= 0) break;
      const d = Math.min(over, Math.max(0, o.qty - o.sold));
      if (!d) continue;
      const left = (Number(a.listings[o.listing.id]) || 0) - d;
      if (left > 0) a.listings[o.listing.id] = left; else delete a.listings[o.listing.id];
      over -= d;
      off.push(`${d} off #${String(o.listing.id).slice(-5)}`);
    }
    const oid = 'o' + Date.now().toString(36);
    a.other.push(Object.assign({ id: oid, qty: q, price: sellPrice(), currency: sell.currency, on: sell.on, where: sell.where, seats: sell.seats }, sellLek()));
    if (await persist(a, `${plural(q, 'ticket')} sold${off.length ? ` · ${off.join(', ')}: take them off viagogo too` : ''}`)) { selling = false; flashRow('o:' + oid); }
  }
  async function takeSale(e) {
    if (isTickets) {
      const ids = sellable.slice(0, e.qty).map(x => x.ticket.id);
      if ((await run(() => setTicketSale(ids, e.sale.id), k => `${plural(k, 'ticket')} sold in the sale`)) !== undefined) { selling = false; chosen = new Set(); }
      return;
    }
    const a = assignedOf(p);
    const n = Math.min(e.qty, freeRoom);
    if (n < 1) return;
    a.sales[e.sale.id] = (Number(a.sales[e.sale.id]) || 0) + n;
    if (await persist(a, `${plural(n, 'ticket')} of the sale put on this lot`)) { selling = false; flashRow('s:' + e.sale.id); }
  }

  /* Change: put the lot's tickets on listings (and sales with no listing) */
  let placing = $state(false);
  function startPlace() { f = fromP(p); allSales = false; selling = false; placing = true; }
  async function savePlace() {
    const a = assignedOf(p);
    a.listings = f.assigned.listings;
    a.sales = f.assigned.sales;
    if (await persist(a, 'Saved')) { placing = false; flashRow('on'); }
  }
  async function dropSale(o) {
    if (!confirm(`Remove this sale of ${plural(o.qty, 'ticket')}? They go back to the lot.`)) return;
    /* a teammate's lot, or a sale a teammate recorded on yours: through the database's share_drop_elsewhere */
    if (partner || (o.by && o.by !== v.me)) { await run(() => unsellSharedElsewhere(p.id, o.id), 'Sale removed'); return; }
    const a = assignedOf(p);
    a.other = a.other.filter(x => x.id !== o.id);
    await persist(a, 'Sale removed');
  }

  /* ---------------- a lot of tickets ---------------- */
  const isTickets = $derived(!!lotOf && lotOf.kind === 'tickets');
  const frozen = $derived(!!(p && p.frozen));
  let chosen = $state(new Set());
  const pickT = tid => { const n = new Set(chosen); if (n.has(tid)) n.delete(tid); else n.add(tid); chosen = n; };
  const chosenE = $derived(lotOf ? lotOf.tickets.filter(e => chosen.has(e.ticket.id)) : []);
  /* the ticked ones still to sell (else every one not sold, in page order) */
  const sellable = $derived((chosenE.length ? chosenE : lotOf ? lotOf.tickets : []).filter(e => e.state === 'free' || e.state === 'listed'));
  let panel = $state('');                    // '' | 'list' | 'sale' | 'edit:<ticket id>'
  let td = $state(null);                     // the ticket being edited
  const seatLine = t => [t.row ? `Row ${t.row}` : '', t.seat ? `Seat ${t.seat}` : ''].filter(Boolean).join(' · ') || `Ticket ${t.page || '?'}`;
  const S = SK.stages;
  /* tickets waiting for their PDF, and mobile transfers not come yet */
  const noPdf = $derived(isTickets ? lotOf.tickets.filter(e => e.ticket.delivery !== 'mobile' && !e.ticket.filePath && !e.ticket.fileGoneAt) : []);
  const notCame = $derived(isTickets ? lotOf.tickets.filter(e => e.ticket.delivery === 'mobile' && !isReceived(e.ticket)) : []);
  /* tickets the lot can lose when bought with fewer: no PDF, not come, on no listing, not sold */
  const spareN = $derived(isTickets ? lotOf.tickets.filter(e => { const t = e.ticket; return !t.filePath && !t.fileGoneAt && !isReceived(t) && !t.saleId && !e.links.length && !e.other; }).length : 0);
  const receive = (ids, on) => run(() => setReceived(ids, on), k => (on ? `${plural(k, 'ticket')} came` : 'Not come yet, after all'));
  const deliverBy = (ids, d) => run(() => setTicketDelivery(ids, d), d === 'mobile' ? 'Comes by mobile transfer' : 'Comes as a PDF');
  /* a counted lot: its tickets now, before its PDF */
  let makeAs = $state('pdf');
  const make = () => run(() => makeTickets(p.id, { delivery: makeAs }), out => `${plural(out.length, 'ticket')} made, each waiting for ${makeAs === 'mobile' ? 'its transfer' : 'its PDF'}`);
  const marketOf = l => (l.market === 'stubhub' ? 'StubHub' : 'viagogo');
  const myTickets = $derived(v ? v.tickets : []);
  /* this event's active listings, and how many more unsold tickets each takes */
  const putOn = $derived(!g || !inv ? [] : g.listings.filter(l => ['active', 'pending'].includes(l.statusKind)).map(l => {
    const c = inv.cover[l.id];
    const held = c ? c.tickets.filter(e => !e.ticket.saleId).length : 0;
    const known = l.tickets !== null && l.tickets !== undefined;
    return { l, held, room: known ? Math.max(0, Number(l.tickets) - held) : Infinity, here: new Set(c ? c.tickets.map(e => e.ticket.id) : []) };
  }));
  const salesHere = $derived(!g ? [] : g.sales.slice().sort((a, b) => String(b.soldOn).localeCompare(String(a.soldOn)))
    .map(s => ({ s, picked: myTickets.filter(t => t.saleId === s.id).length })));
  /* Whose it is (selling for someone else, SK.whose): the lot's mark covers
   * its tickets; a ticket's own mark wins ("Mine" over the lot's). Their
   * money leaves your totals; a teammate's counts in theirs. */
  const W = SK.whose;
  const whoName = w => W.labelOf(w, v ? v.names : {});
  const markText = w => (w === null ? 'Marked as yours' : w === 'mine' ? 'Marked as yours, whatever the lot says'
    : `Marked as ${whoName(w)}'s: its money leaves your totals${w.user ? `, and ${whoName(w)} hears it` : ''}`);
  const setMark = (kind, ids, w) => run(() => setWhose({ kind, ids, who: w }), () => markText(w));
  const ticketMark = t => W.markOf(t);

  async function run(fn, ok) {
    busy = true;
    try { const out = await fn(); if (ok) store.toast(typeof ok === 'function' ? ok(out) : ok); return out; }
    catch (e) { store.toast(e.message, { tone: 'bad' }); return undefined; }
    finally { busy = false; }
  }
  async function putOnListing(o) {
    const ids = sellable.filter(e => !o.here.has(e.ticket.id)).map(e => e.ticket.id);
    const n = await run(() => linkTickets(o.l.id, ids), k => `${plural(k, 'ticket')} on #${String(o.l.id).slice(-5)}`);
    if (n !== undefined) { panel = ''; chosen = new Set(); }
  }
  /* a new StubHub listing of the ticked tickets: typed by hand (nothing reads
   * StubHub); the double-sale alarm then watches them on both markets */
  let shNo = $state('');
  let shPrice = $state('');
  let shCur = $state('USD');
  function openList() {
    if (panel === 'list') { panel = ''; return; }
    const known = g ? g.listings.find(l => l.currency) : null;
    if (!shNo) shCur = known ? known.currency : 'USD';
    panel = 'list';
  }
  async function newStubhub() {
    const ids = sellable.map(e => e.ticket.id);
    const rows = [...new Set(sellable.map(e => e.ticket.row).filter(Boolean))];
    const vgL = g ? g.listings.find(l => l.market !== 'stubhub' && l.when) : null;
    const out = await run(() => addStubhubListing({
      number: shNo, ticketIds: ids, price: shPrice, currency: shCur,
      eventKey: g ? g.eventKey : null, vgEventId: g ? g.vgEventId : '', title: evName, when: vgL ? vgL.when : '',
      section: (lotOf && lotOf.code) || p.section || '', row: rows.length === 1 ? rows[0] : '', sectorId: p.sectorId
    }), l => `${plural(ids.length, 'ticket')} on StubHub listing ${String(l.id).slice(3)}`);
    if (out) { panel = ''; chosen = new Set(); shNo = ''; shPrice = ''; }
  }
  async function takeOffListings() {
    const pairs = chosenE.flatMap(e => e.listings.map(l => [l.id, e.ticket.id]));
    const ok = await run(async () => { for (const [lid, tid] of pairs) await unlinkTicket(lid, tid); return pairs.length; }, k => `Taken off ${plural(k, 'listing')}`);
    if (ok !== undefined) chosen = new Set();
  }
  async function markSold(y) {
    const ids = sellable.map(e => e.ticket.id);
    const n = await run(() => setTicketSale(ids, y.s.id), k => `${plural(k, 'ticket')} sold in #${String(y.s.id).slice(-5)}`);
    if (n !== undefined) { panel = ''; chosen = new Set(); }
  }
  async function notSold() {
    const ids = chosenE.filter(e => e.ticket.saleId).map(e => e.ticket.id);
    const n = await run(() => setTicketSale(ids, null), k => `${plural(k, 'ticket')} back, not sold`);
    if (n !== undefined) chosen = new Set();
  }
  function openEdit(t) {
    fillRest = null;
    if (panel === 'edit:' + t.id) { panel = ''; return; }
    /* its price is the lot's face value (one for the lot: Edit changes it) */
    td = { sectorText: t.sectorText, row: t.row, seat: t.seat, serial: t.serial };
    panel = 'edit:' + t.id;
  }
  async function saveTicket(t) {
    const ok = await run(() => updateTicket(t.id, td), 'Ticket saved');
    if (ok !== undefined) {
      panel = '';
      /* Fill the rest: the blank seats right after it, on from its seat */
      const list = lotOf ? restSeats(lotOf.tickets.map(e => e.ticket), ok.id) : [];
      fillRest = list.length ? { after: ok.seat, list } : null;
    }
  }
  let fillRest = $state(null);               // { after: seat, list: [{ id, seat, row }] }
  async function fillTheRest() {
    const list = fillRest.list;
    const n = await run(async () => {
      for (const x of list) await updateTicket(x.id, x.row ? { seat: x.seat, row: x.row } : { seat: x.seat });
      return list.length;
    }, k => `${plural(k, 'seat')} filled in`);
    if (n !== undefined) fillRest = null;
  }
  /* a status set by hand, over the worked-out one (null, or that one: back to it) */
  function pinTo(e, k) {
    const back = !k || k === e.status.worked;
    run(() => setTicketPin(e.ticket.id, back ? null : k, e.status.worked), back ? `Back to ${S.label(e.status.worked).toLowerCase()}` : `Set to ${S.label(k).toLowerCase()}`);
  }
  /* opened on one ticket (from the Tickets list): its details, once */
  let openedOn = false;
  $effect(() => {
    if (openedOn || !ticketId || !lotOf || lotOf.kind !== 'tickets') return;
    const e = lotOf.tickets.find(y => y.ticket.id === ticketId);
    if (!e) return;
    openedOn = true;
    openEdit(e.ticket);
  });
  async function dropTicket(t) {
    const spentNote = p.spentAuto === false && Number(p.spentAll) > 0
      ? ` Its Spent stays ${lek(p.spentAll)}, as charged: change it on the lot if the charge changed.`
      : ' Its Spent drops by this ticket\'s share.';
    if (!confirm(`Delete ${seatLine(t)} and its PDF? The lot holds one ticket fewer.${spentNote}`)) return;
    const ok = await run(() => deleteTicket(t.id).then(() => true), 'Ticket deleted');
    if (ok !== undefined) panel = '';
  }
  async function replacePdf(t, ev0) {
    const input = ev0.currentTarget;
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    await run(async () => {
      const files = await splitPages(await bytesOf(file));
      if (files.length !== 1 && !confirm(`That PDF has ${plural(files.length, 'page')}: keep page 1 as this ticket?`)) return;
      await replaceTicketPdf(t.id, files[0]);
      store.toast('PDF replaced');
    });
  }
  async function share(t) {
    const how = await run(() => shareTicket(t.id));
    if (how === 'again') store.toast('The PDF is ready: tap Share again.');
    else if (how === 'saved') store.toast('Saved to the phone: it cannot share files from here.');
  }
  const uploadPdf = () => router.swapSheet({ kind: 'newlot', purchaseId: p.id });
  /* every ticket's PDF in the lot, in page order, as one file */
  const withPdf = $derived(isTickets ? lotOf.tickets.filter(e => e.ticket.filePath).length : 0);
  let savingAll = $state(false);
  async function saveAll() {
    savingAll = true;
    const title = [evName, p.section || (lotOf.tickets.find(e => e.ticket.sectorText) || { ticket: {} }).ticket.sectorText, p.orderRef].filter(Boolean).join(' ');
    const r = await run(() => downloadLotPdf(lotOf.tickets.map(e => e.ticket.id), title));
    savingAll = false;
    if (r) store.toast(`Saved ${plural(r.saved, 'ticket')} as one PDF${r.none ? ` · ${r.none} with no PDF left out` : ''}`);
  }

  /* ---------------- shared with teammates ----------------
   * The buyer ticks tickets (or the whole lot) and shares them: each one's
   * share a number of them, equal to start (the buyer takes an odd one).
   * Until one of them sells it can change or stop; then it stays. */
  const splits = $derived(lotOf && lotOf.shares ? lotOf.shares : []);
  const shareOf = t => (t.shareId ? splits.find(s => s.share.id === t.shareId) || null : null);
  const nameOfUser = u => ((v && v.team.find(x => x.userId === u)) || {}).name || 'someone';
  const whoseTicket = e => (!e.splitTo ? '' : e.splitTo === v.me ? 'yours' : `${nameOfUser(e.splitTo)}'s`);
  let sh = $state(null);                     // { id, ids: [ticketId], qty: { userId: n } } while sharing
  const shTotal = $derived(sh ? Object.values(sh.qty).reduce((n, q) => n + (Number(q) || 0), 0) : 0);
  const shPeople = $derived(sh ? Object.keys(sh.qty).filter(u => sh.qty[u] > 0) : []);
  /* even shares of n among people (the buyer, first, takes what is left over) */
  function evenOut(people, n) {
    const out = Object.fromEntries(people.map(u => [u, Math.floor(n / people.length)]));
    let left = n - Object.values(out).reduce((a, b) => a + b, 0);
    for (const u of people) { if (left <= 0) break; out[u]++; left--; }
    return out;
  }
  function openShare(existing = null) {
    if (panel === 'share' && !existing) { panel = ''; sh = null; return; }
    if (existing) {
      sh = { id: existing.share.id, ids: existing.tickets.map(e => e.ticket.id), qty: Object.fromEntries(existing.share.members.map(m => [m.user, m.qty])) };
    } else {
      const free = (chosenE.length ? chosenE : lotOf.tickets).filter(e => !e.ticket.saleId && !e.other && !e.ticket.shareId);
      sh = { id: null, ids: free.map(e => e.ticket.id), qty: { [v.me]: free.length } };
    }
    panel = 'share';
  }
  function toggleMate(u) {
    const people = sh.qty[u] > 0 ? shPeople.filter(x => x !== u) : [...shPeople, u];
    const ordered = [v.me, ...people.filter(x => x !== v.me)];
    sh.qty = Object.assign(Object.fromEntries(Object.keys(sh.qty).map(x => [x, 0])), evenOut(ordered, sh.ids.length));
  }
  async function saveSharing() {
    const members = [v.me, ...shPeople.filter(u => u !== v.me)].map(u => ({ user: u, qty: Number(sh.qty[u]) || 0 })).filter(m => m.qty > 0);
    const names = members.filter(m => m.user !== v.me).map(m => nameOfUser(m.user)).join(', ');
    const ok = await run(() => saveShare(p.id, { shareId: sh.id, ticketIds: sh.ids, members }), `${plural(sh.ids.length, 'ticket')} shared with ${names}`);
    if (ok !== undefined) { panel = ''; sh = null; chosen = new Set(); }
  }
  async function stopSharing(s) {
    if (!confirm('Stop sharing these tickets? They are yours alone again, and come off your teammates\' listings here (take them off on viagogo and StubHub too).')) return;
    await run(() => dropShare(s.share.id), 'Not shared any more');
  }

  let newEmail = $state('');
  let adding = $state(false);
  async function addEmail() {
    adding = true;
    try { const a = await saveAccount({ email: newEmail }); f.accountId = a.id; newEmail = ''; store.toast(`${a.email} saved`); }
    catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { adding = false; }
  }

  let busy = $state(false);
  async function save() {
    busy = true;
    try {
      /* a lot of tickets bought with more or fewer: tickets come or go first */
      if (p && isTickets && lotOf && Number(f.qty) !== lotOf.qty) await setLotSize(p.id, Number(f.qty));
      const saved = await savePurchase(Object.assign(base(), f));
      const a = acct ? acct.account.email : 'the account';
      const left = limit ? ` · ${Math.max(0, limit - after)} left` : '';
      if (p) store.toast(`Lot saved: ${plural(f.qty, 'ticket')} on ${a}${left}`);
      else {
        /* a new lot has its tickets at once, each waiting for its PDF (or transfer) */
        const how = f.delivery === 'mobile' ? 'its transfer' : 'its PDF';
        try { await makeTickets(saved.id, { delivery: f.delivery }); store.toast(`Lot saved on ${a}: ${plural(f.qty, 'ticket')}, each waiting for ${how}${left}`); }
        catch (e) { store.toast(`Lot saved on ${a}, counted: its tickets were not made (${e.message}). Make them from the lot.`, { tone: 'bad', ms: 6000 }); }
      }
      if (p) editing = false; else router.closeSheet();
    } catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { busy = false; }
  }
  async function remove() {
    if (!confirm(isTickets ? 'Delete this lot? Its tickets and their PDFs are deleted too.' : 'Delete this lot? Its tickets leave the inventory.')) return;
    busy = true;
    try { await deletePurchase(p.id); store.toast('Lot deleted'); router.closeSheet(); }
    catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { busy = false; }
  }
  const usedText = r => (limit ? `${r.qty} / ${limit}` : `${r.qty} bought`);
</script>

<!-- where the lot's tickets are on viagogo: a stepper per listing, and sales with no listing -->
{#snippet placement()}
  <h3 class="section-title">On viagogo · {onVg} of {f.qty}</h3>
    {#if lst.length || loose.length}
      <div class="box">
        {#each lst as x (x.l.id)}
          <div class="line on">
            <span class="grow"><b>{listingLine(x.l)}</b>
              <small>{x.l.tickets ?? 0} listed{x.sold ? ` · ${x.sold} sold` : ''}{x.l.statusKind !== 'active' && x.l.statusKind !== 'pending' ? ` · ${x.l.status.toLowerCase()}` : ''}{x.open ? ` · ${x.open} with no lot` : ''}{x.l.uploaded ? ' · uploaded' : ''}</small></span>
            <Stepper value={f.assigned.listings[x.l.id] || 0} min={0} max={(f.assigned.listings[x.l.id] || 0) + Math.max(0, room)} label="tickets on this listing"
              onchange={n => setOn('listings', x.l.id, n)} />
          </div>
        {/each}
        {#each looseShown as x (x.s.id)}
          <div class="line on">
            <span class="grow"><b>{secText(x.s.section) || '?'}{x.s.row ? ` row ${x.s.row}` : ''} · sale</b>
              <small>{x.s.tickets || 0} sold {soldDate(x.s)}{x.s.seats ? ` · seats ${x.s.seats}` : ''} · no listing{x.open && x.open < (x.s.tickets || 0) ? ` · ${x.open} with no lot` : ''}</small>
              <small>{saleRefs(x.s)}</small></span>
            <Stepper value={f.assigned.sales[x.s.id] || 0} min={0} max={Math.min(x.s.tickets || 0, (f.assigned.sales[x.s.id] || 0) + Math.max(0, room))} label="tickets of this sale"
              onchange={n => setOn('sales', x.s.id, n)} />
          </div>
        {/each}
        {#if looseShown.length < loose.length}
          <button class="line more" onclick={() => (allSales = true)}>Sales of other sections · {loose.length - looseShown.length}<Icon name="chev" size={16} /></button>
        {/if}
      </div>
      {#if room < 0}<p class="warn">{-room} more placed than the lot has: lower a listing or a sale, or raise Tickets.</p>
      {:else}<p class="tiny muted pad">{room ? `${plural(room, 'ticket')} in your hands, on no listing.` : 'Every ticket is on a listing or a sale.'} When a listing sells, its tickets come off its lots, oldest first.</p>{/if}
    {:else}
      <p class="tiny muted pad">No viagogo listing for this event yet. Once one is read, put this lot's tickets on it here.</p>
    {/if}

{/snippet}

{#if v && !gkey}
  <Sheet title="Add lot">
    <p class="muted small ev">Which event are the tickets for?</p>
    <EventPicker extra={vgGroups} onpick={k => (picked = k)} />
  </Sheet>
{:else if p && lotOf && !editing}
  {@const x = lotOf}
  <Sheet title="Lot">
    <div class="hero">
      {#if ev}
        <button class="evlink" onclick={goEvent}>{ev.num ? `#${ev.num} ` : ''}{evName}{g && g.time !== null ? ` · ${eventDate('', g.time)} · ${fromToday(g.time)}` : ''}<Icon name="chev" size={16} /></button>
      {:else}<p class="evlink plain">{evName || 'viagogo event'}{g && g.time !== null ? ` · ${eventDate('', g.time)} · ${fromToday(g.time)}` : ''} · viagogo</p>{/if}
      <h2 class="big">{sectorName || 'No section'} · {plural(x.qty, 'ticket')}</h2>
      {#if x.seats}<p class="seats">Seats {x.seats}</p>{/if}
      {#if partner}<p class="seats">Shared with you by {p.owner}, who bought them</p>{/if}
      <div class="minibar" aria-hidden="true">
        <i class="sold" style:width="{pct(x.sold)}%"></i><i class="listed" style:width="{pct(x.listed)}%"></i><i class="reserved" style:width="{pct(x.reserved)}%"></i>
        <i class="unlisted" style:width="{pct(x.free)}%"></i><i class="gone" style:width="{pct(x.unsold)}%"></i>
      </div>
      <div class="counts"><StatusCounts counts={x.statuses} badges={x.badges} /></div>
    </div>

    {#if frozen}
      <p class="note">This lot is from before tickets were kept one by one. It stays as it is, counted: you can only correct its Spent (what the bank charged) or delete it.</p>
    {/if}

    {#each splits as s (s.share.id)}
      <ShareCard split={s} me={v.me} />
      {#if s.mine && !s.sold.length && !partner}
        <div class="sellbtns wrapbtns">
          <button class="btn small" onclick={() => openShare(s)} disabled={busy}>Change share</button>
          <button class="btn small" onclick={() => stopSharing(s)} disabled={busy}>Stop sharing</button>
        </div>
      {/if}
    {/each}

    {#if x.unsold && !selling && !frozen}
      <p class="note">The event is over and {plural(x.unsold, 'ticket')} of this lot {x.unsold === 1 ? 'is' : 'are'} not counted as sold. Sold them? <button class="inl" onclick={startSell}>Add sale</button></p>
    {/if}

    {#if selling && sell}
      <div class="sellbox" use:reveal={'start'}>
        <h3 class="section-title">Add sale</h3>
        {#if openSales.length && freeRoom}
          <p class="tiny muted pad">Sold on viagogo? A sale of this event no lot covers:</p>
          <div class="box">
            {#each openSales.slice(0, 4) as o (o.e.key)}
              <div class="line">
                <span class="grow"><b>{secText(o.e.sale.section) || '?'}{o.e.sale.row ? ` row ${o.e.sale.row}` : ''} · {plural(o.e.qty, 'ticket')}</b>
                  <small>sold {soldDate(o.e.sale)}{o.e.sale.seats ? ` · seats ${o.e.sale.seats}` : ''} · {saleRefs(o.e.sale)}</small></span>
                <button class="btn small" onclick={() => takeSale(o.e)} disabled={busy}>{isTickets ? 'These' : 'Put'} {Math.min(o.e.qty, freeRoom)}{isTickets ? '' : ' here'}</button>
              </div>
            {/each}
          </div>
          <p class="tiny muted pad">Or sold outside viagogo:</p>
        {/if}
        <div class="box">
          <div class="line"><span>Tickets</span><Stepper value={sell.qty} min={1} max={Math.max(1, sellMax)} label="tickets sold" onchange={n => (sell.qty = n)} /></div>
        </div>
        {#if isTickets}<p class="tiny muted pad">{chosenE.length ? 'The ticked tickets' : 'The first tickets not sold'}{sellable.slice(0, sell.qty).some(e => e.listings.length) ? ', listed: take them off their listing too' : ''}.</p>
        {:else if sell.qty > freeRoom}<p class="tiny muted pad">{plural(sell.qty - freeRoom, 'ticket')} come off this lot's viagogo listing: take them off viagogo too.</p>{/if}
        <div class="two">
          <label class="field"><span>Got a ticket</span><input class="input num" type="text" inputmode="decimal" use:decimal bind:value={sell.price} placeholder="—" /></label>
          <label class="field"><span>Currency</span><select class="input" bind:value={sell.currency}>{#each P.CURRENCIES as c}<option value={c}>{c}</option>{/each}</select></label>
          <label class="field"><span>Where</span><input class="input" bind:value={sell.where} autocomplete="off" placeholder="cash, a friend, a site" /></label>
          <label class="field"><span>Seats</span><input class="input" bind:value={sell.seats} autocomplete="off" placeholder={x.seats || 'e.g. 10-15'} /></label>
          <label class="field"><span>Sold on</span><input class="input" type="date" bind:value={sell.on} /></label>
          <label class="field"><span>Received (L){Number(sell.lek) > 0 ? '' : sellAutoL !== null ? ' · auto' : ''}</span>
            <input class="input num auto" type="text" inputmode="decimal" use:decimal bind:value={sell.lek}
              placeholder={sellAutoL !== null ? String(Math.round(sellAutoL)) : 'all its tickets'} /></label>
        </div>
        {#if sell.currency !== 'ALL'}<p class="tiny muted pad">Received: the lek it brought, all its tickets. Left as it is, it is the price at the rate of the day it sold; type what you really got.</p>{/if}
        <div class="sellbtns">
          <button class="btn" onclick={() => (selling = false)}>Cancel</button>
          <button class="btn primary grow1" onclick={saveSell} disabled={busy || sell.qty > sellMax}>{busy ? 'Saving…' : `Sold ${plural(sell.qty, 'ticket')}`}</button>
        </div>
      </div>
    {/if}

    <div class="box">
      {#if ev}<div class="line"><span>Sector</span><b>{sectorName || '—'}</b></div>{:else}<div class="line"><span>Section</span><b title={secTitle(p.section)}>{secText(p.section) || '—'}</b></div>{/if}
      <div class="line"><span>Seats</span><b>{x.seats || '—'}</b></div>
      {#if partner}
        <div class="line"><span>Bought by</span><b class="ell">{p.owner}</b></div>
      {:else if req}
        <button class="line link" onclick={openRequest}><span>Request</span><b>#{req.num} {req.code} ×{req.qty}{req.client ? ` · ${req.client}` : ''}<Icon name="chev" size={16} /></b></button>
      {:else if ev}<div class="line"><span>Request</span><b class="muted">none</b></div>{/if}
      {#if !partner}<div class="line"><span>Account</span><b class="ell">{email}</b></div>{/if}
      {#if !partner}<div class="line"><span>Bought on</span><b class="ell">{SK.events.sellerLabel(p.boughtFrom) || '—'}</b></div>{/if}
      {#if !partner && !splits.length}
        <!-- whose its tickets are: yours, a teammate's or someone's outside the team (sold for them) -->
        <div class="whose"><WhoseField label="Whose tickets" who={W.whoOf(p)} team={v.team} names={v.namesUsed} disabled={busy}
          onpick={w => setMark('lot', [p.id], w)} />
          {#if x.forOthers && x.forOthers.length}<p class="tiny muted">{x.forOthers.map(o => `${plural(o.qty, 'ticket')} ${whoName(o.who)}'s`).join(' · ')}: sold for them, their money is not in your totals.</p>{/if}
        </div>
      {/if}
      {#if offer || (giveable && giveable.ok)}
        <!-- handed to a teammate for good: theirs once they accept (TransferSheet) -->
        <button class="line link" onclick={openTransfer} disabled={busy}><span>Transfer</span>
          <b class="ell">{offer ? `waiting for ${nameOfUser(offer.toUser)} · ${plural(offer.tickets, 'ticket')}` : 'to a teammate'}<Icon name="chev" size={16} /></b></button>
      {/if}
      {#if viewMoney && viewMoney.each !== null}
        <div class="line"><span>Face value</span><b class="num">{viewMoney.price ? `${money(viewMoney.price, p.currency)} a ticket` : '—'}</b></div>
        <div class="line"><span>Fees</span><b class="num">{money(viewMoney.fees, p.currency)}</b></div>
        <div class="line"><span>Paid</span><b class="num">{viewMoney.paid !== null ? money(viewMoney.paid, p.currency) : '—'}</b></div>
        <div class="line"><span>Cost a ticket</span><b class="num">{money(viewMoney.each, p.currency)}{x.each !== null && p.currency !== 'ALL' ? ` · ${lek(x.each)}` : ''}</b></div>
      {:else}
        <div class="line"><span>Paid</span><b class="num">{x.each !== null ? `${lek(x.each)} a ticket (price list)` : 'no price'}</b></div>
      {/if}
      {#if partner}
        <div class="line"><span>Spent{splits.length ? ' (theirs, for these)' : ''}</span><b class="num">{x.costL !== null ? lek(x.costL) : '—'}</b></div>
      {:else if spending && sp}
        <div class="spentedit" use:reveal={'center'}>
          <SpentField bind:total={sp.total} bind:auto={sp.auto} autoL={viewAutoL} qty={x.qty} foreign={viewMoney ? viewMoney.paid : null} currency={p.currency} day={p.boughtOn} />
          <div class="sellbtns">
            <button class="btn" onclick={() => (spending = false)} disabled={busy}>Cancel</button>
            <button class="btn primary grow1" onclick={saveSpent} disabled={busy}>{busy ? 'Saving…' : 'Save Spent'}</button>
          </div>
        </div>
      {:else}
        <button class="line link" onclick={startSpent} disabled={busy || selling || placing} aria-label="Spent: what the bank charged, in lek">
          <span>Spent</span>
          <b class="num">{x.costL !== null ? lek(x.costL) : '—'}{#if spentTag(x)}<small class="tag" class:charged={x.spentL !== null && !x.spentAuto}>{spentTag(x)}</small>{/if}<Icon name="edit" size={14} /></b>
        </button>
      {/if}
      {#if !partner && !p.held}
        {#if expecting}
          <div class="spentedit" use:reveal={'center'}>
            <ExpectField bind:value={ex} currency={p.currency} qty={x.qty} costL={x.costL} day={p.boughtOn} />
            <div class="sellbtns">
              <button class="btn" onclick={() => (expecting = false)} disabled={busy}>Cancel</button>
              <button class="btn primary grow1" onclick={saveExpect} disabled={busy}>{busy ? 'Saving…' : 'Save expected payout'}</button>
            </div>
          </div>
        {:else if expectLocked(x)}
          <div class="line"><span>Expected payout</span>
            <b class="num">{Number(p.expectPayout) > 0 ? money(p.expectPayout, p.currency) : 'none'}<small class="tag">locked: sold</small></b></div>
        {:else}
          <button class="line link" onclick={startExpect} disabled={busy || selling || placing} aria-label="Expected payout: what you expect the whole lot to pay out">
            <span>Expected payout</span>
            <b class="num">{Number(p.expectPayout) > 0 ? money(p.expectPayout, p.currency) : 'add'}<Icon name="edit" size={14} /></b>
          </button>
        {/if}
      {/if}
      <div class="line"><span>Bought</span><b>{shortDate(p.boughtOn) || '—'}{p.orderRef ? ` · ${p.orderRef}` : ''}</b></div>
      {#if p.notes}<div class="line"><span>Notes</span><b class="wrap">{p.notes}</b></div>{/if}
    </div>

    <div class="tiles">
      <div><span>Spent</span><b class="num">{x.costL !== null ? lek(x.costL) : '—'}</b></div>
      <div><span>From its sales</span><b class="num">{lek(x.payoutL)}</b>{#if x.unpaidL > 0}<small>{lek(x.unpaidL)} not paid</small>{/if}</div>
      <div><span>{netL === null ? 'Result' : netL >= 0 ? 'Covered' : x.inHand ? 'At risk' : 'Lost'}</span>
        <b class="num" class:ok={netL !== null && netL >= 0} class:bad={netL !== null && netL < 0}>{netL === null ? '—' : lek(netL, true)}</b></div>
    </div>
    {#if splits.length}<p class="tiny muted pad">{partner ? 'These tickets\' money as a whole' : 'The whole lot\'s money'}: the share above says each one's.</p>{/if}
    <ReviewCard r={review} />

    {#if isTickets}
      <div class="sechead"><h3 class="section-title">Tickets · {x.qty}</h3>
        <span class="headbtns">
          {#if withPdf}<button class="btn small" onclick={saveAll} disabled={busy || savingAll} aria-label="Save all the lot's ticket PDFs as one PDF file">
            <Icon name="download" size={16} /> {savingAll ? 'Saving…' : withPdf === x.tickets.length ? 'Save all PDFs' : `Save ${withPdf} PDFs`}</button>{/if}
          {#if chosen.size}<button class="btn small" onclick={() => (chosen = new Set())}>Clear {chosen.size}</button>{/if}
        </span></div>
      <div class="box tix">
        {#each x.tickets as e (e.ticket.id)}
          {@const t = e.ticket}
          <div class="tk" class:picked={chosen.has(t.id)}>
            <div class="tkrow">
              <input type="checkbox" class="pickbox" checked={chosen.has(t.id)} onchange={() => pickT(t.id)} aria-label="Tick {seatLine(t)}" />
              <button class="grow plainbtn" onclick={() => openEdit(t)} aria-expanded={panel === 'edit:' + t.id}>
                <b>{seatLine(t)}{t.sectorText ? ` · ${t.sectorText}` : ''}</b>
                <small>{t.serial || 'no number'}{Number(t.price) > 0 ? ` · ${money(t.price, t.currency)}` : ''}{e.listings.length ? ` · on ${e.listings.map(l => '#' + String(l.id).slice(-5) + (l.market === 'stubhub' ? ' StubHub' : '') + (l.partner ? ` (${l.owner}'s)` : '')).join(', ')}` : ''}{t.shareId ? ' · shared' : ''}{e.splitTo ? ` · ${whoseTicket(e)}` : ''}{e.who ? ` · for ${whoName(e.who)}` : ''}</small>
                <span class="stl"><StatusPill status={e.status.key} badges={e.status.badges} />{#if e.guess}<small class="guess">{e.state === 'reserved' ? 'which are reserved? pick them on the listing' : 'which sold? pick them'}</small>{/if}</span>
              </button>
              {#if t.filePath}
                <button class="ib" onclick={() => run(() => viewTicket(t.id))} aria-label="View the PDF of {seatLine(t)}"><Icon name="eye" size={18} /></button>
                <button class="ib" onclick={() => share(t)} disabled={busy} aria-label="Share the PDF of {seatLine(t)}"><Icon name="share" size={18} /></button>
              {:else if t.delivery === 'mobile'}
                {#if isReceived(t)}<small class="gone">transfer came</small>
                {:else if partner}<small class="gone">transfer not come yet</small>
                {:else}<button class="btn small" onclick={() => receive([t.id], true)} disabled={busy}>Came</button>{/if}
              {:else}<small class="gone">{t.fileGoneAt ? 'PDF deleted after the event' : 'no PDF yet'}</small>{/if}
            </div>
            {#if panel === 'edit:' + t.id && td && partner}
              <!-- a teammate's ticket: theirs to change; its PDF is yours to read, save and share -->
              <div class="tkedit" use:reveal={ticketId === t.id ? 'center' : ''}>
                <p class="tiny muted pin">{S.label(e.status.key)}{t.serial ? ` · ${t.serial}` : ''}{t.sectorText ? ` · ${t.sectorText}` : ''}. {p.owner} bought it: only they change it.</p>
                <div class="sellbtns wrapbtns">
                  {#if t.filePath}<button class="btn small" onclick={() => run(() => downloadTicket(t.id))} disabled={busy}><Icon name="download" size={16} /> Save PDF</button>
                  {:else}<small class="tiny muted">No PDF yet: {p.owner} adds it.</small>{/if}
                </div>
              </div>
            {:else if panel === 'edit:' + t.id && td}
              <div class="tkedit" use:reveal={ticketId === t.id ? 'center' : ''}>
                <label class="field"><span>Status{e.status.pinned ? ' · set by hand' : ''}</span>
                  <select class="input" value={e.status.key} onchange={ev0 => pinTo(e, ev0.currentTarget.value)} disabled={busy}>
                    {#each S.STAGES as s (s.key)}<option value={s.key}>{s.label}{s.key === e.status.worked ? ' (worked out)' : ''}</option>{/each}
                  </select></label>
                {#if e.status.pinned}
                  <p class="tiny muted pin">Set by hand: the facts say {S.label(e.status.worked).toLowerCase()}. Once they change, it follows them again. <button class="inl" onclick={() => pinTo(e, null)} disabled={busy}>Clear</button></p>
                {:else}
                  <p class="tiny muted pin">Worked out from the ticket, its listings, its sale and the event. Pick another to set it by hand.</p>
                {/if}
                {#if !t.shareId}
                  <WhoseField label="Whose" ticket who={ticketMark(t)} lotWho={W.whoOf(p)} team={v.team} names={v.namesUsed} disabled={busy}
                    onpick={w => setMark('ticket', [t.id], w)} />
                {/if}
                <div class="two">
                  <label class="field"><span>Comes</span>
                    <select class="input" value={t.delivery} onchange={ev0 => deliverBy([t.id], ev0.currentTarget.value)} disabled={busy}>
                      {#each S.DELIVERY as d (d.key)}<option value={d.key}>{d.key === 'pdf' ? 'As a PDF' : 'Mobile transfer'}</option>{/each}
                    </select></label>
                  {#if t.delivery === 'mobile'}
                    <div class="field"><span>{isReceived(t) ? 'It came' : 'Not come yet'}</span>
                      <button class="btn" onclick={() => receive([t.id], !isReceived(t))} disabled={busy}>{isReceived(t) ? 'Not yet, after all' : 'It came'}</button></div>
                  {:else}
                    <div class="field"><span>{t.filePath || t.fileGoneAt ? 'It came' : 'Not come yet'}</span>
                      <small class="tiny muted">{t.filePath || t.fileGoneAt ? 'with its PDF' : 'it comes with its PDF: Add PDF, below, or Upload PDF for the lot'}</small></div>
                  {/if}
                </div>
                <div class="two">
                  <label class="field"><span>Row</span><input class="input" bind:value={td.row} autocomplete="off" /></label>
                  <label class="field"><span>Seat</span><input class="input" bind:value={td.seat} autocomplete="off" /></label>
                  <label class="field"><span>Ticket number</span><input class="input" bind:value={td.serial} autocomplete="off" /></label>
                </div>
                <label class="field"><span>Sector as printed</span><input class="input" bind:value={td.sectorText} autocomplete="off" /></label>
                <div class="sellbtns wrapbtns">
                  {#if t.filePath}<button class="btn small" onclick={() => run(() => downloadTicket(t.id))} disabled={busy}><Icon name="download" size={16} /> Save PDF</button>{/if}
                  <label class="btn small filebtn"><Icon name="file" size={16} /> {t.filePath ? 'Replace PDF' : 'Add PDF'}<input type="file" accept="application/pdf,.pdf" onchange={ev0 => replacePdf(t, ev0)} /></label>
                  <button class="btn small danger" onclick={() => dropTicket(t)} disabled={busy || x.qty < 2} aria-label="Delete this ticket"><Icon name="trash" size={16} /></button>
                  <button class="btn small primary grow1" onclick={() => saveTicket(t)} disabled={busy}>Save</button>
                </div>
              </div>
            {/if}
          </div>
        {/each}
      </div>
      {#if fillRest && !partner}
        <div class="restbar">
          <span class="grow">Seat {fillRest.after} saved. {fillRest.list.length === 1 ? 'The ticket after it has' : `The ${fillRest.list.length} tickets after it have`} no seat.</span>
          <button class="btn small primary" onclick={fillTheRest} disabled={busy}>Fill the rest: {fillRest.list[0].seat}{fillRest.list.length > 1 ? `–${fillRest.list[fillRest.list.length - 1].seat}` : ''}</button>
          <button class="btn small" onclick={() => (fillRest = null)} aria-label="No, leave them blank"><Icon name="close" size={16} /></button>
        </div>
      {/if}
      {#if chosen.size}
        <div class="sellbtns wrapbtns">
          <button class="btn small" onclick={openList} disabled={busy || !sellable.length}>Put on listing</button>
          {#if chosenE.some(e => e.listings.length)}<button class="btn small" onclick={takeOffListings} disabled={busy}>Take off</button>{/if}
          <button class="btn small" onclick={() => (panel = panel === 'sale' ? '' : 'sale')} disabled={busy || !sellable.length}>Sold in a sale</button>
          {#if chosenE.some(e => e.ticket.saleId)}<button class="btn small" onclick={notSold} disabled={busy}>Not sold</button>{/if}
          {#if !partner && chosenE.some(e => !e.ticket.saleId && !e.other && !e.ticket.shareId)}<button class="btn small" onclick={() => openShare()} disabled={busy}>Share…</button>{/if}
        </div>
      {:else}
        <p class="tiny muted pad">Tick tickets to put them on a listing or mark them sold{partner ? '' : ', or to share them with a teammate who bought them with you'}. Tap one for its details and its PDF.
          {#if !partner && !splits.length && x.tickets.some(e => !e.ticket.saleId && !e.other)}<button class="inl" onclick={() => openShare()} disabled={busy}>Share the whole lot</button>{/if}</p>
      {/if}

      {#if noPdf.length && !frozen && !partner}
        <!-- tickets waiting for their PDF: its pages fill them in -->
        <div class="upl">
          <span class="grow"><b>{noPdf.length === x.qty ? 'Got the PDF?' : `${plural(noPdf.length, 'ticket')} still without PDF`}</b>
            <small>Upload it: each page goes on its ticket (by its number, else row and seat, else in order). Part of it is fine: the rest keep waiting.</small></span>
          <button class="btn small" onclick={uploadPdf} disabled={busy}><Icon name="file" size={16} /> Upload PDF</button>
        </div>
      {/if}
      {#if notCame.length > 1 && !partner}
        <div class="upl">
          <span class="grow"><b>{plural(notCame.length, 'transfer')} not come yet</b><small>Mobile transfers: tap Came on each, or all at once.</small></span>
          <button class="btn small" onclick={() => receive(notCame.map(e => e.ticket.id), true)} disabled={busy}>All came</button>
        </div>
      {/if}

      {#if panel === 'list'}
        <div class="sellbox" use:reveal={'start'}>
          <h3 class="section-title">Put {plural(sellable.length, 'ticket')} on</h3>
          <div class="box">
            {#each putOn as o (o.l.id)}
              {@const n = sellable.filter(e => !o.here.has(e.ticket.id)).length}
              <div class="line">
                <span class="grow"><b>{listingLine(o.l)} · {marketOf(o.l)}</b>
                  <small>{o.l.tickets ?? '?'} listed · {o.held} of your tickets on it{o.room !== Infinity ? ` · room for ${o.room}` : ''}</small></span>
                <button class="btn small" onclick={() => putOnListing(o)} disabled={busy || !n || n > o.room}>{n > o.room ? `${o.room} fit` : `Put ${n}`}</button>
              </div>
            {:else}<p class="tiny muted pad">No active listing for this event yet. Once a PC reads it, it shows here.</p>{/each}
          </div>
          <p class="tiny muted pad">A ticket goes on one active listing per market, and a listing takes no more unsold tickets than it lists.</p>
          <!-- StubHub is typed by hand: nothing reads it -->
          <h3 class="section-title">Or a new StubHub listing</h3>
          <div class="box shnew">
            <label class="field"><span>StubHub's listing number</span>
              <input class="input" bind:value={shNo} inputmode="numeric" autocomplete="off" placeholder="as StubHub shows it" /></label>
            <div class="two">
              <label class="field"><span>Price a ticket (if you know it)</span>
                <input class="input num" type="text" inputmode="decimal" use:decimal bind:value={shPrice} /></label>
              <label class="field"><span>Currency</span>
                <select class="input" bind:value={shCur}>{#each P.CURRENCIES as c}<option value={c}>{c}</option>{/each}</select></label>
            </div>
            <button class="btn small primary" onclick={newStubhub} disabled={busy || !shNo.trim() || !sellable.length}>Put {plural(sellable.length, 'ticket')} on StubHub</button>
          </div>
          <p class="tiny muted pad">The same tickets can stay on viagogo too. Once one side sells, the other must come down: the app and the PCs alarm every minute until it does.</p>
          <button class="btn" onclick={() => (panel = '')}>Cancel</button>
        </div>
      {:else if panel === 'share' && sh}
        <!-- teammates who bought these with you: each one's share, the cost split by it -->
        <div class="sellbox" use:reveal={'start'}>
          <h3 class="section-title">Share {plural(sh.ids.length, 'ticket')}</h3>
          <div class="box">
            <div class="line"><span class="grow"><b>You</b><small>you bought them: the first ticket sold is yours</small></span>
              <Stepper value={sh.qty[v.me] || 0} min={1} max={sh.ids.length} label="your share" onchange={n => (sh.qty = Object.assign({}, sh.qty, { [v.me]: n }))} /></div>
            {#each v.team.filter(x => !x.me) as m (m.userId)}
              <div class="line">
                <label class="grow mate"><input type="checkbox" checked={sh.qty[m.userId] > 0} onchange={() => toggleMate(m.userId)} /> <b>{m.name}</b></label>
                {#if sh.qty[m.userId] > 0}
                  <Stepper value={sh.qty[m.userId]} min={1} max={sh.ids.length} label="{m.name}'s share" onchange={n => (sh.qty = Object.assign({}, sh.qty, { [m.userId]: n }))} />
                {/if}
              </div>
            {:else}<p class="tiny muted pad">Nobody else is on the team yet.</p>{/each}
          </div>
          <p class="tiny" class:warn={shTotal !== sh.ids.length} class:muted={shTotal === sh.ids.length}>
            {shTotal === sh.ids.length ? `${plural(sh.ids.length, 'ticket')}: the cost is split by these shares, and sold tickets go round you all in this order, you first.` : `The shares add up to ${shTotal}: make them ${sh.ids.length}.`}</p>
          <p class="tiny muted pad">Each of you can list them on your own viagogo and StubHub. Whoever sells first, every one of you hears at once, and the alarm rings until they are off everyone's listings.</p>
          <div class="sellbtns">
            <button class="btn" onclick={() => { panel = ''; sh = null; }} disabled={busy}>Cancel</button>
            <button class="btn primary grow1" onclick={saveSharing} disabled={busy || shTotal !== sh.ids.length || shPeople.length < 2}>{busy ? 'Saving…' : 'Share'}</button>
          </div>
        </div>
      {:else if panel === 'sale'}
        <div class="sellbox" use:reveal={'start'}>
          <h3 class="section-title">Sold in which sale?</h3>
          <div class="box">
            {#each salesHere as y (y.s.id)}
              <div class="line">
                <span class="grow"><b>#{String(y.s.id).slice(-5)} · {plural(y.s.tickets || 0, 'ticket')}{y.s.section ? ` · ${secText(y.s.section)}` : ''}{y.s.row ? ` row ${y.s.row}` : ''}</b>
                  <small>sold {soldDate(y.s)}{y.s.seats ? ` · seats ${y.s.seats}` : ''}{y.picked ? ` · ${y.picked} picked` : ''}</small>
                  <small>{saleRefs(y.s)}</small></span>
                <button class="btn small" onclick={() => markSold(y)} disabled={busy || y.picked + sellable.length > (y.s.tickets || Infinity)}>These {sellable.length}</button>
              </div>
            {:else}<p class="tiny muted pad">No viagogo sale for this event yet. Sold outside viagogo? Add sale, below.</p>{/each}
          </div>
          <button class="btn" onclick={() => (panel = '')}>Cancel</button>
        </div>
      {/if}
    {:else if placing && f}
      <div class="sellbox" use:reveal={'start'}>
        {@render placement()}
        <div class="sellbtns">
          <button class="btn" onclick={() => (placing = false)} disabled={busy}>Cancel</button>
          <button class="btn primary grow1" onclick={savePlace} disabled={busy || room < 0}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </div>
    {:else}
    <div class="sechead"><h3 class="section-title">On viagogo · {x.on.reduce((n, o) => n + o.qty, 0)}</h3>
      {#if !frozen}<button class="btn small" onclick={startPlace} disabled={busy || selling}>Change</button>{/if}</div>
    {#if x.on.length}
      <div class="box" use:reveal={fresh === 'on'}>
        {#each x.on as o (o.listing ? o.listing.id : o.listingId)}
          {#if o.listing}
            <button class="line link" onclick={() => openListing(o.listing.id)}>
              <span class="grow"><b>{listingLine(o.listing)}</b>
                <small>{o.qty} of this lot{o.sold ? ` · ${o.sold} sold` : ''}{o.listed ? ` · ${o.listed} listed` : ''}{!['active', 'pending'].includes(o.listing.statusKind) ? ` · ${String(o.listing.status || '').toLowerCase()}` : ''}{o.listing.uploaded ? ' · uploaded' : ''}</small></span>
              <Icon name="chev" size={18} />
            </button>
          {:else}
            <div class="line"><span class="grow"><b>#{String(o.listingId).slice(-5)}</b><small>{o.qty} of this lot · listing no longer read</small></span></div>
          {/if}
        {/each}
      </div>
    {:else}<p class="tiny muted pad">On no listing.{frozen ? '' : ' Change puts its tickets on a viagogo listing.'}</p>{/if}
    {#if !frozen}
      <div class="upl">
        <span class="grow"><b>Got the PDF?</b><small>Upload it: each ticket is kept with its own file, and listings and sales say which ticket.</small></span>
        <button class="btn small" onclick={uploadPdf} disabled={busy}><Icon name="file" size={16} /> Upload PDF</button>
      </div>
      <!-- a lot that still counts its tickets: make them now, each waiting for what it comes as -->
      <div class="upl">
        <span class="grow"><b>No PDF yet?</b><small>Make its {plural(x.qty, 'ticket')} now, put where the lot says they went{x.seats ? ', with its seats' : ''}. Each waits for
          <select class="inlsel" bind:value={makeAs} aria-label="How its tickets come"><option value="pdf">its PDF</option><option value="mobile">its mobile transfer</option></select>.</small></span>
        <button class="btn small" onclick={make} disabled={busy}>Make tickets</button>
      </div>
    {/if}
    {/if}

    {#if x.sales.length}
      <h3 class="section-title">Sales · {x.sales.reduce((n, o) => n + o.qty, 0)}</h3>
      <div class="box">
        {#each x.sales as o, i (o.sale.id + ':' + o.via)}
          {@const lst = o.sale.listingId ? listingOf(o.sale.listingId) : null}
          <div class="line sale" use:reveal={fresh === 's:' + o.sale.id}>
            {#if lst}
              <button class="grow plainbtn" onclick={() => openListing(lst.id)}>
                <b>Sale {i + 1} · {plural(o.qty, 'ticket')}{o.qty < (o.sale.tickets || 0) ? ` of ${o.sale.tickets}` : ''}{o.sale.section ? ` · ${secText(o.sale.section)}` : ''}{o.sale.row ? ` row ${o.sale.row}` : ''}</b>
                <small>sold {soldDate(o.sale)} · {o.sale.money && Number.isFinite(o.sale.money.payoutL) ? lek(o.sale.money.payoutL) : money(o.sale.amount, o.sale.currency)} · {isPaid(o.sale) ? 'paid' : 'not paid'}</small>
                <small>{saleRefs(o.sale)} ›</small>
              </button>
            {:else}
              <span class="grow">
                <b>Sale {i + 1} · {plural(o.qty, 'ticket')}{o.qty < (o.sale.tickets || 0) ? ` of ${o.sale.tickets}` : ''}{o.sale.section ? ` · ${secText(o.sale.section)}` : ''}{o.sale.row ? ` row ${o.sale.row}` : ''}</b>
                <small>sold {soldDate(o.sale)} · {o.sale.money && Number.isFinite(o.sale.money.payoutL) ? lek(o.sale.money.payoutL) : money(o.sale.amount, o.sale.currency)} · {isPaid(o.sale) ? 'paid' : 'not paid'}{o.via === 'hand' ? ' · put here by hand' : ''}{o.sale.partner ? ` · ${o.sale.owner}'s sale` : ''}</small>
                <small>{saleRefs(o.sale)}</small>
              </span>
            {/if}
            {#if isTickets || frozen}
              {#if o.note}<span class="seatnote">seats {o.note}{o.via === 'guess' ? '?' : ''}</span>{/if}
            {:else}
              <input class="input seat" value={o.note} onchange={e => saveNote(o.sale.id, e.currentTarget.value)}
                autocomplete="off" placeholder="seats" aria-label="Seats of sale {i + 1}" />
            {/if}
          </div>
        {/each}
      </div>
      {#if !isTickets && !frozen}<p class="tiny muted pad">Type which seats each sale took; it saves when you leave the box.</p>{/if}
    {/if}

    {#if x.other.length}
      <h3 class="section-title">Sold outside viagogo · {x.elsewhere}</h3>
      <div class="box">
        {#each x.other as o (o.id)}
          <div class="line" use:reveal={fresh === 'o:' + o.id}>
            <span class="grow"><b>{plural(o.qty, 'ticket')}{o.where ? ` · ${o.where}` : ''}</b>
              <small>{o.on ? shortDate(o.on) + ' · ' : ''}{Number(o.price) > 0 ? `${money(o.price, o.currency)} each` : 'no price'}{Number(o.lek) > 0 && o.currency !== 'ALL' ? ` · ${lek(o.lek)}${o.lekAuto ? ' at the day\'s rate' : ' received'}` : ''}{o.seats ? ` · seats ${o.seats}` : ''}</small></span>
            {#if o.by && o.by !== v.me}<small class="seatnote">by {nameOfUser(o.by)}</small>{/if}
            {#if !frozen && (!partner || o.by === v.me)}<button class="x" onclick={() => dropSale(o)} disabled={busy} aria-label="Remove this sale"><Icon name="trash" size={16} /></button>{/if}
          </div>
        {/each}
      </div>
    {/if}

    {#snippet footer()}
      {#if frozen}
        <button class="btn danger" onclick={remove} disabled={busy} aria-label="Delete lot"><Icon name="trash" size={18} /> Delete</button>
      {:else if partner}
        <!-- a teammate's lot: they edit it; you record a sale of the shared tickets -->
        <button class="btn primary block" onclick={startSell} disabled={busy || selling || (sellMax < 1 && !(openSales.length && freeRoom))}>{sellMax < 1 ? 'All sold' : 'Add sale'}</button>
      {:else}
        <button class="btn" onclick={startEdit} disabled={busy || placing || selling}><Icon name="edit" size={18} /> Edit</button>
        <button class="btn primary block" onclick={startSell} disabled={busy || selling || placing || (sellMax < 1 && !(openSales.length && freeRoom))}>{sellMax < 1 ? 'All sold' : 'Add sale'}</button>
      {/if}
      <button class="btn close" onclick={() => router.closeSheet()} aria-label="Close"><Icon name="down" size={18} /></button>
    {/snippet}
  </Sheet>
{:else if f && (ev || g)}
  <Sheet title={p ? 'Edit lot' : 'Add lot'}>
    <p class="muted small ev">{evName}{limit ? ` · ${limit} per account` : ''}{!ev ? ' · viagogo' : ''}</p>

    <div class="box">
      {#if isTickets}<div class="line"><span>Tickets</span><Stepper value={f.qty} min={Math.max(1, lotOf.qty - spareN)} max={999} label="tickets in the lot" onchange={n => (f.qty = n)} /></div>
      {:else}<div class="line"><span>Tickets</span><Stepper value={f.qty} max={999} onchange={setQty} /></div>{/if}
      {#if !p}
        <label class="line"><span>They come</span>
          <select class="input mini" bind:value={f.delivery}><option value="pdf">as a PDF</option><option value="mobile">by mobile transfer</option></select></label>
      {/if}
      <!-- a hand-made event's sectors are its venue's sections; none: typed, as on viagogo -->
      {#if ev && (ev.hasSite || ev.sectors.length)}
        {#if ev.hasSite}<label class="line"><span>Request</span>
          <select class="input mini" value={f.requestId} onchange={e => pickRequest(e.currentTarget.value)}>
            <option value="">none</option>
            {#each requests as r (r.id)}<option value={r.id}>#{r.num} {r.code} ×{r.qty}{r.client ? ' · ' + r.client : ''}</option>{/each}
          </select></label>{/if}
        <label class="line"><span>Sector</span>
          <select class="input mini" value={f.sectorId} onchange={e => pickSector(e.currentTarget.value)}>
            <option value="">—</option>
            {#each ev.sectors as s (s.id)}<option value={s.id}>{s.code}{s.price ? ` · ${money(s.price.amount, s.price.currency)}` : ''}</option>{/each}
          </select></label>
      {:else}
        <label class="line"><span>Section</span><input class="input mini" bind:value={f.section} autocomplete="off" placeholder="as on viagogo" /></label>
      {/if}
      <label class="line"><span>Seats</span><input class="input mini" value={f.assigned.seats} oninput={e => typeSeats(e.currentTarget.value)} onchange={seatsDone}
        autocomplete="off" placeholder={p ? 'e.g. row 5, 10-20' : 'e.g. row 5, 20: the first seat'} /></label>
    </div>
    {#if seatsSay}<p class="tiny pad seatsay" class:muted={seatsSay.ok} class:low={!seatsSay.ok}>{seatsSay.text}</p>{/if}

    <div class="two">
      <label class="field"><span>Face value a ticket</span><input class="input num" type="text" inputmode="decimal" use:decimal value={f.price} oninput={e => typedPrice(e.currentTarget.value)} placeholder="—" /></label>
      <label class="field"><span>Currency</span>
        <select class="input" bind:value={f.currency}>{#each P.CURRENCIES as c}<option value={c}>{c}</option>{/each}</select></label>
    </div>
    {#if autoPrice && priceAuto && f.price !== ''}<p class="tiny muted src">{SOURCE[autoPrice.source]}{autoPrice.range ? ` (${money(autoPrice.range[0], autoPrice.currency)} – ${money(autoPrice.range[1], autoPrice.currency)})` : ''}</p>{/if}
    <PaidField bind:paid={f.paid} face={f.price} qty={f.qty} currency={f.currency} />
    <SpentField bind:total={f.spentAll} bind:auto={f.spentAuto} autoL={formAutoL} qty={f.qty} foreign={formMoney ? formMoney.paid : null} currency={f.currency} day={f.boughtOn} />
    {#if !id}<ExpectField bind:value={f.expectPayout} currency={f.currency} qty={f.qty} costL={f.spentAuto ? formAutoL : f.spentAll} day={f.boughtOn} />{/if}
    <h3 class="section-title">Account</h3>
    <div class="accounts" role="radiogroup" aria-label="Account">
      {#each rows as r (r.account.id)}
        <button type="button" role="radio" aria-checked={f.accountId === r.account.id} class="acc" class:on={f.accountId === r.account.id} class:full={r.full}
          onclick={() => (f.accountId = r.account.id)}>
          <span class="tick" aria-hidden="true">{f.accountId === r.account.id ? '✓' : ''}</span>
          <span class="grow"><b>{r.account.email}</b>{#if r.account.firstName || r.account.lastName}<small>{[r.account.firstName, r.account.lastName].filter(Boolean).join(' ')}</small>{/if}</span>
          <span class="used num" class:bad={r.over}>{usedText(r)}</span>
          {#if limit}<span class="left num" class:zero={r.full}>{r.full ? 'full' : `${r.left} left`}</span>{/if}
        </button>
      {/each}
      <div class="new">
        <input class="input" type="email" inputmode="email" autocapitalize="off" autocomplete="off" spellcheck="false"
          placeholder={rows.length ? 'Another email' : 'Your first buying email'} bind:value={newEmail}
          onkeydown={e => { if (e.key === 'Enter' && newEmail.trim()) addEmail(); }} />
        <button class="btn" onclick={addEmail} disabled={adding || !newEmail.trim()}><Icon name="plus" size={18} /> Save</button>
      </div>
    </div>

    {#if over}<p class="warn top">Over the limit: {acct.account.email} would have {after} of {limit}.</p>{/if}
    <div class="two">
      <label class="field"><span>Day bought</span><input class="input" type="date" bind:value={f.boughtOn} /></label>
      <label class="field"><span>Order number</span><input class="input" bind:value={f.orderRef} autocomplete="off" placeholder="—" /></label>
    </div>
    <SellerField bind:value={f.boughtFrom} />
    <label class="field"><span>Notes</span><input class="input" bind:value={f.notes} autocomplete="off" placeholder="—" /></label>
    {#if !p}{@render placement()}
    {:else if room < 0}<p class="warn top">{plural(placed, 'ticket')} of this lot are on listings, sales or sold: Tickets can't go below that.</p>{/if}

    {#if f.requestId}<p class="tiny muted pad">Once lots cover the request's tickets it turns Bought{f.price !== '' ? ', and takes what a ticket cost (fees in) if it has no price' : ''}.</p>{/if}

    {#snippet footer()}
      {#if p}<button class="btn danger" onclick={remove} disabled={busy} aria-label="Delete lot"><Icon name="trash" size={18} /></button>{/if}
      <button class="btn primary block" onclick={save} disabled={busy || !f.accountId || room < 0 || !!(formMoney && formMoney.problem)}>{busy ? 'Saving…' : p ? 'Save' : `Add ${plural(f.qty, 'ticket')}`}</button>
      {#if p}<button class="btn" onclick={() => (editing = false)} disabled={busy}>Cancel</button>
      {:else}<button class="btn close" onclick={() => router.closeSheet()} aria-label="Close"><Icon name="down" size={18} /></button>{/if}
    {/snippet}
  </Sheet>
{/if}

<style>
  .ev { margin: 0 0 4px; text-align: center; }
  .accounts { display: grid; gap: 6px; }
  .acc {
    display: flex; align-items: center; gap: 10px; width: 100%; min-height: 52px; padding: 8px 12px;
    border: 1.5px solid var(--line); border-radius: 12px; background: var(--panel); color: var(--ink);
    font: inherit; text-align: left; cursor: pointer;
  }
  .acc.on { border-color: var(--accent); background: var(--accent-soft); }
  .acc.full:not(.on) { opacity: .55; }
  .tick { width: 22px; height: 22px; border-radius: 50%; border: 1.5px solid var(--line); display: grid; place-items: center; font-size: 13px; font-weight: 800; color: var(--accent-ink); flex: none; }
  .acc.on .tick { background: var(--accent); border-color: var(--accent); }
  .grow { flex: 1; min-width: 0; display: grid; }
  .grow b { font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .grow small { color: var(--muted); font-size: 12.5px; }
  .used { font-size: 13.5px; color: var(--muted); white-space: nowrap; }
  .used.bad { color: var(--bad); font-weight: 700; }
  .left { font-size: 12.5px; font-weight: 700; color: var(--ok); background: var(--okbg); padding: 2px 8px; border-radius: 99px; white-space: nowrap; }
  .left.zero { color: var(--muted); background: var(--nonebg); }
  .new { display: flex; gap: 8px; margin-top: 2px; }
  .new .input { flex: 1; min-width: 0; }
  .box { background: var(--panel); border: 1px solid var(--line); border-radius: var(--r-card); padding: 0 14px; margin: 14px 0 12px; }
  /* whose its tickets are (selling for someone else) */
  .whose { padding: 10px 0 12px; border-top: 1px solid var(--line); }
  .whose p { margin: 6px 0 0; }
  .line { display: flex; align-items: center; justify-content: space-between; min-height: 52px; gap: 12px; }
  .line + .line { border-top: 1px solid var(--line); }
  .line.on { padding: 4px 0; }
  .more { width: 100%; border: 0; border-top: 1px solid var(--line); background: none; font: inherit; font-size: 14px; font-weight: 600; color: var(--accent); cursor: pointer; justify-content: flex-start; gap: 6px; }
  .line.on :global(.stepper) { background: var(--panel); flex: none; }
  .input.mini { width: auto; max-width: 62%; min-height: 40px; padding: 6px 10px; }
  .warn { margin: 0 0 10px; padding: 8px 10px; border-radius: 10px; background: var(--badbg); color: var(--bad); font-size: 14px; font-weight: 600; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px; }
  .pad { margin: 8px 4px 0; }
  .src { margin: -6px 4px 12px; }
  .seatsay { margin: -6px 4px 12px; }
  /* after a seat is saved: fill the blank ones after it */
  .restbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: -4px 0 12px; padding: 8px 10px; border-radius: 10px; background: var(--accent-soft); font-size: 13.5px; }
  .close { flex: none; margin-left: auto; }
  .note { margin: 12px 0 0; padding: 10px 12px; border-radius: 10px; background: var(--lowbg, var(--soft)); color: var(--ink); font-size: 13.5px; }
  .input.seat { flex: none; width: 34%; min-height: 40px; padding: 6px 10px; }
  .x { width: 36px; height: 36px; display: grid; place-items: center; border: 0; border-radius: 10px; background: none; color: var(--muted); cursor: pointer; }
  .warn.top { margin: 10px 0 0; }
  .line.sale { padding: 6px 0; }
  .sechead { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: 18px 0 8px; }
  .sechead h3 { margin: 0; }
  .sechead .btn { min-height: 32px; }
  .headbtns { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
  .inl { border: 0; background: none; padding: 0; font: inherit; font-weight: 700; color: var(--accent); cursor: pointer; }
  .note { margin: 0 0 12px; }
  .accounts { margin-bottom: 14px; }
  .hero { text-align: center; display: grid; gap: 4px; justify-items: center; margin: 0 0 10px; }
  .evlink { display: inline-flex; align-items: center; gap: 4px; border: 0; background: none; padding: 0; font: inherit; font-size: 14px; font-weight: 650; color: var(--accent); cursor: pointer; }
  .evlink.plain { color: var(--muted); margin: 0; }
  .big { margin: 2px 0 0; font-size: 24px; font-weight: 750; }
  .seats { margin: 0; font-size: 15px; font-weight: 600; }
  .hero .minibar { width: 100%; display: flex; height: 8px; border-radius: 4px; overflow: hidden; background: var(--softer); margin: 8px 0 2px; }
  .minibar i { display: block; height: 100%; }
  .sold { background: var(--s-ok); } .listed { background: var(--accent); } .reserved { background: var(--s-bought); } .unlisted { background: var(--s-low); } .gone { background: var(--s-none); }
  .counts { display: flex; justify-content: center; margin: 0; }
  .line > span:first-child:not(.grow) { color: var(--muted); }
  .line > b { font-weight: 600; text-align: right; min-width: 0; display: inline-flex; align-items: center; gap: 4px; }
  .ell { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: block !important; }
  .wrap { white-space: normal; }
  .link { width: 100%; border: 0; background: none; font: inherit; color: inherit; text-align: left; cursor: pointer; padding: 0; }
  .link :global(svg) { color: var(--muted); flex: none; }
  .plainbtn { border: 0; background: none; padding: 0; font: inherit; color: inherit; text-align: left; cursor: pointer; }
  /* the numbers: one strip, its cells split by lines (not boxes in the box) */
  .tiles { display: grid; grid-template-columns: repeat(3, 1fr); margin: 0 0 4px; border: 1px solid var(--line); border-radius: var(--r); overflow: hidden; }
  .tiles div { padding: 10px; display: grid; gap: 2px; min-width: 0; align-content: start; box-shadow: -1px 0 0 var(--line), 0 -1px 0 var(--line); }
  .tiles span, .tiles small { font-size: 12px; color: var(--muted); }
  .tiles b { font-size: 15px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ok { color: var(--ok); } .bad { color: var(--bad); }
  .sellbox { background: var(--panel); border: 1.5px solid var(--accent); border-radius: 14px; padding: 4px 12px 12px; margin: 0 0 12px; }
  .sellbox .box { background: var(--soft); }
  .sellbox .two { grid-template-columns: 1fr 1fr; }
  .shnew { padding: 12px 14px; display: grid; gap: 10px; }
  .shnew .two { margin-bottom: 0; }
  .sellbtns { display: flex; gap: 8px; }
  .wrapbtns { flex-wrap: wrap; margin: 8px 0 12px; }
  .tix { padding: 0 10px; }
  .tk + .tk { border-top: 1px solid var(--line); }
  .tk.picked { background: var(--accent-soft); margin: 0 -10px; padding: 0 10px; }
  .tkrow { display: flex; align-items: center; gap: 8px; min-height: 56px; }
  .tkrow .grow { display: grid; text-align: left; }
  .pickbox { width: 22px; height: 22px; flex: none; accent-color: var(--accent); margin: 0; }
  .ib { flex: none; width: 38px; height: 38px; display: grid; place-items: center; border: 0; border-radius: 10px; background: var(--panel); color: var(--accent); cursor: pointer; }
  .gone { flex: none; max-width: 30%; text-align: right; color: var(--muted); font-size: 11.5px; }
  .stl { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin-top: 3px; }
  .stl .guess { color: var(--low); font-weight: 650; }
  .tkedit { padding: 4px 0 12px; display: grid; gap: 10px; }
  .tkedit .pin { margin: -4px 2px 0; }
  .tkedit .two { margin: 0; }
  .filebtn { position: relative; overflow: hidden; display: inline-flex; align-items: center; gap: 6px; }
  .filebtn input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
  .upl { display: flex; align-items: center; gap: 10px; margin: 12px 0 0; padding: 10px 12px; border-radius: 12px; border: 1.5px dashed var(--line); }
  .upl .grow { display: grid; }
  .upl small { font-size: 12.5px; color: var(--muted); }
  .inlsel { border: 0; border-bottom: 1px dashed var(--accent); background: none; padding: 0 2px; font: inherit; font-weight: 650; color: var(--accent); }
  .seatnote { flex: none; font-size: 13px; color: var(--muted); }
  .mate { display: flex; align-items: center; gap: 8px; cursor: pointer; }
  .mate input { width: 20px; height: 20px; accent-color: var(--accent); }
  .grow1 { flex: 1; }
  .spentedit { padding: 10px 0 12px; border-top: 1px solid var(--line); }
  .tag { font-size: 11.5px; font-weight: 650; color: var(--muted); background: var(--panel); padding: 1px 7px; border-radius: 99px; }
  .tag.charged { color: var(--ok); background: var(--okbg); }
  .link:disabled { opacity: 1; cursor: default; }
  .input.auto::placeholder { color: var(--ink); opacity: .7; }
</style>
