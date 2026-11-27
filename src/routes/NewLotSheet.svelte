<script>
  /* New Lot: the ticket PDF the site sent, read on the phone, becomes a lot
   * of tickets, one per page, each with its own PDF (private, yours alone).
   *
   *   1. pick the PDF, or "Skip, no PDF yet" (the lot's form: its tickets
   *      are made with it, each waiting for its PDF or transfer)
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
   * Spent (L): what the bank charged for the lot, in lek, auto at the rate
   * of the day it was bought until you type it (a lot getting its PDF keeps
   * the Spent it has). */
  import Sheet from '../ui/Sheet.svelte';
  import Stepper from '../ui/Stepper.svelte';
  import Icon from '../ui/Icon.svelte';
  import SpentField from '../ui/SpentField.svelte';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { createTicketLot, uploadIntoLot, fillFromPdf, saveAccount } from '../lib/actions.js';
  import { buysOf, autoSpentOf } from '../lib/model.js';
  import { pageTexts, splitPages, parseTicketPage, orderRefFromName, matchEvent, matchSector } from '../lib/ticketpdf.js';
  import { preTicksOf, matchPages, KEEP_PDF_DAYS } from '../lib/tickets.js';
  import { viewBytes, bytesOf } from '../lib/ticketfile.js';
  import { money, plural, fromToday } from '../lib/fmt.js';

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
  let fileName = $state('');
  /* one per page: { bytes, page, keep, ok, sectorText, row, seat, serial, price, eventAt, tick, to, how }
   * tick: where a counted lot's ticket went; to/how: the ticket it fills (fill), '' = a ticket more */
  let pages = $state([]);
  let f = $state(null);
  let want = $state(0);                      // tickets bought
  let busy = $state(false);

  const today = () => new Date().toISOString().slice(0, 10);
  const t0 = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })();
  /* events to pick from: tracked ones still to come, and viagogo ones you list or sold on */
  const choices = $derived(!v || !inv ? [] : [
    /* the one the PDF matched stays on the list, even when its day is gone */
    ...v.events.filter(e => (!e.archived && (e.time === null || e.time >= t0)) || (f && e.key === f.gkey)).map(e => ({ key: e.key, name: e.info.name, num: e.num, time: e.time, site: e.siteLabel })),
    ...Object.values(inv.byKey).filter(x => !x.tracked && x.key.startsWith('vg:') && !x.past).map(x => ({ key: x.key, name: x.name || 'viagogo event', num: null, time: x.time, site: 'viagogo' }))
  ].sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity) || a.name.localeCompare(b.name)));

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
  const mismatch = $derived(!!f && !fill && kept.length !== want);
  /* Spent while auto: the kept pages' prices at the rate of the day it was bought */
  const keptPrices = $derived(f ? kept.map(x => ({ price: x.price, currency: f.currency })) : []);
  const autoL = $derived(f && !into ? autoSpentOf(store.mirror, { price: null, currency: f.currency, qty: kept.length, boughtOn: f.boughtOn }, keptPrices) : null);
  const foreign = $derived(kept.reduce((n, x) => n + (Number(x.price) || 0), 0));
  /* an event more than 7 days gone: its PDFs would go at the next sync (lib/tickets.js) */
  const longPast = $derived.by(() => {
    const at = kept.map(x => Date.parse(x.eventAt)).find(Number.isFinite) ?? (ev && ev.time) ?? (g && g.time) ?? null;
    return at !== null && at + KEEP_PDF_DAYS * 86400000 < Date.now() ? at : null;
  });

  /* "TRIBUNA E206" -> "E206", as viagogo names a section */
  const sectionGuess = s => { const last = String(s || '').trim().split(/\s+/).pop() || ''; return /^[A-Z]{0,3}\d{1,4}$/i.test(last) ? last.toUpperCase() : String(s || '').trim(); };

  async function pick(e) {
    const input = e.currentTarget;
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    if (!/pdf$/i.test(file.type) && !/\.pdf$/i.test(file.name)) { problem = 'That is not a PDF.'; return; }
    problem = '';
    fileName = file.name;
    step = 'reading';
    try {
      const data = await bytesOf(file);
      const [texts, files] = await Promise.all([pageTexts(data), splitPages(data)]);
      const parsed = texts.map(parseTicketPage);
      const any = parsed.some(x => x.ok);
      pages = files.map((bytes, i) => {
        const x = parsed[i] || parseTicketPage('');
        return { bytes, page: i + 1, keep: x.ok || !any, ok: x.ok, sectorText: x.sectorText, row: x.row, seat: x.seat, serial: x.serial,
          price: x.price ?? '', eventAt: x.eventAt, tick: 'free', to: '', how: '' };
      });
      if (!pages.length) throw new Error('it has no pages');
      setUp(parsed.find(x => x.ok) || parsed[0] || parseTicketPage(''));
      step = 'form';
    } catch (err) {
      problem = `That PDF could not be read (${err.message}). Try another${into ? '' : ', or skip'}.`;
      step = 'pick';
    }
  }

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
      accountId: '', boughtOn: x.boughtOn || today(), orderRef: orderRefFromName(fileName), notes: '',
      currency: x.currency || (hit ? hit.priceCurrency : 'ALL'), matched: !!hit, sectorMatched: !!sec,
      spentAll: null, spentAuto: true
    };
    want = kept.length;
    pickAccount();
  }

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
      out.push({ value: 'l:' + l.id, label: `On listing #${String(l.id).slice(-5)} · ${l.code || l.section || '?'} (${l.tickets ?? '?'} listed)`, max: l.tickets ?? Infinity });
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
    const first = kept[0] || pages[0];
    if (e && first) { const s = matchSector(first.sectorText, e.sectors); if (s) f.sectorId = s.id; }
    if (!e && first) f.section = sectionGuess(first.sectorText);
    f.sectorMatched = !!f.sectorId;
    pickAccount();
  }
  function pickAccount() {
    if (f.accountId && rows.some(r => r.account.id === f.accountId)) return;
    f.accountId = ev && ev.buys.next ? ev.buys.next.account.id : rows[0] ? rows[0].account.id : '';
  }
  function toggle(pg) { pg.keep = !pg.keep; if (into) { if (fill) rematch(); else retick(); } }

  let newEmail = $state('');
  let adding = $state(false);
  async function addEmail() {
    adding = true;
    try { const a = await saveAccount({ email: newEmail }); f.accountId = a.id; newEmail = ''; store.toast(`${a.email} saved`); }
    catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { adding = false; }
  }

  /* the old form: a lot that counts its tickets, its PDF later */
  function skip() { router.sheet = { kind: 'purchase' }; }

  async function save() {
    busy = true;
    try {
      const list = kept.map(x => ({
        bytes: x.bytes, page: x.page, sectorText: x.sectorText, sectorId: into ? lot0.p.sectorId : f.sectorId || null,
        row: x.row, seat: x.seat, serial: x.serial, price: x.price, currency: f.currency, eventAt: x.eventAt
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
          section: f.section, requestId: f.requestId, boughtOn: f.boughtOn, orderRef: f.orderRef, notes: f.notes, currency: f.currency,
          spentAll: f.spentAll, spentAuto: f.spentAuto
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
  const ready = $derived(!!f && !busy && kept.length > 0 && !mismatch && !tickProblem && (into ? !!lot0 : !!f.gkey && !!f.accountId));
</script>

{#if v}
  <Sheet title={into ? 'Upload PDF' : 'New Lot'}>
    {#if step === 'pick'}
      <p class="muted small center">{into && lot0 ? `${evName} · ${lot0.code || 'no section'} · ${plural(lot0.qty, 'ticket')}` : 'The PDF the ticket site sent you: one page is one ticket.'}</p>
      <label class="drop">
        <Icon name="file" size={30} />
        <b>Choose the ticket PDF</b>
        <small>Read here on the phone. Each page is kept as its own PDF, for you alone, until 7 days after the event.</small>
        <input type="file" accept="application/pdf,.pdf" onchange={pick} />
      </label>
      {#if problem}<p class="warn">{problem}</p>{/if}
      {#if !into}
        <button class="btn block" onclick={skip}>Skip, no PDF yet</button>
        <p class="tiny muted pad">The lot gets its tickets at once, each waiting for its PDF (or its mobile transfer). Upload the PDF into the lot when it comes.</p>
      {/if}
    {:else if step === 'reading'}
      <p class="reading muted">Reading {fileName}…</p>
    {:else if f}
      <p class="muted small center">{fileName} · {plural(pages.length, 'page')}</p>

      {#if !into}
        <label class="field"><span>Event{f.matched ? ' · from the PDF' : ''}</span>
          <select class="input" value={f.gkey} onchange={e => pickEvent(e.currentTarget.value)}>
            <option value="">Pick the event</option>
            {#each choices as c (c.key)}<option value={c.key}>{c.num ? `#${c.num} ` : ''}{c.name}{c.time !== null ? ` · ${fromToday(c.time)}` : ''} · {c.site}</option>{/each}
          </select></label>
        {#if !f.matched && (kept[0] || pages[0])}<p class="tiny muted pad">The PDF says "{(kept[0] || pages[0]).eventAt ? (kept[0] || pages[0]).eventAt.replace('T', ' ') : 'no date'}". Pick the event it is for.</p>{/if}

        {#if f.gkey}
          <div class="box">
            {#if ev}
              <label class="line"><span>Sector{f.sectorMatched ? ' · from the PDF' : ''}</span>
                <select class="input mini" bind:value={f.sectorId}>
                  <option value="">—</option>
                  {#each ev.sectors as s (s.id)}<option value={s.id}>{s.code}{s.price ? ` · ${money(s.price.amount, s.price.currency)}` : ''}</option>{/each}
                </select></label>
              <label class="line"><span>Request</span>
                <select class="input mini" bind:value={f.requestId}>
                  <option value="">none</option>
                  {#each requests as r (r.id)}<option value={r.id}>#{r.num} {r.code} ×{r.qty}{r.client ? ' · ' + r.client : ''}</option>{/each}
                </select></label>
            {:else}
              <label class="line"><span>Section</span><input class="input mini" bind:value={f.section} autocomplete="off" placeholder="as on viagogo" /></label>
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
            <label class="field"><span>Bought on</span><input class="input" type="date" bind:value={f.boughtOn} /></label>
            <label class="field"><span>Order number</span><input class="input" bind:value={f.orderRef} autocomplete="off" placeholder="—" /></label>
          </div>
          <label class="field"><span>Notes</span><input class="input" bind:value={f.notes} autocomplete="off" placeholder="—" /></label>
        {/if}
      {/if}

      <div class="box">
        {#if fill}<div class="line"><span>Tickets in the lot</span><b class="num">{lot0.qty} · {plural(lot0.tickets.filter(e => !e.ticket.filePath && !e.ticket.fileGoneAt).length, 'without PDF')}</b></div>
        {:else}<div class="line"><span>{into ? 'Tickets in the lot' : 'Tickets bought'}</span><Stepper value={want} min={1} max={999} onchange={n => (want = n)} /></div>{/if}
        <label class="line"><span>Currency</span>
          <select class="input mini" bind:value={f.currency}>{#each P.CURRENCIES as c}<option value={c}>{c}</option>{/each}</select></label>
      </div>
      {#if !into && kept.length}
        <SpentField bind:total={f.spentAll} bind:auto={f.spentAuto} {autoL} qty={kept.length} {foreign} currency={f.currency} day={f.boughtOn} />
        {#if kept.length > 1}<p class="tiny muted pad spentnote">A total you type is shared over the tickets by their price.</p>{/if}
      {/if}
      {#if mismatch}
        <div class="warn">
          The PDF has {plural(kept.length, 'ticket')}{into ? ', the lot' : ', you bought'} {want}. A lot of tickets holds one per page.
          {#if kept.length}<button class="btn small" onclick={() => (want = kept.length)}>{into ? 'Make the lot' : 'Make it'} {kept.length}</button>{/if}
        </div>
      {/if}

      {#if longPast}
        <p class="note">This event was {new Date(longPast).toLocaleDateString()}. PDFs are kept until {KEEP_PDF_DAYS} days after their event, so these are deleted at the next sync; the tickets stay.</p>
      {/if}

      <h3 class="section-title">Tickets · {kept.length} of {plural(pages.length, 'page')}</h3>
      {#each pages as pg (pg.page)}
        <div class="page" class:off={!pg.keep}>
          <div class="phead">
            <label class="keep"><input type="checkbox" checked={pg.keep} onchange={() => toggle(pg)} /> Page {pg.page}{pg.ok ? '' : ' · not read as a ticket'}</label>
            <button class="btn small" onclick={() => viewBytes(pg.bytes)} aria-label="View page {pg.page}"><Icon name="eye" size={16} /> View</button>
          </div>
          {#if pg.keep}
            <div class="grid">
              <label class="field wide"><span>Sector as printed</span><input class="input" bind:value={pg.sectorText} autocomplete="off" /></label>
              <label class="field"><span>Row</span><input class="input" bind:value={pg.row} autocomplete="off" /></label>
              <label class="field"><span>Seat</span><input class="input" bind:value={pg.seat} autocomplete="off" /></label>
              <label class="field wide"><span>Ticket number</span><input class="input" bind:value={pg.serial} autocomplete="off" /></label>
              <label class="field"><span>Price, fee in ({f.currency})</span><input class="input num" type="number" inputmode="decimal" min="0" step="any" bind:value={pg.price} /></label>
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
      {#if tickProblem}<p class="warn">{tickProblem}</p>{/if}
      {#if fill}<p class="tiny muted pad">Each page fills the ticket it is on, with what the page says (an empty box leaves the ticket's own). Tickets no page is on keep waiting for theirs.</p>
      {:else if into}<p class="tiny muted pad">Ticked from what the lot said, in page order: change any that is not right. The lot's counts then go; its tickets say it all.</p>{/if}
    {/if}

    {#snippet footer()}
      {#if step === 'form' && f}
        <button class="btn" onclick={() => { step = 'pick'; pages = []; f = null; }} disabled={busy}>Other PDF</button>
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
  .reading { text-align: center; padding: 30px 0; }
  .note { margin: 0 0 10px; padding: 10px 12px; border-radius: 10px; background: var(--lowbg, var(--soft)); color: var(--low); font-size: 13.5px; }
  .warn { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 10px; padding: 8px 10px; border-radius: 10px; background: var(--badbg); color: var(--bad); font-size: 14px; font-weight: 600; }
  .pad { margin: 8px 4px 0; }
  .box { background: var(--soft); border-radius: 12px; padding: 0 14px; margin: 12px 0; }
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
  .page { background: var(--soft); border-radius: 12px; padding: 10px 12px; margin: 0 0 10px; display: grid; gap: 10px; }
  .page.off { opacity: .6; }
  .phead { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .keep { display: flex; align-items: center; gap: 8px; font-weight: 650; }
  .keep input { width: 22px; height: 22px; accent-color: var(--accent); margin: 0; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .grid .wide { grid-column: span 2; }
  .close { flex: none; margin-left: auto; }
  .spentnote { margin: -6px 4px 12px; }
</style>
