<script>
  /* Money → Bank: selling for someone else (the extension's
   * docs/plans/selling-for-others.md, SK.whose).
   *
   * Selling for others: one row per person you sell for (a teammate, or
   * someone outside the team by name): the tickets you hold, list and sold
   * for them, the money that is theirs (final once in your bank, else at
   * today's rate), what you handed over and what you still owe. Hand over
   * records the money you passed on.
   *
   * Others selling for you: one row per teammate who sells your tickets:
   * your money they hold. "They gave it to me" records it when they forget.
   * Both sides see the same handovers; nobody is told an amount. */
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { lek, plural, secText } from '../lib/fmt.js';

  const v = $derived(store.view);
  const mine = $derived((v && v.forOthers) || []);
  const forMe = $derived((v && v.held && v.held.forMe) || []);
  let openKey = $state('');
  const flip = k => (openKey = openKey === k ? '' : k);

  const longDate = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'; };
  const ticketsText = t => [t.lots ? `${plural(t.lots, 'ticket')} held` : '', t.listed ? `${t.listed} listed` : '', t.sold ? `${t.sold} sold` : ''].filter(Boolean).join(' · ') || 'no tickets now';
  const statusText = r => (r.status === 'settled' ? 'settled' : r.status === 'over' ? `${lek(-r.owedL)} handed over beyond it` : `${r.final ? '' : '≈ '}${lek(r.owedL)} owed`);
  const itemText = i => {
    if (i.kind === 'sale') {
      const s = i.sale || {};
      return `${s.eventTitle || s.title || 'viagogo sale'} · ${secText(s.section) || '?'} · ${i.units === i.total ? plural(i.units, 'ticket') : `${i.units} of ${i.total} tickets`} · sold ${longDate(i.on)}`;
    }
    const l = i.lot || {};
    return `${l.eventTitle || 'Lot'}${l.section ? ' · ' + secText(l.section) : ''} · ${plural(i.units, 'ticket')} sold outside viagogo · ${longDate(i.on)}`;
  };
</script>

{#snippet items(r)}
  <div class="items">
    {#each r.items as i (i.ref + '|' + i.key)}
      <div class="item">
        <span class="grow">{itemText(i)}</span>
        <span class="num amt" class:muted={!i.final}>{i.lek === null ? '—' : `${i.final ? '' : '≈ '}${lek(i.lek)}`}</span>
        <span class="pill {i.handover ? 'ok' : 'low'}">{i.handover ? `handed ${longDate(i.handover.givenOn)}` : 'not yet'}</span>
      </div>
    {:else}
      <p class="muted small">Nothing sold for them yet.</p>
    {/each}
    {#each r.handovers as h (h.id)}
      <button class="item hand" onclick={() => router.openSheet({ kind: 'handover', id: h.id })}>
        <span class="grow">Handed over {longDate(h.givenOn)}{h.notes ? ` · ${h.notes}` : ''}</span>
        <span class="num amt">{lek(h.amountAll)}{Number(h.feeAll) > 0 ? ` + ${lek(h.feeAll)} fee` : ''}</span>
      </button>
    {/each}
    {#if r.unknown}<p class="muted small">{plural(r.unknown, 'sale')} with no lek yet (no rate): not in the sum.</p>{/if}
    {#if r.estimates}<p class="muted small">≈ at today's rate until the payout reaches your bank.</p>{/if}
  </div>
{/snippet}

{#if mine.length}
  <h2 class="section-title">Selling for others</h2>
  <div class="group">
    {#each mine as r (r.key)}
      <div class="row static" class:owed={r.status === 'owed'}>
        <button class="grow open" onclick={() => flip('o:' + r.key)} aria-expanded={openKey === 'o:' + r.key}>
          <span class="title">{r.label} {#if r.outside}<span class="muted small">· outside the team</span>{/if}</span>
          <span class="sub">{ticketsText(r.tickets)} · theirs {r.final ? '' : '≈ '}{lek(r.itemsL)}</span>
        </button>
        <span class="right num">{statusText(r)}</span>
        {#if r.status === 'owed' && r.open.length}
          <button class="btn small primary" onclick={() => router.openSheet({ kind: 'handover', key: r.key })}>Hand over</button>
        {/if}
      </div>
      {#if openKey === 'o:' + r.key}{@render items(r)}{/if}
    {/each}
  </div>
  <p class="muted small note">Their money is left out of your totals and your bank's. Hand over records what you passed on{mine.some(r => !r.outside) ? '; they see it, never told how much' : ''}.</p>
{/if}

{#if forMe.length}
  <h2 class="section-title">Others selling for you</h2>
  <div class="group">
    {#each forMe as r (r.seller)}
      <div class="row static" class:owed={r.status === 'owed'}>
        <button class="grow open" onclick={() => flip('m:' + r.seller)} aria-expanded={openKey === 'm:' + r.seller}>
          <span class="title">{r.sellerName}</span>
          <span class="sub">{ticketsText(r.tickets)} · yours {r.final ? '' : '≈ '}{lek(r.itemsL)}</span>
        </button>
        <span class="right num">{r.status === 'owed' ? `${r.final ? '' : '≈ '}${lek(r.owedL)} with ${r.sellerName}` : statusText(r)}</span>
        {#if r.status === 'owed' && r.open.length}
          <button class="btn small" onclick={() => router.openSheet({ kind: 'handover', from: r.seller })}>They gave it to me</button>
        {/if}
      </div>
      {#if openKey === 'm:' + r.seller}{@render items(r)}{/if}
    {/each}
  </div>
  <p class="muted small note">Your tickets a teammate sells for you: in your totals, read-only. Their money is yours once handed over; it then counts in your bank.</p>
{/if}

<style>
  .row { display: flex; align-items: center; gap: 10px; }
  .row.owed { box-shadow: inset 3px 0 0 var(--s-low); }
  .open { border: 0; background: none; padding: 0; text-align: left; font: inherit; color: inherit; cursor: pointer; }
  .row .title, .row .sub { display: block; }
  .grow { flex: 1; min-width: 0; }
  .static { cursor: default; }
  .static:active { background: none; }
  .right { font-weight: 700; font-size: 14px; flex: none; text-align: right; }
  .row .btn { flex: none; }
  .note { margin: 8px 4px 0; }
  .items { background: var(--soft); border-radius: 12px; padding: 4px 12px; margin: 6px 0 4px; }
  .item { display: flex; align-items: center; gap: 8px; min-height: 40px; font-size: 13px; width: 100%; border: 0; background: none; font: inherit; font-size: 13px; color: inherit; text-align: left; padding: 6px 0; }
  .item + .item { border-top: 1px solid var(--line); }
  .item.hand { cursor: pointer; color: var(--accent); }
  .item .grow { overflow: hidden; text-overflow: ellipsis; }
  .amt { flex: none; font-weight: 650; }
  .items p { margin: 6px 0; }
</style>
