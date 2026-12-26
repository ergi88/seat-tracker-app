<script>
  /* A deposit: a viagogo payout that reached your bank, kept in both
   * currencies, so its rate is the bank's own. Tick the sales it paid (one
   * currency); what came defaults to what they paid out, and any gap is
   * the fee. The lek is filled at the rate of the day it came until you
   * type what the bank credited. Once saved, those sales count at their
   * share of it, fee and all; until then they count at today's rate.
   *
   * Opened from the Money tab's Bank: new (currency, saleIds: ticked to
   * begin with) or an existing one (id). */
  import { decimal } from '../lib/decimal.js';
  import Sheet from '../ui/Sheet.svelte';
  import Icon from '../ui/Icon.svelte';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { saveDeposit, deleteDepositWithUndo } from '../lib/actions.js';
  import { lekOn } from '../lib/model.js';
  import { lek, money, plural, eventDate, eventDay, soldDate, saleSeats, saleRefs, secText } from '../lib/fmt.js';
  import EventName from '../ui/EventName.svelte';

  let { id = null, currency = null, saleIds = null } = $props();
  const P = SK.profit;
  const v = $derived(store.view);
  const d = $derived(id && v ? v.bank.deposits.find(x => x.id === id) || null : null);
  const today = () => new Date().toISOString().slice(0, 10);

  let f = $state(null);
  $effect(() => {
    if (f || !v || (id && !d)) return;
    if (d) {
      f = { receivedOn: d.receivedOn, currency: d.currency, picked: new Set(d.sales.map(s => s.id)), amount: d.amount ?? '',
        lek: d.allAuto ? '' : d.amountAll ?? '', bank: d.bank, notes: d.notes };
      return;
    }
    const cur = currency || (v.bank.waiting[0] || {}).currency || 'USD';
    f = { receivedOn: today(), currency: cur, picked: new Set(saleIds || []), amount: '', lek: '', bank: v.bank.lastBank, notes: '' };
  });

  /* the sales it can pay: viagogo's, in its currency, in no other deposit;
   * paid ones first, the ones viagogo has not paid yet on asking */
  let all = $state(false);
  const isPaid = s => SK.sales.isPaid(s);
  const free = s => !s.money || !s.money.depositId || s.money.depositId === id;
  const pool = $derived(!v || !f ? [] : v.sales.filter(s => (s.currency || 'USD') === f.currency && Number(s.amount) > 0 && free(s)));
  const shown = $derived(pool.filter(s => all || isPaid(s) || f.picked.has(s.id)));
  const unpaidHidden = $derived(pool.length - shown.length);
  const ticked = $derived(f ? pool.filter(s => f.picked.has(s.id)) : []);
  const salesAmount = $derived(Math.round(ticked.reduce((n, s) => n + Number(s.amount), 0) * 100) / 100);
  const currencies = $derived(!v ? [] : [...new Set(['USD', 'EUR', 'GBP', ...v.sales.map(s => s.currency || 'USD')])].filter(c => c !== 'ALL'));

  /* what came: typed, else what the ticked sales paid out */
  const amount = $derived(f && Number(f.amount) > 0 ? Number(f.amount) : salesAmount);
  const fee = $derived(ticked.length && f && Number(f.amount) > 0 ? Math.round((salesAmount - Number(f.amount)) * 100) / 100 : 0);
  /* the lek: typed, else at the rate of the day it came */
  const autoL = $derived(f ? lekOn(store.mirror, amount, f.currency, f.receivedOn) : null);
  const typedL = $derived(f && Number(f.lek) > 0);
  const amountAll = $derived(typedL ? Number(f.lek) : autoL);
  const rate = $derived(f ? P.rateText(amount, amountAll, f.currency) : '');

  function pickCurrency(c) { f.currency = c; f.picked = new Set(); }
  function toggle(sid) { const n = new Set(f.picked); if (n.has(sid)) n.delete(sid); else n.add(sid); f.picked = n; }

  let busy = $state(false);
  async function save() {
    busy = true;
    try {
      await saveDeposit({ id, receivedOn: f.receivedOn, currency: f.currency, amount, amountAll, allAuto: !typedL,
        bank: f.bank, notes: f.notes, saleIds: [...f.picked].filter(sid => pool.some(s => s.id === sid)) });
      store.toast(`Deposit saved: ${money(amount, f.currency)} → ${lek(amountAll)}${ticked.length ? ` · ${plural(ticked.length, 'sale')}` : ''}`);
      router.closeSheet();
    } catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { busy = false; }
  }
  function remove() {
    if (!confirm(`Delete this deposit of ${money(d.amount, d.currency)}? Its ${plural(d.sales.length, 'sale')} go back to waiting for the bank; the sales stay.`)) return;
    try { deleteDepositWithUndo(d.id, `deposit of ${money(d.amount, d.currency)}`); router.closeSheet(); }
    catch (e) { store.toast(e.message, { tone: 'bad' }); }
  }
  const ready = $derived(!!f && !busy && amount > 0 && Number(amountAll) > 0);
</script>

{#if v && f && (!id || d)}
  <Sheet title={d ? 'Deposit' : 'Add deposit'}>
    <p class="muted small center">A viagogo payout that reached your bank: what came, and the lek the bank credited.</p>

    <div class="two">
      <label class="field"><span>Came on</span><input class="input" type="date" bind:value={f.receivedOn} /></label>
      <label class="field"><span>Paid out in</span>
        <select class="input" value={f.currency} onchange={e => pickCurrency(e.currentTarget.value)}>
          {#each currencies as c}<option value={c}>{c}</option>{/each}
        </select></label>
    </div>

    <div class="sechead"><h3 class="section-title">Sales it paid · {ticked.length}</h3>
      {#if ticked.length}<span class="muted small num">{money(salesAmount, f.currency)}</span>{/if}</div>
    <div class="box">
      {#each shown as s (s.id)}
        <label class="line pick">
          <input type="checkbox" checked={f.picked.has(s.id)} onchange={() => toggle(s.id)} />
          <span class="grow"><b><EventName name={s.eventTitle || s.title || 'viagogo sale'} date={eventDay(s.when, s.time)} title={eventDate(s.when, s.time)} /></b>
            <small>{[s.section ? secText(s.section) : '?', saleSeats(s), plural(s.tickets || 0, 'ticket'), `sold ${soldDate(s)}`].filter(Boolean).join(' · ')}{isPaid(s) ? '' : ' · not paid by viagogo yet'}</small>
            <small>{saleRefs(s)}</small></span>
          <span class="num amt">{money(s.amount, s.currency)}</span>
        </label>
      {:else}
        <p class="tiny muted pad">No {f.currency} sale waiting for the bank. A deposit with no sale still keeps its rate.</p>
      {/each}
      {#if unpaidHidden}<button class="line more" onclick={() => (all = true)}>Sales viagogo has not paid yet · {unpaidHidden}<Icon name="chev" size={16} /></button>{/if}
    </div>

    <div class="two">
      <label class="field"><span>Came ({f.currency})</span>
        <input class="input num auto" type="text" inputmode="decimal" use:decimal bind:value={f.amount} placeholder={salesAmount ? String(salesAmount) : '—'} /></label>
      <label class="field"><span>Bank credited (L){typedL ? '' : autoL !== null ? ' · auto' : ''}</span>
        <input class="input num auto" type="text" inputmode="decimal" use:decimal bind:value={f.lek} placeholder={autoL !== null ? String(Math.round(autoL)) : '—'} /></label>
    </div>
    <p class="tiny muted pad sum">
      {#if fee > 0}{money(fee, f.currency)} fee: {money(salesAmount, f.currency)} paid out, {money(amount, f.currency)} came. {:else if fee < 0}{money(-fee, f.currency)} more came than the sales paid out. {/if}
      {rate ? `${typedL ? 'The bank\'s rate' : 'At the day\'s rate'}: ${rate}.` : ''}
      {typedL ? '' : 'Type what the bank really credited.'}
    </p>

    <div class="two">
      <label class="field"><span>Bank</span><input class="input" bind:value={f.bank} autocomplete="off" placeholder="e.g. BKT USD" /></label>
      <label class="field"><span>Notes</span><input class="input" bind:value={f.notes} autocomplete="off" placeholder="—" /></label>
    </div>

    {#snippet footer()}
      {#if d}<button class="btn danger" onclick={remove} disabled={busy} aria-label="Delete deposit"><Icon name="trash" size={18} /></button>{/if}
      <button class="btn primary block" onclick={save} disabled={!ready}>{busy ? 'Saving…' : d ? 'Save' : `Save ${money(amount || 0, f.currency)} → ${Number(amountAll) > 0 ? lek(amountAll) : '— L'}`}</button>
      <button class="btn close" onclick={() => router.closeSheet()} aria-label="Close"><Icon name="down" size={18} /></button>
    {/snippet}
  </Sheet>
{/if}

<style>
  .center { text-align: center; margin: 0 0 12px; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px; }
  .sechead { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin: 6px 0 0; }
  .sechead h3 { margin: 0; }
  .box { background: var(--panel); border: 1px solid var(--line); border-radius: var(--r-card); padding: 0 12px; margin: 8px 0 12px; }
  .line { display: flex; align-items: center; gap: 10px; min-height: 54px; }
  .line + .line { border-top: 1px solid var(--line); }
  .pick { cursor: pointer; }
  .pick input { width: 22px; height: 22px; flex: none; accent-color: var(--accent); margin: 0; }
  .grow { flex: 1; min-width: 0; display: grid; }
  .grow b { font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .grow small { color: var(--muted); font-size: 12.5px; }
  .amt { flex: none; font-weight: 650; }
  .more { width: 100%; border: 0; border-top: 1px solid var(--line); background: none; font: inherit; font-size: 14px; font-weight: 600; color: var(--accent); cursor: pointer; justify-content: flex-start; gap: 6px; }
  .pad { margin: 8px 4px 0; }
  .sum { margin: -4px 4px 14px; }
  .input.auto::placeholder { color: var(--ink); opacity: .7; }
  .close { flex: none; margin-left: auto; }
</style>
