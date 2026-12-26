<script>
  /* Transfer: a lot of yours, or some of its tickets, handed to a teammate
   * for good (selling for others, phase 2; lib/transfers.js). Pick who, and
   * which tickets (a lot with no tickets: how many). They accept it in their
   * Inbox with one of their own buying accounts; from then on it is their
   * lot, with its PDFs and its share of the cost, and it leaves yours. Only
   * free tickets go: not sold, reserved, shared or on a listing that is up.
   * The order number goes with it; your notes stay with you. While it waits
   * you can change it or take it back.
   *
   * Opened from a lot (PurchaseSheet): id = the lot. */
  import Sheet from '../ui/Sheet.svelte';
  import Icon from '../ui/Icon.svelte';
  import Stepper from '../ui/Stepper.svelte';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { offerTransfer, cancelTransfer } from '../lib/actions.js';
  import { transferable, offerOn, costShare, wholeLot } from '../lib/transfers.js';
  import { lek, plural } from '../lib/fmt.js';

  let { id = null } = $props();
  const v = $derived(store.view);
  const can = $derived(v && store.mirror ? transferable(store.mirror, id, v.me) : null);
  const lot = $derived(can ? can.lot : null);
  const offer = $derived(store.mirror ? offerOn(store.mirror, id) : null);
  /* teammates on the team (not you) */
  const mates = $derived.by(() => {
    if (!v) return [];
    const members = new Set(((store.mirror && store.mirror.members) || []).map(x => x.userId));
    return v.team.filter(x => !x.me && (!members.size || members.has(x.userId)));
  });
  const nameOf = uid => (mates.find(x => x.userId === uid) || {}).name || 'a teammate';
  const seatLine = t => [t.row ? `Row ${t.row}` : '', t.seat ? `Seat ${t.seat}` : ''].filter(Boolean).join(' · ') || `Ticket ${t.page || '?'}`;

  let f = $state(null);
  $effect(() => {
    if (f || !can || !can.lot) return;
    const free = can.rows.filter(r => !r.busy).map(r => r.ticket.id);
    const was = offer && offer.ticketIds.length ? offer.ticketIds.filter(x => free.includes(x)) : null;
    f = {
      to: offer ? offer.toUser : mates.length === 1 ? mates[0].userId : '',
      picked: new Set(was && was.length ? was : free),
      qty: Math.max(1, Math.min(can.free, offer && offer.qty ? offer.qty : can.free))
    };
  });

  function toggle(tid) { const n = new Set(f.picked); if (n.has(tid)) n.delete(tid); else n.add(tid); f.picked = n; }
  const freeIds = $derived(can ? can.rows.filter(r => !r.busy).map(r => r.ticket.id) : []);
  const allOn = $derived(!!f && freeIds.length > 0 && freeIds.every(x => f.picked.has(x)));
  const pickAll = () => { f.picked = allOn ? new Set() : new Set(freeIds); };
  /* how many go, and what of the lot's Spent they take */
  const n = $derived(!f || !can ? 0 : can.counted ? f.qty : freeIds.filter(x => f.picked.has(x)).length);
  const whole = $derived(!!lot && n > 0 && wholeLot(lot, can.counted ? 0 : can.size, n));
  const share = $derived(lot && n ? costShare(lot, can.counted ? 0 : can.size, n) : null);
  const lotName = $derived(lot ? [lot.eventTitle, lot.section].filter(Boolean).join(' · ') : '');

  let busy = $state(false);
  async function send() {
    busy = true;
    try {
      await offerTransfer({ lotId: id, to: f.to, ticketIds: can.counted ? [] : freeIds.filter(x => f.picked.has(x)), qty: can.counted ? f.qty : null });
      store.toast(`Offered to ${nameOf(f.to)}: ${plural(n, 'ticket')}, waiting for them to accept`);
      router.closeSheet();
    } catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { busy = false; }
  }
  async function takeBack() {
    busy = true;
    try { await cancelTransfer(offer.id); store.toast('Taken back: the lot stays yours'); router.closeSheet(); }
    catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { busy = false; }
  }
  const ready = $derived(!!f && !busy && !!f.to && n > 0 && !!can && can.ok);
</script>

{#if v && can}
  <Sheet title="Transfer to a teammate">
    {#if !can.ok}
      <p class="muted small center">{can.why}</p>
    {:else if !mates.length}
      <p class="muted small center">There is nobody else on the team to hand it to.</p>
    {:else if f}
      <p class="muted small center">{lotName ? `${lotName}: ` : ''}the tickets become theirs for good, with their PDFs and their cost, in their totals. They accept in their Inbox with one of their buying accounts.</p>
      {#if offer}<p class="note">Waiting for {nameOf(offer.toUser)} to accept {plural(offer.tickets, 'ticket')}. Change it below, or take it back.</p>{/if}

      <h3 class="section-title">To</h3>
      <div class="box" role="radiogroup" aria-label="Teammate">
        {#each mates as m (m.userId)}
          <button type="button" role="radio" aria-checked={f.to === m.userId} class="line pick" onclick={() => (f.to = m.userId)}>
            <span class="tick" aria-hidden="true">{f.to === m.userId ? '✓' : ''}</span>
            <span class="grow"><b>{m.name}</b></span>
          </button>
        {/each}
      </div>

      {#if can.counted}
        <h3 class="section-title">Tickets</h3>
        <div class="box">
          <div class="line"><span class="grow">How many</span><Stepper value={f.qty} min={1} max={Math.max(1, can.free)} label="tickets handed over" onchange={k => (f.qty = k)} /></div>
        </div>
        {#if can.free < can.size}<p class="tiny muted pad">{plural(can.size - can.free, 'ticket')} of this lot {can.size - can.free === 1 ? 'is' : 'are'} listed or sold: {can.size - can.free === 1 ? 'it stays' : 'they stay'} with you.</p>{/if}
      {:else}
        <div class="sechead"><h3 class="section-title">Tickets · {n} of {can.size}</h3>
          {#if freeIds.length > 1}<button class="inl" onclick={pickAll}>{allOn ? 'None' : 'All free'}</button>{/if}</div>
        <div class="box">
          {#each can.rows as r (r.ticket.id)}
            <label class="line pick" class:off={!!r.busy}>
              <input type="checkbox" checked={!r.busy && f.picked.has(r.ticket.id)} disabled={!!r.busy} onchange={() => toggle(r.ticket.id)} />
              <span class="grow"><b>{seatLine(r.ticket)}</b><small>{r.ticket.serial || 'no number'}{r.busy ? ` · ${r.busy}: stays with you` : ''}</small></span>
            </label>
          {/each}
        </div>
      {/if}

      <div class="box sum">
        <div class="line"><span class="grow">{whole ? 'The whole lot moves' : `A new lot of ${plural(n, 'ticket')} for them`}</span></div>
        {#if share !== null}<div class="line"><span class="grow">Its cost goes with it</span><b class="num">{lek(share)}{whole ? '' : ` of ${lek(lot.spentAll)}`}</b></div>{/if}
      </div>
      <p class="tiny muted pad">The order number goes with it; your notes stay with you. Its money and its tickets leave your totals once they accept.</p>
    {/if}

    {#snippet footer()}
      {#if offer}<button class="btn danger" onclick={takeBack} disabled={busy}>Take back</button>{/if}
      <button class="btn primary block" onclick={send} disabled={!ready}>{busy ? 'Sending…' : offer ? 'Change offer' : n ? `Offer ${plural(n, 'ticket')}` : 'Offer'}</button>
      <button class="btn close" onclick={() => router.closeSheet()} aria-label="Close"><Icon name="down" size={18} /></button>
    {/snippet}
  </Sheet>
{/if}

<style>
  .center { text-align: center; margin: 0 0 12px; }
  .note { background: var(--panel); border: 1px solid var(--line); border-radius: var(--r-card); padding: 10px 12px; margin: 0 0 12px; font-size: 14px; }
  .sechead { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin: 14px 0 0; }
  .sechead h3 { margin: 0; }
  .box { background: var(--panel); border: 1px solid var(--line); border-radius: var(--r-card); padding: 0 12px; margin: 8px 0 4px; }
  .line { display: flex; align-items: center; gap: 10px; min-height: 54px; width: 100%; }
  .line + .line { border-top: 1px solid var(--line); }
  button.line { background: none; border: 0; padding: 0; font: inherit; color: inherit; text-align: left; cursor: pointer; }
  .pick { cursor: pointer; }
  .pick.off { opacity: .55; cursor: default; }
  .pick input[type="checkbox"] { width: 22px; height: 22px; flex: none; accent-color: var(--accent); margin: 0; }
  .tick { width: 22px; flex: none; text-align: center; color: var(--accent); font-weight: 700; }
  .grow { flex: 1; min-width: 0; display: grid; }
  .grow b { font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .grow small { color: var(--muted); font-size: 12.5px; }
  .sum { margin-top: 14px; }
  .pad { margin: 8px 4px 0; }
  .inl { background: none; border: 0; padding: 0; color: var(--accent); font: inherit; font-size: 14px; cursor: pointer; }
  .close { flex: none; margin-left: auto; }
</style>
