<script>
  /* Quick lot: a lot with only what matters, like a calculator. How many
   * tickets, the event, the sector, the face value a ticket, what the order
   * came to (Paid, fees in: the fees are worked out, ui/PaidField) and what
   * viagogo paid out a ticket; under them, what that comes to (paid, payout,
   * profit, in lek at today's rate). Nothing else is asked:
   *
   *   account      the suggested one (the next with room for this event);
   *                change it on the lot (Edit) if it is not right
   *   day bought   today; Spent auto at today's rate
   *   payout       the real payout of the sale, not a guess (that is the
   *                lot's Expected payout, untouched here): every ticket sold
   *                today at it, as a sale outside viagogo's lists (the lot's
   *                assigned.other: no listing or sale record needed), in its
   *                own currency (viagogo pays in USD, EUR…; at first the one
   *                this event is listed in, else the one you used last, else
   *                the buy currency), in lek at the rate of its day. It counts
   *                as sold and its money is in the profit everywhere. Empty:
   *                not sold yet (Add sale on the lot, later)
   *   tickets      a count, by choice (lib/lots.js isQuick): no ticket rows,
   *                no PDFs, no listings or sales, so it never asks to make
   *                its tickets. The lot can still get them later (Make
   *                tickets, Upload PDF), and Edit shows every box.
   *
   * Opened from New Lot (its first step). */
  import { decimal } from '../lib/decimal.js';
  import Sheet from '../ui/Sheet.svelte';
  import Stepper from '../ui/Stepper.svelte';
  import Icon from '../ui/Icon.svelte';
  import EventPicker from '../ui/EventPicker.svelte';
  import PaidField from '../ui/PaidField.svelte';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { savePurchase, saveAccount } from '../lib/actions.js';
  import { buysOf, autoSpentOf, lekOn } from '../lib/model.js';
  import { money, lek, plural } from '../lib/fmt.js';

  const P = SK.profit;
  const v = $derived(store.view);
  const inv = $derived(v ? v.inventory : null);
  const today = new Date().toISOString().slice(0, 10);

  /* events to pick from, and the viagogo ones you list or sold on that nobody made an event of */
  const vgGroups = $derived(!inv ? [] : Object.values(inv.byKey).filter(x => !x.tracked && x.key.startsWith('vg:'))
    .map(x => ({ key: x.key, name: x.name, time: x.time, past: x.past })));

  let gkey = $state('');
  let qty = $state(1);
  let sectorId = $state('');
  let section = $state('');
  let price = $state('');
  let priceAuto = $state(true);              // the face value is the sector's until you type one
  let paid = $state('');                     // what the order came to, fees in ('' = no fees)
  let currency = $state('ALL');
  let payout = $state('');                   // a ticket's, after viagogo's fee, in payCurrency
  let payCur = $state('');                   // picked by hand ('' = the default below)
  const LAST_PAY = 'st.quickPayCurrency';
  const lastPay = (() => { try { return localStorage.getItem(LAST_PAY) || ''; } catch (e) { return ''; } })();
  let busy = $state(false);

  const ev = $derived(v && gkey ? v.events.find(e => e.key === gkey) || null : null);
  const g = $derived(inv && gkey ? inv.byKey[gkey] || null : null);
  const evName = $derived(ev ? ev.info.name : g ? g.name : '');
  const vgId = $derived(!ev && gkey.startsWith('vg:') ? gkey.slice(3) : '');
  /* the payout's currency: picked, else the event's listings', else the last picked, else the buy currency */
  const listedIn = $derived(g ? ((g.listings || []).find(l => P.CURRENCIES.includes(l.currency)) || {}).currency || '' : '');
  const payCurrency = $derived(payCur || listedIn || (P.CURRENCIES.includes(lastPay) ? lastPay : '') || currency);
  /* a hand-made event's sectors are its venue's sections; none: typed, as on viagogo */
  const bySectors = $derived(!!(ev && (ev.hasSite || ev.sectors.length)));

  /* the account: the next with room for this event, else the first */
  const buys = $derived(!v || !gkey ? null : ev ? ev.buys
    : buysOf(v.accounts, v.purchases.map(x => Object.assign({}, x, { eventKey: inv.keyOf(x) })), gkey, null));
  const acct = $derived(buys ? buys.next || buys.rows[0] || null : null);
  const limit = $derived(buys ? buys.limit : null);
  const after = $derived(acct ? acct.qty + qty : 0);
  const over = $derived(!!limit && after > limit);

  const priceOf = sid => (ev && sid ? (ev.sectors.find(s => s.id === String(sid)) || {}).price || null : null);
  function pickEvent(key) {
    gkey = key;
    sectorId = '';
    section = '';
    const e = v.events.find(x => x.key === key);
    if (e && e.priceCurrency) currency = e.priceCurrency;
    if (priceAuto) price = '';
  }
  function pickSector(sid) {
    sectorId = sid;
    if (!priceAuto && price !== '') return;
    const pr = priceOf(sid);
    if (pr) { price = String(pr.amount); currency = pr.currency; priceAuto = true; }
    else price = '';
  }
  const typedPrice = val => { price = val; priceAuto = val === ''; };

  /* ---- the calculator line ---- */
  const n = x => (Number(x) > 0 ? Number(x) : null);
  /* face value and Paid -> face value, fees, the order's total */
  const lm = $derived(P.lotMoney(price, paid, qty, currency));
  const paidL = $derived(lm.price ? autoSpentOf(store.mirror, { price: lm.price, fees: lm.fees, currency, qty, boughtOn: today }, []) : null);
  const payoutAll = $derived(n(payout) ? Math.round(n(payout) * qty * 100) / 100 : null);
  const toL = (x, c) => (x === null ? null : c === 'ALL' ? x : lekOn(store.mirror, x, c, today));
  const payoutL = $derived(toL(payoutAll, payCurrency));
  const profitL = $derived(paidL !== null && payoutL !== null ? payoutL - paidL : null);
  const inLek = (x, c = currency) => (c === 'ALL' || x === null ? '' : ` ≈ ${lek(x)}`);
  /* the currencies with no rate saved for today, among the ones in use */
  const noRate = $derived([...new Set([
    lm.price && currency !== 'ALL' && paidL === null ? currency : '',
    payoutAll !== null && payCurrency !== 'ALL' && payoutL === null ? payCurrency : ''
  ].filter(Boolean))]);

  let newEmail = $state('');
  let adding = $state(false);
  async function addEmail() {
    adding = true;
    try { const a = await saveAccount({ email: newEmail }); newEmail = ''; store.toast(`${a.email} saved`); }
    catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { adding = false; }
  }

  async function save() {
    busy = true;
    try {
      await savePurchase({
        eventKey: ev ? ev.key : null, vgEventId: vgId, eventTitle: evName, accountId: acct.account.id, qty,
        sectorId: bySectors ? sectorId : '', section: bySectors ? '' : section, requestId: '',
        price, paid, currency, boughtOn: today, orderRef: '', notes: '',
        spentAll: null, spentAuto: true,
        /* the payout typed: every ticket sold today at it (its lek: at the rate of its day) */
        assigned: { listings: {}, sales: {}, seats: '', notes: {}, quick: true,
          other: payoutAll === null ? [] : [{ qty, price: n(payout), currency: payCurrency, on: today, where: 'viagogo', seats: '' }] }
      });
      if (payCur) { try { localStorage.setItem(LAST_PAY, payCur); } catch (e) { /* private mode */ } }
      store.toast(`Quick lot saved: ${plural(qty, 'ticket')}${payoutAll !== null ? ', sold' : ''} on ${acct.account.email}${limit ? ` · ${Math.max(0, limit - after)} left` : ''}`);
      router.closeSheet();
    } catch (e) {
      store.toast(e.message, { tone: 'bad' });
    } finally {
      busy = false;
    }
  }
  const ready = $derived(!!v && !busy && !!gkey && !!acct && qty >= 1 && !lm.problem);
</script>

{#if v}
  <Sheet title="Quick lot">
    <p class="muted small center">Just the numbers: no PDFs, no listings, no order. Add them later on the lot if you want.</p>

    <div class="field"><span>Event</span>
      <EventPicker compact={!!gkey} value={gkey} extra={vgGroups} onpick={pickEvent} /></div>

    {#if gkey}
      <div class="box">
        <div class="line"><span>Tickets</span><Stepper value={qty} min={1} max={999} label="tickets in the lot" onchange={x => (qty = x)} /></div>
        {#if bySectors}
          <label class="line"><span>Sector</span>
            <select class="input mini" value={sectorId} onchange={e => pickSector(e.currentTarget.value)}>
              <option value="">—</option>
              {#each ev.sectors as s (s.id)}<option value={s.id}>{s.code}{s.price ? ` · ${money(s.price.amount, s.price.currency)}` : ''}</option>{/each}
            </select></label>
        {:else}
          <label class="line"><span>Section</span><input class="input mini" bind:value={section} autocomplete="off" placeholder="as on viagogo" /></label>
        {/if}
      </div>

      <div class="two">
        <label class="field"><span>Face value a ticket</span>
          <input class="input num" type="text" inputmode="decimal" use:decimal value={price} oninput={e => typedPrice(e.currentTarget.value)} placeholder="—" /></label>
        <label class="field"><span>Currency</span>
          <select class="input" bind:value={currency}>{#each P.CURRENCIES as c}<option value={c}>{c}</option>{/each}</select></label>
      </div>
      <PaidField bind:paid face={price} {qty} {currency} />
      <div class="two payout">
        <label class="field"><span>Payout a ticket: what viagogo paid</span>
          <input class="input num" type="text" inputmode="decimal" use:decimal bind:value={payout} placeholder="—" /></label>
        <label class="field"><span>Paid out in</span>
          <select class="input" value={payCurrency} onchange={e => (payCur = e.currentTarget.value)}>{#each P.CURRENCIES as c}<option value={c}>{c}</option>{/each}</select></label>
      </div>
      <p class="tiny muted pad paynote">{payoutAll !== null ? `Saved as sold today: all ${qty}, at this payout.` : 'Empty: not sold yet. Add the sale on the lot when it sells.'}</p>

      <div class="box calc" aria-live="polite">
        <div class="line"><span>Paid</span>
          <b class="num">{lm.paid ? `${qty} × ${money(lm.price, currency)}${lm.fees > 0 ? ` + ${money(lm.fees, currency)} fees` : ''} = ${money(lm.paid, currency)}${inLek(paidL)}` : '—'}</b></div>
        <div class="line"><span>Payout</span>
          <b class="num">{payoutAll !== null ? `${qty} × ${money(n(payout), payCurrency)} = ${money(payoutAll, payCurrency)}${inLek(payoutL, payCurrency)}` : '—'}</b></div>
        <div class="line"><span>Profit</span>
          <b class="num" class:good={profitL !== null && profitL > 0} class:bad={profitL !== null && profitL < 0}>
            {profitL !== null ? `${lek(profitL, true)}${qty > 1 ? ` · ${lek(profitL / qty, true)} a ticket` : ''}${paidL > 0 ? ` · ×${(payoutL / paidL).toFixed(1)} cost` : ''}`
              : noRate.length ? `no ${noRate.join(' or ')} rate saved for today` : '—'}</b></div>
      </div>

      {#if acct}
        <p class="tiny muted pad">On {acct.account.email}{limit ? ` · ${after} of ${limit} for this event` : ''}: the next account with room. Edit the lot to change it.</p>
        {#if over}<p class="warn">Over the limit: {acct.account.email} would have {after} of {limit}.</p>{/if}
      {:else}
        <p class="tiny muted pad">No buying account yet: save the email you buy with.</p>
        <div class="new">
          <input class="input" type="email" inputmode="email" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="Your buying email" bind:value={newEmail}
            onkeydown={e => { if (e.key === 'Enter' && newEmail.trim()) addEmail(); }} />
          <button class="btn" onclick={addEmail} disabled={adding || !newEmail.trim()}><Icon name="plus" size={18} /> Save</button>
        </div>
      {/if}
    {/if}

    {#snippet footer()}
      <button class="btn primary block" onclick={save} disabled={!ready}>{busy ? 'Saving…' : `Save ${plural(qty, 'ticket')}`}</button>
      <button class="btn close" onclick={() => router.closeSheet()} aria-label="Close"><Icon name="down" size={18} /></button>
    {/snippet}
  </Sheet>
{/if}

<style>
  .center { text-align: center; margin: 0 0 10px; }
  .box { background: var(--panel); border: 1px solid var(--line); border-radius: var(--r-card); padding: 0 14px; margin: 12px 0; }
  .line { display: flex; align-items: center; justify-content: space-between; min-height: 52px; gap: 12px; }
  .line + .line { border-top: 1px solid var(--line); }
  .line > span:first-child { color: var(--muted); }
  .input.mini { width: auto; max-width: 62%; min-height: 40px; padding: 6px 10px; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px; }
  .payout { margin-bottom: 4px; }
  .paynote { margin: 0 4px 8px; }
  .calc .line { min-height: 44px; }
  .calc b { font-weight: 650; text-align: right; }
  .calc b.good { color: var(--ok); }
  .calc b.bad { color: var(--bad); }
  .pad { margin: 8px 4px 0; }
  .warn { margin: 8px 0 0; padding: 8px 10px; border-radius: 10px; background: var(--badbg); color: var(--bad); font-size: 14px; font-weight: 600; }
  .new { display: flex; gap: 8px; margin-top: 6px; }
  .new .input { flex: 1; min-width: 0; }
  .close { flex: none; margin-left: auto; }
</style>
