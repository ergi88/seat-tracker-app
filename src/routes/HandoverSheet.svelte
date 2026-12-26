<script>
  /* A handover: money you pass on to the one you sold tickets for (a
   * teammate, or someone outside the team by name), or money a teammate
   * passed on to you ("They gave it to me", when they forget to record it).
   * Tick the sales it covers (every one not covered yet, to begin with);
   * the amount is what their lek comes to, less a fee you keep (bank or
   * transfer costs). Both sides see it; the message they get names no
   * amount. Deleting it makes its sales owed again.
   *
   * Opened from Money → Bank: key (the person you sell for), from (the
   * teammate who sold for you), or id (one to change). */
  import { decimal } from '../lib/decimal.js';
  import Sheet from '../ui/Sheet.svelte';
  import Icon from '../ui/Icon.svelte';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { saveHandover, dropHandover } from '../lib/actions.js';
  import { lek, plural, secText } from '../lib/fmt.js';

  let { key = null, from = null, id = null } = $props();
  const W = SK.whose;
  const v = $derived(store.view);
  const h = $derived(id && v ? (v.handovers || []).find(x => x.id === id) || null : null);
  /* which side: the seller (it is theirs to pass on) or the one it went to */
  const seller = $derived(h ? h.userId : from || (v ? v.me : null));
  const iSell = $derived(!!v && seller === v.me);
  const row = $derived.by(() => {
    if (!v) return null;
    if (iSell) {
      const k = h ? W.keyOf(W.whoOfHandover(h)) : key;
      return (v.forOthers || []).find(r => r.key === k) || null;
    }
    return ((v.held && v.held.forMe) || []).find(r => r.seller === seller) || null;
  });
  const who = $derived(row ? row.who : h ? W.whoOfHandover(h) : null);
  const whoName = $derived(iSell ? (row ? row.label : W.labelOf(who, v ? v.names : {})) : (row ? row.sellerName : 'them'));
  /* the items it can cover: those no handover covers, and its own */
  const pool = $derived(row ? row.items.filter(i => !i.handover || (id && i.handover.id === id)) : []);
  const today = () => new Date().toISOString().slice(0, 10);

  let f = $state(null);
  $effect(() => {
    if (f || !v || (id && !h) || !row) return;
    if (h) {
      const lekOf = Object.fromEntries((h.items || []).map(i => [i.ref, i.lek ?? '']));
      f = { givenOn: h.givenOn, picked: new Set((h.items || []).map(i => i.ref)), lek: lekOf, amount: h.amountAll ?? '', fee: h.feeAll || '', notes: h.notes || '' };
      return;
    }
    const d = W.draftOf(row, 0);
    f = { givenOn: today(), picked: new Set(d.refs), lek: Object.assign({}, d.lek), amount: '', fee: '', notes: '' };
  });

  const lekOfItem = i => { const t = f && f.lek[i.ref]; return t !== undefined && t !== '' && Number.isFinite(Number(t)) ? Number(t) : i.lek; };
  const ticked = $derived(f ? pool.filter(i => f.picked.has(i.ref)) : []);
  const sum = $derived(Math.round(ticked.reduce((n, i) => n + (Number(lekOfItem(i)) || 0), 0) * 100) / 100);
  const fee = $derived(f && Number(f.fee) > 0 ? Number(f.fee) : 0);
  /* what was handed: typed, else their lek less the fee */
  const autoAmount = $derived(Math.max(0, Math.round((sum - fee) * 100) / 100));
  const amount = $derived(f && f.amount !== '' && Number.isFinite(Number(f.amount)) ? Number(f.amount) : autoAmount);
  const unknown = $derived(ticked.filter(i => !Number.isFinite(Number(lekOfItem(i)))).length);

  function toggle(ref) { const n = new Set(f.picked); if (n.has(ref)) n.delete(ref); else n.add(ref); f.picked = n; }
  const longDate = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '—'; };
  const itemTitle = i => (i.kind === 'sale' ? `${(i.sale && (i.sale.eventTitle || i.sale.title)) || 'viagogo sale'}` : `${(i.lot && i.lot.eventTitle) || 'Lot'} · sold outside viagogo`);
  const itemSub = i => [i.kind === 'sale' ? secText(i.sale && i.sale.section) || '?' : secText(i.lot && i.lot.section),
    i.units === i.total ? plural(i.units, 'ticket') : `${i.units} of ${i.total} tickets`, `sold ${longDate(i.on)}`,
    i.final ? 'in the bank' : 'at today\'s rate'].filter(Boolean).join(' · ');

  let busy = $state(false);
  async function save() {
    busy = true;
    try {
      const refs = ticked.map(i => i.ref);
      const lekBy = Object.fromEntries(ticked.filter(i => Number.isFinite(Number(lekOfItem(i)))).map(i => [i.ref, Number(lekOfItem(i))]));
      await saveHandover({ id, from: iSell ? null : seller, to: iSell ? who : { user: v.me }, givenOn: f.givenOn,
        amountAll: amount, feeAll: fee, notes: f.notes, refs, lek: lekBy });
      store.toast(iSell ? `Handed over to ${whoName}: ${lek(amount)}` : `Noted: ${whoName} gave you ${lek(amount)}`);
      router.closeSheet();
    } catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { busy = false; }
  }
  async function remove() {
    if (!confirm(`Delete this handover of ${lek(h.amountAll)}? Its ${plural((h.items || []).length, 'sale')} ${iSell ? 'are owed again' : `are with ${whoName} again`}.`)) return;
    busy = true;
    try { await dropHandover(h.id); store.toast('Handover deleted'); router.closeSheet(); }
    catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { busy = false; }
  }
  const ready = $derived(!!f && !busy && ticked.length > 0 && amount >= 0 && /^\d{4}-\d{2}-\d{2}$/.test(f.givenOn || ''));
</script>

{#if v && (!id || h)}
  <Sheet title={h ? 'Handover' : iSell ? `Hand over to ${whoName}` : `${whoName} gave it to me`}>
    {#if !row || !f}
      <p class="muted small center">Nothing to hand over: no sale of {iSell ? 'theirs' : 'yours'} is waiting.</p>
    {:else}
      <p class="muted small center">{iSell ? `The money of the tickets you sold for ${whoName}, passed on to them.` : `The money of your tickets ${whoName} sold, passed on to you.`}</p>

      <label class="field"><span>Handed over on</span><input class="input" type="date" bind:value={f.givenOn} /></label>

      <div class="sechead"><h3 class="section-title">Sales it covers · {ticked.length}</h3>
        {#if ticked.length}<span class="muted small num">{lek(sum)}</span>{/if}</div>
      <div class="box">
        {#each pool as i (i.ref)}
          <label class="line pick">
            <input type="checkbox" checked={f.picked.has(i.ref)} onchange={() => toggle(i.ref)} />
            <span class="grow"><b>{itemTitle(i)}</b><small>{itemSub(i)}</small></span>
            {#if i.lek === null}
              <input class="input num lekin" type="text" inputmode="decimal" use:decimal bind:value={f.lek[i.ref]} placeholder="L" aria-label="Its lek" />
            {:else}
              <span class="num amt">{i.final ? '' : '≈ '}{lek(i.lek)}</span>
            {/if}
          </label>
        {:else}
          <p class="tiny muted pad">Every sale is handed over already.</p>
        {/each}
      </div>
      {#if unknown}<p class="tiny muted pad">{plural(unknown, 'sale')} with no lek yet: type what it brought, or leave it out of the sum.</p>{/if}

      <div class="two">
        <label class="field"><span>Fee kept (L)</span>
          <input class="input num" type="text" inputmode="decimal" use:decimal bind:value={f.fee} placeholder="0" /></label>
        <label class="field"><span>Handed over (L){f.amount === '' ? ' · auto' : ''}</span>
          <input class="input num auto" type="text" inputmode="decimal" use:decimal bind:value={f.amount} placeholder={String(autoAmount)} /></label>
      </div>
      <p class="tiny muted pad sum">{lek(sum)} is {iSell ? 'theirs' : 'yours'}{fee ? `, less ${lek(fee)} kept for the transfer` : ''}. {iSell && who && who.user ? `${whoName} sees it in the app, and hears it was handed over (never how much).` : ''}</p>

      <label class="field"><span>Notes</span><input class="input" bind:value={f.notes} maxlength="200" autocomplete="off" placeholder="e.g. cash, bank transfer" /></label>
    {/if}

    {#snippet footer()}
      {#if h}<button class="btn danger" onclick={remove} disabled={busy} aria-label="Delete handover"><Icon name="trash" size={18} /></button>{/if}
      <button class="btn primary block" onclick={save} disabled={!ready}>{busy ? 'Saving…' : h ? 'Save' : `Save · ${lek(amount || 0)}`}</button>
      <button class="btn close" onclick={() => router.closeSheet()} aria-label="Close"><Icon name="down" size={18} /></button>
    {/snippet}
  </Sheet>
{/if}

<style>
  .center { text-align: center; margin: 0 0 12px; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 12px 0; }
  .sechead { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin: 14px 0 0; }
  .sechead h3 { margin: 0; }
  .box { background: var(--panel); border: 1px solid var(--line); border-radius: var(--r-card); padding: 0 12px; margin: 8px 0 4px; }
  .line { display: flex; align-items: center; gap: 10px; min-height: 54px; }
  .line + .line { border-top: 1px solid var(--line); }
  .pick { cursor: pointer; }
  .pick input[type="checkbox"] { width: 22px; height: 22px; flex: none; accent-color: var(--accent); margin: 0; }
  .grow { flex: 1; min-width: 0; display: grid; }
  .grow b { font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .grow small { color: var(--muted); font-size: 12.5px; }
  .amt { flex: none; font-weight: 650; }
  .lekin { width: 96px; flex: none; }
  .pad { margin: 8px 4px 0; }
  .sum { margin: -4px 4px 14px; }
  .input.auto::placeholder { color: var(--ink); opacity: .7; }
  .close { flex: none; margin-left: auto; }
</style>
