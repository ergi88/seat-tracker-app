<script>
  /* One share of a lot, split (lib/shares.js splitOf): who is in it and how
   * many tickets are each one's, whose each sold ticket is (round the
   * members, the buyer first), and who owes whom. An estimate at today's
   * rate until every sale's payout reached the seller's bank and nothing
   * shared is left to sell; then final, at what the bank credited.
   * compact: one line per share (the Money tab); else the whole split (the lot). */
  import { lek } from '../lib/fmt.js';
  import { owesText } from '../lib/shares.js';
  import { SK } from '../lib/sk.js';

  let { split, me, compact = false, onopen = null } = $props();
  const plural = (n, w) => SK.util.plural(n, w);
  const who = m => (m.me ? 'You' : m.name);
  const owes = $derived(owesText(split, me, n => lek(n)));
  const mine = $derived(split.members.find(m => m.me) || null);
  const others = $derived(split.members.filter(m => !m.me).map(m => m.name).join(', '));
  const seat = e => [e.ticket.row ? `row ${e.ticket.row}` : '', e.ticket.seat ? `seat ${e.ticket.seat}` : ''].filter(Boolean).join(' ') || `ticket ${e.ticket.page || '?'}`;
  const nameOf = u => (split.members.find(m => m.user === u) || {}).name || 'someone';
  const whose = m => (!m ? '' : m.me ? 'yours' : m.name + '\'s');
</script>

{#if compact}
  <button class="row" onclick={() => onopen?.(split)}>
    <span class="grow">
      <b>{split.eventName || 'An event'}{split.lot && split.lot.code ? ` · ${split.lot.code}` : ''}</b>
      <small>{split.mine ? `With ${others}` : `Bought by ${split.buyerName}`} · {plural(split.tickets.length, 'ticket')}{split.sold.length ? ` · ${split.sold.length} sold` : ''}{split.left ? ` · ${split.left} to sell` : ''}</small>
      <small class="owes" class:bad={/^You owe/.test(owes)} class:ok={/owes you/.test(owes)}>{owes}</small>
    </span>
    <span class="end">
      {#if mine}<b class="num" class:ok={mine.profitL >= 0} class:bad={mine.profitL < 0}>{lek(mine.profitL, true)}</b>{/if}
      <small class="st" class:final={split.status === 'final'}>{split.status === 'final' ? 'final' : 'estimate'}</small>
    </span>
  </button>
{:else}
  <div class="card">
    <div class="head">
      <b>{split.mine ? `Shared with ${others}` : `Shared by ${split.buyerName}, who bought them`}</b>
      <small class="st" class:final={split.status === 'final'}>{split.status === 'final' ? 'Final: in the bank' : 'Estimate: today\'s rate'}</small>
    </div>
    <p class="owes big" class:bad={/^You owe/.test(owes)} class:ok={/owes you/.test(owes)}>{owes}</p>
    <div class="grid" role="table" aria-label="Who gets what">
      <div class="gr th" role="row"><span role="columnheader"></span><span role="columnheader">Share</span><span role="columnheader">Cost</span><span role="columnheader">Earned</span><span role="columnheader">Result</span></div>
      {#each split.members as m (m.user)}
        <div class="gr" role="row" class:me={m.me}>
          <span role="cell">{who(m)}{m.buyer ? ' · bought' : ''}</span>
          <span role="cell" class="num">{m.sold}/{m.qty} sold</span>
          <span role="cell" class="num">{lek(m.costL)}</span>
          <span role="cell" class="num">{lek(m.earnedL)}</span>
          <span role="cell" class="num" class:ok={m.profitL >= 0} class:bad={m.profitL < 0}>{lek(m.profitL, true)}</span>
        </div>
      {/each}
    </div>
    {#if split.sold.length}
      <p class="tiny muted">In the order they sold, round the members from the buyer:</p>
      <ol class="order">
        {#each split.sold as x (x.entry.ticket.id)}
          <li><b>{seat(x.entry)}</b> → {x.user === me ? 'yours' : nameOf(x.user) + '\'s'}{x.eachL !== null ? ` · ${lek(x.eachL)}` : ' · no amount yet'}{x.final ? '' : ' (estimate)'}{x.seller !== x.user ? ` · money with ${x.seller === me ? 'you' : nameOf(x.seller)}` : ''}</li>
        {/each}
      </ol>
    {:else}
      <p class="tiny muted">Nothing sold yet. The first ticket sold is {whose(split.members[0])}{split.members[1] ? `, the next ${whose(split.members[1])}` : ''}, and so on.</p>
    {/if}
    {#if split.missing}<p class="tiny warn">{plural(split.missing, 'sold ticket')} with no amount yet: not counted until it has one.</p>{/if}
    {#if split.unpriced}<p class="tiny warn">{plural(split.unpriced, 'ticket')} with no cost: set the lot's Spent.</p>{/if}
  </div>
{/if}

<style>
  .card { background: var(--panel); border: 1px solid var(--line); border-radius: var(--r-card); padding: 12px 14px; margin: 12px 0; display: grid; gap: 8px; }
  .head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; flex-wrap: wrap; }
  .st { font-size: 12px; color: var(--low); background: var(--lowbg); border-radius: 99px; padding: 1px 8px; white-space: nowrap; }
  .st.final { color: var(--ok); background: var(--okbg); }
  .owes { margin: 0; font-size: 13px; }
  .owes.big { font-size: 16px; font-weight: 600; }
  .grid { display: grid; gap: 2px; font-size: 13px; }
  .gr { display: grid; grid-template-columns: minmax(0, 1.4fr) repeat(4, minmax(0, 1fr)); gap: 6px; align-items: baseline; padding: 3px 0; }
  .gr span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .gr span:not(:first-child) { text-align: right; }
  .gr.th { color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: .03em; }
  .gr.me { font-weight: 600; }
  .order { margin: 0; padding-left: 20px; display: grid; gap: 2px; font-size: 13px; }
  .warn { color: var(--low); margin: 0; }
  .tiny { margin: 0; }
  .row { display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px 0; border: 0; border-top: 1px solid var(--line); background: none; color: var(--ink); font: inherit; text-align: left; cursor: pointer; }
  .row:first-child { border-top: 0; }
  .grow { flex: 1 1 auto; min-width: 0; display: grid; gap: 1px; }
  .grow small { color: var(--muted); font-size: 12px; }
  .grow small.owes.ok { color: var(--ok); } .grow small.owes.bad { color: var(--bad); }
  .end { display: grid; justify-items: end; gap: 2px; }
  @media (max-width: 380px) { .gr { grid-template-columns: minmax(0, 1.2fr) repeat(4, minmax(0, 1fr)); font-size: 12px; } }
</style>
