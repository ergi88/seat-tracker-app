<script>
  /* Money → Bank: the money that reached your bank, and what is still on its
   * way. A deposit keeps both currencies (what came, and the lek the bank
   * credited), so its rate is the bank's own; the sales it paid count at
   * their share of it. Sales viagogo has paid that are in no deposit yet
   * wait here, by currency, at today's rate, until you add the deposit. */
  import Icon from './Icon.svelte';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { lek, money, plural } from '../lib/fmt.js';

  const v = $derived(store.view);
  const bank = $derived(v ? v.bank : null);
  const waitingL = $derived(bank ? bank.waiting.reduce((n, w) => n + w.liveL, 0) : 0);
  const shortDate = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? `${m[3]}.${m[2]}` : '—'; };
  const longDate = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'; };
  const add = w => router.openSheet({ kind: 'deposit', currency: w ? w.currency : null, saleIds: w ? w.sales.map(s => s.id) : [] });
  const open = d => router.openSheet({ kind: 'deposit', id: d.id });
</script>

{#if bank}
  <div class="tiles">
    <div><b class="num">{lek(bank.bankedL)}</b><span>in the bank · {plural(bank.deposits.length, 'deposit')}</span></div>
    <div class:warn={bank.waiting.length}><b class="num">{bank.waiting.length ? lek(waitingL) : '—'}</b><span>{bank.waiting.length ? 'on its way · at today\'s rate' : 'nothing on its way'}</span></div>
  </div>

  {#if bank.waiting.length}
    <h2 class="section-title">Paid by viagogo, not in the bank yet</h2>
    <div class="group">
      {#each bank.waiting as w (w.currency)}
        <div class="row static">
          <span class="grow">
            <span class="title num">{money(w.amount, w.currency)} <span class="muted">· {plural(w.sales.length, 'sale')}</span></span>
            <span class="sub num">≈ {lek(w.liveL)} at today's rate · oldest sold {shortDate(w.sales.map(s => s.soldOn).filter(Boolean).sort()[0])}</span>
          </span>
          <button class="btn small primary" onclick={() => add(w)}>It came</button>
        </div>
      {/each}
    </div>
    <p class="muted small note">When viagogo's payout reaches your bank, tap It came: tick the sales it paid and type the lek the bank credited. Those sales then count at the bank's own rate.</p>
  {/if}

  <div class="head">
    <h2 class="section-title">Deposits · {bank.deposits.length}</h2>
    <button class="btn small" onclick={() => add(null)}><Icon name="plus" size={16} /> Add</button>
  </div>
  {#if bank.deposits.length}
    <div class="group">
      {#each bank.deposits as d (d.id)}
        <button class="row" onclick={() => open(d)}>
          <span class="grow">
            <span class="title num">{money(d.amount, d.currency)} → {lek(d.amountAll)}</span>
            <span class="sub">{longDate(d.receivedOn)}{d.bank ? ` · ${d.bank}` : ''} · {plural(d.sales.length, 'sale')}{d.fee > 0 ? ` · ${money(d.fee, d.currency)} fee` : ''}</span>
          </span>
          <span class="right num">{SK.profit.rateText(d.amount, d.amountAll, d.currency).replace(' per ', '/')}<small>{d.allAuto ? 'day\'s rate' : 'bank\'s rate'}</small></span>
        </button>
      {/each}
    </div>
  {:else}
    <div class="empty"><div class="big">🏦</div><p>No deposit yet. When a viagogo payout reaches your bank, add it here with the lek the bank credited.</p></div>
  {/if}
{/if}

<style>
  .tiles { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 14px; }
  .tiles div { background: var(--panel); border-radius: var(--r-card); padding: 12px; display: grid; gap: 2px; box-shadow: 0 1px 0 var(--line); min-width: 0; }
  .tiles div.warn { box-shadow: inset 3px 0 0 var(--s-low), 0 1px 0 var(--line); }
  .tiles b { font-size: 18px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tiles span { font-size: 12px; color: var(--muted); }
  .head { display: flex; align-items: flex-end; justify-content: space-between; gap: 8px; }
  .head .btn { margin-bottom: 6px; }
  .note { margin: 8px 4px 0; }
  .row .title, .row .sub { display: block; }
  .row .btn { flex: none; }
  .grow { flex: 1; min-width: 0; }
  .static { cursor: default; }
  .static:active { background: none; }
  .right { display: grid; justify-items: end; font-weight: 700; font-size: 14px; flex: none; }
  .right small { font-weight: 500; font-size: 12px; color: var(--muted); }
</style>
