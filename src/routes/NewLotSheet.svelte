<script>
  /* New Lot: the ticket PDF the site sent, read on the phone, becomes a lot
   * of tickets, one per page, each with its own PDF (private, yours alone).
   *
   *   1. pick the PDF, or several at once (a site that sends one PDF per
   *      ticket: their pages are one list, numbered on, lib/ticketpdf.js
   *      readPdfs; "Add PDFs" puts more in later), "Quick lot" (just the
   *      numbers: routes/QuickLotSheet.svelte), or "Skip, no PDF yet"
   *      (the lot's form: its tickets are made with it, each waiting for
   *      its PDF or transfer)
   *   2. its pages are read: event, sector, row, seat, ticket number, price
   *   3. everything comes filled in and stays editable; a page that is no
   *      ticket (a receipt) is left out, and can be put back
   *   4. the tickets bought and the pages kept must agree (one per page)
   *
   * With purchaseId it uploads the PDF into a counted lot instead: each page
   * comes ticked with where the lot said its tickets went (sold, sold
   * elsewhere, listed), in page order, to confirm; the lot then holds one
   * ticket a page and its counts go.
   *
   * Into a lot that has its tickets already (its PDF had not come), each
   * page comes matched to one of them (by its number, else row and seat,
   * else in order; lib/tickets.js matchPages), to confirm: it fills that
   * ticket in. Part of the PDF is fine; a page with no ticket left is a
   * ticket more for the lot.
   *
   * Its money (a new lot): Face value, one for the lot, filled from the
   * price the PDF reads (else the sector's) until you type it, and Paid,
   * what the order came to, fees in: the fees are worked out (ui/PaidField).
   * Spent (L): what the bank charged for the lot, in lek, auto (the total
   * paid at the rate of the day it was bought) until you type it (a lot
   * getting its PDF keeps the money it has; its tickets take its face value).
   *
   * A new lot's ticket boxes fill each other (lib/tickets.js followPages):
   * one nobody typed in, and the PDF did not read, follows the ticket before
   * it (its sector as printed, row and price, the next seat), shown muted.
   * Ticket 1's sector text picks the lot's Sector until you pick one; the
   * Sector picks its one open request until you pick one, and a request
   * picked brings its sector when none is set. One order number covers the
   * whole lot: tickets from two orders are two lots. */
  import { decimal } from '../lib/decimal.js';
  import Sheet from '../ui/Sheet.svelte';
  import Stepper from '../ui/Stepper.svelte';
  import Icon from '../ui/Icon.svelte';
  import SpentField from '../ui/SpentField.svelte';
  import PaidField from '../ui/PaidField.svelte';
  import ExpectField from '../ui/ExpectField.svelte';
  import EventPicker from '../ui/EventPicker.svelte';
  import SellerField from '../ui/SellerField.svelte';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { createTicketLot, uploadIntoLot, fillFromPdf, saveAccount } from '../lib/actions.js';
  import { buysOf, autoSpentOf } from '../lib/model.js';
  import { readPdfs, parseTicketPage, orderRefFromName, matchEvent, matchSector } from '../lib/ticketpdf.js';
  import { preTicksOf, matchPages, followPages, KEEP_PDF_DAYS } from '../lib/tickets.js';
  import { viewBytes, bytesOf } from '../lib/ticketfile.js';
  import { money, plural, codeText } from '../lib/fmt.js';

  let { purchaseId = null } = $props();
  const P = SK.profit;
  const into = $derived(!!purchaseId);
  const v = $derived(store.view);
  const inv = $derived(v ? v.inventory : null);
  /* the lot getting its PDF: a counted one, or one whose tickets wait for it (fill) */
  const lot0 = $derived(into && inv ? inv.lotById[purchaseId] || null : null);
  const fill = $derived(!!lot0 && lot0.kind === 'tickets');

  let step = $state('pick');                 // pick | reading | form
  let problem = $state('');
  let readingWhat = $state('');              // "tickets.pdf" or "4 files", while they are read
  let files = $state([]);                    // the PDFs in, in name order: [{ name, size }]
  let leftOut = $state([]);                  // the last pick's files left out, in words
  let addingPdfs = $state(false);            // Add PDFs: reading them
  /* one per page, numbered on over the files: { bytes, page, file, filePage, keep, ok, sectorText, row, seat, serial, price, eventAt, tick, to, how }
   * tick: where a counted lot's ticket went; to/how: the ticket it fills (fill), '' = a ticket more */
  let pages = $state([]);
  let f = $state(null);
  let want = $state(0);                      // tickets bought
  let busy = $state(false);

  const today = () => new Date().toISOString().slice(0, 10);
  /* events to pick from (ui/EventPicker.svelte: every event to come, past ones
   * on asking, + New event), and the viagogo ones you list or sold on that
   * nobody made an event of */
  const vgGroups = $derived(!inv ? [] : Object.values(inv.byKey).filter(x => !x.tracked && x.key.startsWith('vg:'))
    .map(x => ({ key: x.key, name: x.name, time: x.time, past: x.past })));

  const gkey = $derived(into ? (lot0 ? lot0.key : '') : f ? f.gkey : '');
  const ev = $derived(v && gkey ? v.events.find(e => e.key === gkey) || null : null);
  const g = $derived(inv && gkey ? inv.byKey[gkey] || null : null);
  const evName = $derived(ev ? ev.info.name : g ? g.name : '');
  const vgId = $derived(!ev && gkey.startsWith('vg:') ? gkey.slice(3) : '');
  const rows = $derived(!v ? [] : ev ? ev.buys.rows : gkey
    ? buysOf(v.accounts, v.purchases.map(x => Object.assign({}, x, { eventKey: inv.keyOf(x) })), gkey, null).rows
    : v.accounts.map(a => ({ account: a, qty: 0, left: null, full: false, over: false })));
  const limit = $derived(ev ? ev.buys.limit : null);
  const requests = $derived(v && ev ? v.requests.filter(r => r.eventKey === ev.key && !r.done) : []);

  const kept = $derived(pages.filter(x => x.keep));
  /* how many pages each PDF has, to say "page 2" only of a file with more than one */
  const perFile = $derived(pages.reduce((n, x) => { n[x.file] = (n[x.file] || 0) + 1; return n; }, {}));
  const mismatch = $derived(!!f && !fill && kept.length !== want);
  /* the face value in use: typed, else the first price the PDF read, else the sector's */
  const faceRead = $derived((kept.find(x => x.typed && x.typed.price && Number(x.price) > 0) || {}).price ?? '');
  const faceShown = $derived(!f ? '' : f.price !== '' ? f.price : String(faceRead || sectorPrice() || ''));
  const faceFrom = $derived(!f || f.price !== '' ? '' : faceRead ? ' · from the PDF' : faceShown ? ' · the sector\'s' : '');
  /* Paid until typed: the PDF's face values and fees added up, when it printed
   * a fee and a price on every ticket kept ('' = face value × tickets) */
  const paidRead = $derived.by(() => {
    if (!kept.length || !kept.every(x => x.typed && x.typed.price && Number(x.price) > 0) || !kept.some(x => Number(x.fee) > 0)) return '';
    return String(Math.round(kept.reduce((n, x) => n + Number(x.price) + (Number(x.fee) || 0), 0) * 100) / 100);
  });
  const paidIn = $derived(!f ? '' : f.paid !== '' ? f.paid : paidRead);
  /* face value and Paid -> face value, fees, the order's total */
  const lotMoney = $derived(f && !into ? P.lotMoney(faceShown, paidIn, kept.length, f.currency) : null);
  /* Spent while auto: the order's total at the rate of the day it was bought */
  const autoL = $derived(lotMoney ? autoSpentOf(store.mirror, { price: lotMoney.price, fees: lotMoney.fees, currency: f.currency, qty: kept.length, boughtOn: f.boughtOn }, []) : null);
  const foreign = $derived(lotMoney ? lotMoney.paid : null);
  /* an event more than 7 days gone: its PDFs would go at the next sync (lib/tickets.js) */
  const longPast = $derived.by(() => {
    const at = kept.map(x => Date.parse(x.eventAt)).find(Number.isFinite) ?? (ev && ev.time) ?? (g && g.time) ?? null;
    return at !== null && at + KEEP_PDF_DAYS * 86400000 < Date.now() ? at : null;
  });

  /* "TRIBUNA E206" -> "E206", as viagogo names a section */
  const sectionGuess = s => { const last = String(s || '').trim().split(/\s+/).pop() || ''; return /^[A-Z]{0,3}\d{1,4}$/i.test(last) ? last.toUpperCase() : String(s || '').trim(); };

  const isPdf = file => /pdf$/i.test(file.type) || /\.pdf$/i.test(file.name);
  const keyOf = file => `${file.name}\n${file.size}`;
  /* the files an input holds, the input emptied (so picking the same one again still counts) */
  const takeFiles = input => { const out = Array.from(input.files || []); input.value = ''; return out; };

  /* files picked -> the pages of the PDFs among them, numbered on after the
   * pages in already, and the files left out, in words (not a PDF, in
   * already, could not be read) */
  async function readFiles(picked) {
    const seen = new Set(files.map(keyOf));
    const notes = [], take = [];
    for (const file of picked) {
      if (!isPdf(file)) notes.push(`${file.name} is not a PDF`);
      else if (seen.has(keyOf(file))) notes.push(`${file.name} is in already`);
      else { seen.add(keyOf(file)); take.push(file); }
    }
    const list = await Promise.all(take.map(async file => ({ name: file.name, size: file.size, data: await bytesOf(file) })));
    const r = await readPdfs(list, { from: pages.length });
    return { pages: r.pages, files: r.read.map(x => ({ name: x.name, size: x.size })), notes: notes.concat(r.failed.map(x => `${x.name} could not be read (${x.why})`)) };
  }

  /* pages read -> the sheet's pages: one that is no ticket (a receipt) is
   * left out, unless no page in reads as one */
  function toPages(read, anyIn) {
    const parsed = read.map(x => parseTicketPage(x.text));
    const any = anyIn || parsed.some(x => x.ok);
    return {
      parsed,
      made: read.map((x, i) => {
        const y = parsed[i];
        return { bytes: x.bytes, page: x.page, file: x.file, filePage: x.filePage, keep: y.ok || !any, ok: y.ok, sectorText: y.sectorText, row: y.row, seat: y.seat,
          serial: y.serial, price: y.price ?? '', fee: y.fee || 0, eventAt: y.eventAt, tick: 'free', to: '', how: '',
          /* what the PDF read counts as typed: autofill leaves it */
          typed: { sectorText: !!y.sectorText, row: !!y.row, seat: !!y.seat, price: y.price !== null && y.price !== undefined && y.price !== '' } };
      })
    };
  }

  /* the first PDFs: read, and the form filled in from them */
  async function pick(e) {
    const picked = takeFiles(e.currentTarget);
    if (!picked.length) return;
    problem = '';
    readingWhat = picked.length === 1 ? picked[0].name : plural(picked.length, 'file');
    step = 'reading';
    const again = `Try ${picked.length > 1 ? 'others' : 'another'}${into ? '' : ', or skip'}.`;
    try {
      const r = await readFiles(picked);
      if (!r.pages.length) { problem = `${r.notes.join('; ') || 'No pages in it'}. ${again}`; step = 'pick'; return; }
      const { parsed, made } = toPages(r.pages, false);
      pages = made;
      files = r.files;
      leftOut = r.notes;
      setUp(parsed.find(x => x.ok) || parsed[0]);
      step = 'form';
    } catch (err) {
      problem = `That could not be read (${err.message}). ${again}`;
      step = 'pick';
    }
  }

  /* Add PDFs: their pages go after the ones in; the form stays as it is */
  async function addPdfs(e) {
    const picked = takeFiles(e.currentTarget);
    if (!picked.length) return;
    addingPdfs = true;
    try {
      const before = kept.length;
      const r = await readFiles(picked);
      const { made } = toPages(r.pages, pages.some(x => x.ok));
      pages = [...pages, ...made];
      files = [...files, ...r.files];
      leftOut = r.notes;
      if (into) { if (fill) rematch(); else retick(); }
      else { if (want === before) want = kept.length; follow(); }
      if (made.length) store.toast(`${plural(made.length, 'page')} added${r.notes.length ? `, ${plural(r.notes.length, 'file')} left out` : ''}`);
      else store.toast(`Nothing added: ${r.notes.join('; ')}`, { tone: 'bad' });
    } catch (err) {
      store.toast(`That could not be read (${err.message})`, { tone: 'bad' });
    } finally {
      addingPdfs = false;
    }
  }
  /* back to the start: other PDFs */
  function startOver() { step = 'pick'; pages = []; files = []; leftOut = []; f = null; }

  function setUp(x) {
    if (into) {
      if (!lot0) return;
      want = lot0.qty;
      f = { currency: x.currency || lot0.p.currency || 'ALL' };
      if (fill) rematch(); else retick();
      return;
    }
    const hit = v ? matchEvent(x, v.events.filter(e => !e.archived)) : null;
    const sec = hit ? matchSector(x.sectorText, hit.sectors) : null;
    f = {
      gkey: hit ? hit.key : '', sectorId: sec ? sec.id : '', section: hit ? '' : sectionGuess(x.sectorText), requestId: '',
      accountId: '', boughtOn: x.boughtOn || today(), orderRef: files.map(y => orderRefFromName(y.name)).find(Boolean) || '', notes: '',
      currency: x.currency || (hit ? hit.priceCurrency : 'ALL'), matched: !!hit, sectorMatched: !!sec,
      spentAll: null, spentAuto: true,
      /* the face value typed ('' = the PDF's, else the sector's) and what the order came to */
      price: '', paid: '',
      /* what you expect the whole lot to pay out (lot review, LR1) */
      expectPayout: '',
      /* Bought on: the event's ticket site, else where you bought last */
      boughtFrom: SK.events.sellerDefault(hit, v ? v.lastSeller : ''),
      /* picked or typed by hand: autofill leaves them */
      sectorPicked: false, sectionTyped: false, requestPicked: false
    };
    want = kept.length;
    pickAccount();
    autoRequest();
    follow();
  }

  /* ---- autofill (a new lot only: into a lot, an empty box keeps the ticket's own) ---- */
  const bySectors = () => !!(ev && (ev.hasSite || ev.sectors.length));
  /* the lot's sector on the price list, in the lot's currency: a first ticket's price */
  function sectorPrice() {
    const s = ev && f.sectorId ? ev.sectors.find(x => x.id === String(f.sectorId)) : null;
    return s && s.price && s.price.currency === f.currency ? String(s.price.amount) : '';
  }
  /* every box nobody typed follows the ticket before it; skip: the one being typed in */
  function follow(skip = null) {
    if (into || !f) return;
    followPages(kept, { firstPrice: sectorPrice(), skip });
  }
  /* a ticket box typed in: it stays as typed (empty: it follows again once you leave it) */
  function typeIn(pg, k, val) {
    pg[k] = val;
    pg.typed[k] = val !== '';
    if (k === 'sectorText' && kept[0] === pg) sectorFromText(val);
    follow({ page: pg.page, key: k });
  }
  /* ticket 1's sector as printed picks the lot's sector (or its section) until you pick one */
  function sectorFromText(text) {
    if (into || !f || !f.gkey) return;
    if (bySectors()) {
      if (f.sectorPicked) return;
      const s = matchSector(text, ev.sectors);
      if (s && s.id !== f.sectorId) { f.sectorId = s.id; f.sectorMatched = false; autoRequest(); }
    } else if (!f.sectionTyped) f.section = sectionGuess(text);
  }
  /* the sector picks its one open request, until you pick one */
  function autoRequest() {
    if (into || !f || f.requestPicked) return;
    const here = f.sectorId ? requests.filter(r => String(r.sec) === String(f.sectorId) && !r.bought) : [];
    f.requestId = here.length === 1 ? here[0].id : '';
  }
  function pickSector(sid) { f.sectorId = sid; f.sectorPicked = true; f.sectorMatched = false; autoRequest(); follow(); }
  /* a request picked brings its sector, when none is set */
  function pickRequest(rid) {
    f.requestId = rid;
    f.requestPicked = true;
    const r = requests.find(x => x.id === rid);
    if (r && !f.sectorId && r.sec !== null && r.sec !== undefined && r.sec !== '') { f.sectorId = String(r.sec); follow(); }
  }
  const auto = (pg, k) => !into && !pg.typed[k] && pg[k] !== '' && pg[k] !== null && pg[k] !== undefined;

  /* where the counted lot's tickets went, page by page */
  function retick() {
    const ticks = preTicksOf(lot0, kept.length);
    let k = 0;
    for (const pg of pages) pg.tick = pg.keep ? valueOf(ticks[k++]) : 'free';
  }
  /* which of the lot's tickets each kept page fills (lib/tickets.js matchPages) */
  function rematch() {
    const m = matchPages(kept, lot0.tickets.map(e => e.ticket));
    let k = 0;
    for (const pg of pages) {
      const r = pg.keep ? m[k++] : null;
      pg.to = r && r.ticketId ? r.ticketId : '';
      pg.how = r ? r.how : '';
    }
  }
  const seatLine = t => [t.row ? `Row ${t.row}` : '', t.seat ? `Seat ${t.seat}` : ''].filter(Boolean).join(' · ') || `Ticket ${t.page || '?'}`;
  const HOW = { serial: 'its number', seat: 'its row and seat', order: 'in order' };
  /* what a page can fill: a ticket of the lot, or a ticket more */
  const toOptions = $derived(!fill ? [] : [
    ...lot0.tickets.map(e => ({ value: e.ticket.id, label: `${seatLine(e.ticket)}${e.ticket.serial ? ' · ' + e.ticket.serial : ''} · ${e.ticket.filePath || e.ticket.fileGoneAt ? 'has its PDF: replaced' : 'no PDF yet'}` })),
    { value: '', label: 'A ticket more for the lot' }
  ]);
  const valueOf = t => (!t || t.kind === 'free' ? 'free' : t.kind === 'sale' ? 's:' + t.saleId : t.kind === 'other' ? 'o:' + t.otherId : 'l:' + t.listingId);
  function tickOf(val) {
    const [kind, id] = [String(val).slice(0, 2), String(val).slice(2)];
    if (kind === 's:') {
      const s = v.sales.find(x => x.id === id);
      return { kind: 'sale', saleId: id, listingId: s && s.listingId && v.listings.some(l => l.id === s.listingId) ? s.listingId : null };
    }
    if (kind === 'o:') return { kind: 'other', otherId: id };
    if (kind === 'l:') return { kind: 'listing', listingId: id };
    return { kind: 'free' };
  }
  /* what a page of the counted lot can be */
  const tickOptions = $derived.by(() => {
    if (!lot0 || !g) return [];
    const out = [{ value: 'free', label: 'In hand, on no listing' }];
    const seen = new Set();
    for (const s of lot0.sales) if (!seen.has(s.sale.id)) { seen.add(s.sale.id); out.push({ value: 's:' + s.sale.id, label: `Sold · sale #${String(s.sale.id).slice(-5)} (${plural(s.sale.tickets || 0, 'ticket')})`, max: s.sale.tickets || 0 }); }
    for (const x of lot0.other) out.push({ value: 'o:' + x.id, label: `Sold elsewhere${x.where ? ' · ' + x.where : ''} (${x.qty})` });
    for (const l of g.listings.filter(l => ['active', 'pending'].includes(l.statusKind))) {
      out.push({ value: 'l:' + l.id, label: `On listing #${String(l.id).slice(-5)} · ${codeText(l.code, l.section) || '?'} (${l.tickets ?? '?'} listed)`, max: l.tickets ?? Infinity });
    }
    return out;
  });
  /* no more pages on a sale or a listing than it holds */
  const tickProblem = $derived.by(() => {
    if (!into) return '';
    if (fill) {
      const to = kept.map(pg => pg.to).filter(Boolean);
      return new Set(to).size !== to.length ? 'Two pages are on the same ticket: give each its own.' : '';
    }
    const n = {};
    for (const pg of kept) n[pg.tick] = (n[pg.tick] || 0) + 1;
    for (const o of tickOptions) if (o.max !== undefined && (n[o.value] || 0) > o.max) return `${n[o.value]} pages are put on "${o.label}": it holds ${o.max}.`;
    return '';
  });

  function pickEvent(key) {
    f.gkey = key;
    f.sectorId = '';
    f.requestId = '';
    const e = v.events.find(x => x.key === key);
    f.boughtFrom = SK.events.sellerDefault(e, v.lastSeller);
    const first = kept[0] || pages[0];
    if (e && first) { const s = matchSector(first.sectorText, e.sectors); if (s) f.sectorId = s.id; }
    if (!e && first) f.section = sectionGuess(first.sectorText);
    f.sectorMatched = !!f.sectorId;
    f.sectorPicked = false; f.sectionTyped = false; f.requestPicked = false;
    pickAccount();
    autoRequest();
    follow();
  }
  function pickAccount() {
    if (f.accountId && rows.some(r => r.account.id === f.accountId)) return;
    f.accountId = ev && ev.buys.next ? ev.buys.next.account.id : rows[0] ? rows[0].account.id : '';
  }
  function toggle(pg) { pg.keep = !pg.keep; if (into) { if (fill) rematch(); else retick(); } else follow(); }

  let newEmail = $state('');
  let adding = $state(false);
  async function addEmail() {
    adding = true;
    try { const a = await saveAccount({ email: newEmail }); f.accountId = a.id; newEmail = ''; store.toast(`${a.email} saved`); }
    catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { adding = false; }
  }

  /* the old form: a lot that counts its tickets, its PDF later */
  function skip() { router.sheet = { kind: 'purchase' }; }
  /* Quick lot: just the numbers (routes/QuickLotSheet.svelte) */
  function quick() { router.sheet = { kind: 'quicklot' }; }

  async function save() {
    busy = true;
    try {
      /* one face value for the lot: its tickets take it (a lot filled in keeps its tickets' own) */
      const face = fill ? null : into ? lot0.p.price : lotMoney.price;
      const list = kept.map(x => ({
        bytes: x.bytes, page: x.page, sectorText: x.sectorText, sectorId: into ? lot0.p.sectorId : f.sectorId || null,
        row: x.row, seat: x.seat, serial: x.serial, price: face, currency: into ? lot0.p.currency : f.currency, eventAt: x.eventAt
      }));
      if (fill) {
        const n = await fillFromPdf(lot0.id, list, kept.map(x => x.to || null));
        const more = kept.filter(x => !x.to).length;
        store.toast(`${plural(n, 'page')} saved on the lot's tickets${more ? `, ${more} of them new` : ''}`);
        router.closeSheet();
      } else if (into) {
        await uploadIntoLot(lot0.id, list, kept.map(x => tickOf(x.tick)));
        store.toast(`${plural(list.length, 'ticket')} saved, each with its PDF`);
        router.closeSheet();
      } else {
        const p = await createTicketLot({
          eventKey: ev ? ev.key : null, vgEventId: vgId, eventTitle: evName, accountId: f.accountId, sectorId: f.sectorId,
          section: f.section, requestId: f.requestId, boughtOn: f.boughtOn, boughtFrom: f.boughtFrom, orderRef: f.orderRef, notes: f.notes, currency: f.currency,
          price: lotMoney.price, paid: paidIn, spentAll: f.spentAll, spentAuto: f.spentAuto, expectPayout: f.expectPayout
        }, list);
        store.toast(`Lot saved: ${plural(list.length, 'ticket')}, each with its PDF`);
        router.sheet = { kind: 'purchase', id: p.id };
      }
    } catch (e) {
      store.toast(e.message, { tone: 'bad' });
    } finally {
      busy = false;
    }
  }
  const usedText = r => (limit ? `${r.qty} / ${limit}` : `${r.qty} bought`);
  const ready = $derived(!!f && !busy && kept.length > 0 && !mismatch && !tickProblem && (into ? !!lot0 : !!f.gkey && !!f.accountId && !(lotMoney && lotMoney.problem)));
</script>

{#if v}
  <Sheet title={into ? 'Upload PDF' : 'New Lot'}>
    {#if step === 'pick'}
      <p class="muted small center">{into && lot0 ? `${evName} · ${codeText(lot0.code, lot0.p && lot0.p.section) || 'no section'} · ${plural(lot0.qty, 'ticket')}` : 'The PDFs the ticket site sent you: one page is one ticket.'}</p>
      <label class="drop">
        <Icon name="file" size={30} />
        <b>Choose the ticket PDFs</b>
        <small>One PDF with every ticket, or one PDF per ticket: pick them all at once. Read here on the phone. Each page is kept as its own PDF, for you alone, until 7 days after the event.</small>
        <input type="file" accept="application/pdf,.pdf" multiple onchange={pick} />
      </label>
      {#if problem}<p class="warn">{problem}</p>{/if}
      {#if !into}
        <button class="btn block quick" onclick={quick}><Icon name="plus" size={18} /> Quick lot: just the numbers</button>
        <p class="tiny muted pad">Tickets, event, sector, buy price and payout. Nothing else.</p>
        <button class="btn block skipbtn" onclick={skip}>Skip, no PDF yet</button>
        <p class="tiny muted pad">The lot gets its tickets at once, each waiting for its PDF (or its mobile transfer). Upload the PDF into the lot when it comes.</p>
      {/if}
    {:else if step === 'reading'}
      <p class="reading muted">Reading {readingWhat}…</p>
    {:else if f}
      <p class="muted small center">{files.length === 1 ? files[0].name : plural(files.length, 'PDF')} · {plural(pages.length, 'page')}</p>
      {#if leftOut.length}<p class="note">Left out: {leftOut.join('; ')}.</p>{/if}

      {#if !into}
        <div class="field"><span>Event{f.matched ? ' · from the PDF' : ''}</span>
          <EventPicker compact value={f.gkey} extra={vgGroups} onpick={pickEvent} /></div>
        {#if !f.matched && (kept[0] || pages[0])}<p class="tiny muted pad">The PDF says "{(kept[0] || pages[0]).eventAt ? (kept[0] || pages[0]).eventAt.replace('T', ' ') : 'no date'}". Pick the event it is for.</p>{/if}

        {#if f.gkey}
          <div class="box">
            <!-- a hand-made event's sectors are its venue's sections; none: typed, as on viagogo -->
            {#if ev && (ev.hasSite || ev.sectors.length)}
              <label class="line"><span>Sector{f.sectorPicked || !f.sectorId ? '' : f.sectorMatched ? ' · from the PDF' : ' · from ticket 1'}</span>
                <select class="input mini" value={f.sectorId} onchange={e => pickSector(e.currentTarget.value)}>
                  <option value="">—</option>
                  {#each ev.sectors as s (s.id)}<option value={s.id}>{s.code}{s.price ? ` · ${money(s.price.amount, s.price.currency)}` : ''}</option>{/each}
                </select></label>
              <label class="line"><span>Request</span>
                <select class="input mini" value={f.requestId} onchange={e => pickRequest(e.currentTarget.value)}>
                  <option value="">none</option>
                  {#each requests as r (r.id)}<option value={r.id}>#{r.num} {r.code} ×{r.qty}{r.client ? ' · ' + r.client : ''}</option>{/each}
                </select></label>
            {:else}
              <label class="line"><span>Section</span><input class="input mini" value={f.section} oninput={e => { f.section = e.currentTarget.value; f.sectionTyped = f.section !== ''; }} autocomplete="off" placeholder="as on viagogo" /></label>
            {/if}
          </div>

          <h3 class="section-title">Account</h3>
          <div class="accounts" role="radiogroup" aria-label="Account">
            {#each rows as r (r.account.id)}
              <button type="button" role="radio" aria-checked={f.accountId === r.account.id} class="acc" class:on={f.accountId === r.account.id} class:full={r.full}
                onclick={() => (f.accountId = r.account.id)}>
                <span class="tick" aria-hidden="true">{f.accountId === r.account.id ? '✓' : ''}</span>
                <span class="grow"><b>{r.account.email}</b></span>
                <span class="used num" class:bad={r.over}>{usedText(r)}</span>
              </button>
            {/each}
            <div class="new">
              <input class="input" type="email" inputmode="email" autocapitalize="off" autocomplete="off" spellcheck="false"
                placeholder={rows.length ? 'Another email' : 'Your first buying email'} bind:value={newEmail}
                onkeydown={e => { if (e.key === 'Enter' && newEmail.trim()) addEmail(); }} />
              <button class="btn" onclick={addEmail} disabled={adding || !newEmail.trim()}><Icon name="plus" size={18} /> Save</button>
            </div>
          </div>

          <div class="two">
            <label class="field"><span>Day bought</span><input class="input" type="date" bind:value={f.boughtOn} /></label>
            <label class="field"><span>Order number</span><input class="input" bind:value={f.orderRef} autocomplete="off" placeholder="—" /></label>
          </div>
          {#key f.gkey}<SellerField bind:value={f.boughtFrom} />{/key}
          <label class="field"><span>Notes</span><input class="input" bind:value={f.notes} autocomplete="off" placeholder="—" /></label>
        {/if}
      {/if}

      <div class="box">
        {#if fill}<div class="line"><span>Tickets in the lot</span><b class="num">{lot0.qty} · {plural(lot0.tickets.filter(e => !e.ticket.filePath && !e.ticket.fileGoneAt).length, 'without PDF')}</b></div>
        {:else}<div class="line"><span>{into ? 'Tickets in the lot' : 'Tickets bought'}</span><Stepper value={want} min={1} max={999} onchange={n => (want = n)} /></div>{/if}
        <label class="line"><span>Currency</span>
          <select class="input mini" bind:value={f.currency} onchange={() => follow()}>{#each P.CURRENCIES as c}<option value={c}>{c}</option>{/each}</select></label>
      </div>
      {#if !into && kept.length}
        <label class="field"><span>Face value a ticket ({f.currency}){faceFrom}</span>
          <input class="input num" class:auto={f.price === ''} type="text" inputmode="decimal" use:decimal value={f.price}
            placeholder={faceShown || '—'} oninput={e => (f.price = e.currentTarget.value)} /></label>
        <PaidField bind:paid={f.paid} paidShown={paidRead} face={faceShown} qty={kept.length} currency={f.currency} />
        <SpentField bind:total={f.spentAll} bind:auto={f.spentAuto} {autoL} qty={kept.length} {foreign} currency={f.currency} day={f.boughtOn} />
        {#if kept.length > 1}<p class="tiny muted pad spentnote">A Spent you type is shared evenly over the tickets.</p>{/if}
        <ExpectField bind:value={f.expectPayout} currency={f.currency} qty={kept.length} costL={f.spentAuto ? autoL : f.spentAll} day={f.boughtOn} />
      {/if}
      {#if mismatch}
        <div class="warn">
          {files.length > 1 ? 'The PDFs have' : 'The PDF has'} {plural(kept.length, 'ticket')}{into ? ', the lot' : ', you bought'} {want}. A lot of tickets holds one per page.
          {#if kept.length}<button class="btn small" onclick={() => (want = kept.length)}>{into ? 'Make the lot' : 'Make it'} {kept.length}</button>{/if}
        </div>
      {/if}

      {#if longPast}
        <p class="note">This event was {new Date(longPast).toLocaleDateString()}. PDFs are kept until {KEEP_PDF_DAYS} days after their event, so these are deleted at the next sync; the tickets stay.</p>
      {/if}

      <h3 class="section-title">Tickets · {kept.length} of {plural(pages.length, 'page')}</h3>
      {#if !into && kept.length > 1}<p class="tiny muted pad follownote">A box you leave empty follows the ticket before it (the next seat, the same row and sector), shown in grey. Type over it to change it.</p>{/if}
      {#each pages as pg (pg.page)}
        <div class="page" class:off={!pg.keep}>
          <div class="phead">
            <label class="keep"><input type="checkbox" checked={pg.keep} onchange={() => toggle(pg)} />
              <span class="pname">Page {pg.page}{pg.ok ? '' : ' · not read as a ticket'}
                {#if files.length > 1}<small>{pg.file}{perFile[pg.file] > 1 ? ` · page ${pg.filePage}` : ''}</small>{/if}</span></label>
            <button class="btn small" onclick={() => viewBytes(pg.bytes)} aria-label="View page {pg.page}"><Icon name="eye" size={16} /> View</button>
          </div>
          {#if pg.keep}
            <div class="grid">
              <label class="field wide"><span>Sector as printed</span><input class="input" class:auto={auto(pg, 'sectorText')} value={pg.sectorText}
                oninput={e => typeIn(pg, 'sectorText', e.currentTarget.value)} onchange={() => follow()} autocomplete="off" /></label>
              <label class="field"><span>Row</span><input class="input" class:auto={auto(pg, 'row')} value={pg.row}
                oninput={e => typeIn(pg, 'row', e.currentTarget.value)} onchange={() => follow()} autocomplete="off" /></label>
              <label class="field"><span>Seat</span><input class="input" class:auto={auto(pg, 'seat')} value={pg.seat}
                oninput={e => typeIn(pg, 'seat', e.currentTarget.value)} onchange={() => follow()} autocomplete="off" /></label>
              <label class="field wide"><span>Ticket number</span><input class="input" bind:value={pg.serial} autocomplete="off" /></label>
            </div>
            {#if fill}
              <label class="field"><span>Fills{pg.to && HOW[pg.how] ? ` · matched by ${HOW[pg.how]}` : ''}</span>
                <select class="input" bind:value={pg.to}>{#each toOptions as o (o.value)}<option value={o.value}>{o.label}</option>{/each}</select></label>
            {:else if into}
              <label class="field"><span>Where it went</span>
                <select class="input" bind:value={pg.tick}>{#each tickOptions as o (o.value)}<option value={o.value}>{o.label}</option>{/each}</select></label>
            {/if}
          {/if}
        </div>
      {/each}
      <label class="btn block addpdf" class:off={addingPdfs || busy}>
        <Icon name="plus" size={18} /> {addingPdfs ? 'Reading…' : 'Add PDFs'}
        <input type="file" accept="application/pdf,.pdf" multiple onchange={addPdfs} disabled={addingPdfs || busy} />
      </label>
      <p class="tiny muted pad">A ticket that came in a PDF of its own: add it here, its pages go after these.</p>
      {#if tickProblem}<p class="warn">{tickProblem}</p>{/if}
      {#if fill}<p class="tiny muted pad">Each page fills the ticket it is on, with what the page says (an empty box leaves the ticket's own). Tickets no page is on keep waiting for theirs.</p>
      {:else if into}<p class="tiny muted pad">Ticked from what the lot said, in page order: change any that is not right. The lot's counts then go; its tickets say it all.</p>{/if}
    {/if}

    {#snippet footer()}
      {#if step === 'form' && f}
        <button class="btn" onclick={startOver} disabled={busy || addingPdfs}>Other PDFs</button>
        <button class="btn primary block" onclick={save} disabled={!ready}>{busy ? 'Saving…' : `Save ${plural(kept.length, 'ticket')}`}</button>
      {:else}
        <button class="btn close" onclick={() => router.closeSheet()} aria-label="Close"><Icon name="down" size={18} /></button>
      {/if}
    {/snippet}
  </Sheet>
{/if}

<style>
  .center { text-align: center; margin: 0 0 10px; }
  .drop { position: relative; display: grid; justify-items: center; gap: 6px; padding: 26px 16px; margin: 0 0 12px; border: 1.5px dashed var(--accent); border-radius: 14px; background: var(--accent-soft); color: var(--accent); text-align: center; cursor: pointer; }
  .drop b { color: var(--ink); font-size: 16px; }
  .drop small { color: var(--muted); font-size: 12.5px; max-width: 34ch; }
  .drop input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
  .skipbtn { margin-top: 14px; }
  .reading { text-align: center; padding: 30px 0; }
  .note { margin: 0 0 10px; padding: 10px 12px; border-radius: 10px; background: var(--lowbg, var(--soft)); color: var(--low); font-size: 13.5px; }
  .warn { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 10px; padding: 8px 10px; border-radius: 10px; background: var(--badbg); color: var(--bad); font-size: 14px; font-weight: 600; }
  .pad { margin: 8px 4px 0; }
  .box { background: var(--panel); border: 1px solid var(--line); border-radius: var(--r-card); padding: 0 14px; margin: 12px 0; }
  .line { display: flex; align-items: center; justify-content: space-between; min-height: 52px; gap: 12px; }
  .line + .line { border-top: 1px solid var(--line); }
  .line > span:first-child { color: var(--muted); }
  .input.mini { width: auto; max-width: 62%; min-height: 40px; padding: 6px 10px; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px; }
  .accounts { display: grid; gap: 6px; margin-bottom: 14px; }
  .acc { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 52px; padding: 8px 12px; border: 1.5px solid var(--line); border-radius: 12px; background: var(--panel); color: var(--ink); font: inherit; text-align: left; cursor: pointer; }
  .acc.on { border-color: var(--accent); background: var(--accent-soft); }
  .acc.full:not(.on) { opacity: .55; }
  .tick { width: 22px; height: 22px; border-radius: 50%; border: 1.5px solid var(--line); display: grid; place-items: center; font-size: 13px; font-weight: 800; color: var(--accent-ink); flex: none; }
  .acc.on .tick { background: var(--accent); border-color: var(--accent); }
  .grow { flex: 1; min-width: 0; display: grid; }
  .grow b { font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .used { font-size: 13.5px; color: var(--muted); white-space: nowrap; }
  .used.bad { color: var(--bad); font-weight: 700; }
  .new { display: flex; gap: 8px; margin-top: 2px; }
  .new .input { flex: 1; min-width: 0; }
  .page { background: var(--panel); border: 1px solid var(--line); border-radius: var(--r-card); padding: 10px 12px; margin: 0 0 10px; display: grid; gap: 10px; }
  .page.off { opacity: .6; }
  .phead { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .keep { display: flex; align-items: center; gap: 8px; font-weight: 650; }
  .keep { min-width: 0; }
  .keep input { width: 22px; height: 22px; accent-color: var(--accent); margin: 0; flex: none; }
  .pname { display: grid; min-width: 0; }
  .pname small { color: var(--muted); font-size: 12.5px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .addpdf { position: relative; overflow: hidden; margin-top: 2px; }
  .addpdf.off { opacity: .5; }
  .addpdf input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .grid .wide { grid-column: span 2; }
  .close { flex: none; margin-left: auto; }
  .spentnote { margin: -6px 4px 12px; }
  .follownote { margin: -4px 4px 10px; }
  /* filled in from the ticket before it: still yours to type over */
  .input.auto { color: var(--muted); font-style: italic; }
  /* the face value standing in its box: the PDF's or the sector's, to be typed over */
  .input.num.auto::placeholder { color: var(--ink); opacity: .7; font-style: normal; }
</style>
