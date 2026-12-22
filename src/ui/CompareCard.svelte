<script>
  /* Money → Return → Compare (R18): the rows ticked, side by side, each
   * named by a letter, with the best on each line marked and the sentence
   * that says which made the smartest use of money and which made the most
   * (SK.returns.compare).
   *
   * rows: sales or groups, with SK.returns.itemOf / totalOf's measures and
   * a label. */
  import { SK } from '../lib/sk.js';
  import { lek } from '../lib/fmt.js';

  let { rows = [] } = $props();
  const R = SK.returns;

  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const named = $derived(rows.map((x, i) => Object.assign({}, x, { label: LETTERS[i % 26], full: x.label })));
  const cmp = $derived(R.compare(named));

  /* [label, best key, value text] */
  const LINES = [
    ['Return per day', 'perDay', x => R.perDayText(x.perDay)],
    ['Per 30 days', 'perDay', x => R.pctText(x.per30)],
    ['Return', 'ret', x => R.pctText(x.ret, true)],
    ['Profit', 'profitL', x => lek(x.profitL, true)],
    ['Put in', null, x => lek(x.costL)],
    ['Payout', null, x => lek(x.payoutL)],
    ['Sold in', 'soldDays', x => R.daysText(x.soldDays)],
    ['Cash back in', 'cashDays', x => R.daysText(x.cashDays)],
    ['Days counted', 'days', x => R.daysText(x.days)],
    ['Profit per day', 'profitPerDay', x => lek(x.profitPerDay)]
  ];
  /* the best on a line: compare's own picks, profit per day the highest */
  const bestOf = key => {
    if (!key) return -1;
    if (key in cmp.best) return cmp.best[key];
    let at = -1;
    named.forEach((x, i) => { if (Number.isFinite(x[key]) && (at < 0 || x[key] > named[at][key])) at = i; });
    return at;
  };
</script>

<div class="card">
  <div class="scroll">
    <table>
      <thead>
        <tr><th></th>{#each named as x (x.key)}<th>{x.label}</th>{/each}</tr>
      </thead>
      <tbody>
        {#each LINES as [label, key, text] (label)}
          {@const best = bestOf(key)}
          <tr>
            <th scope="row">{label}</th>
            {#each named as x, i (x.key)}<td class="num" class:best={i === best && named.length > 1}>{text(x)}</td>{/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  {#if cmp.text}<p class="say">{cmp.text}</p>{/if}
  <ul class="legend muted small">
    {#each named as x (x.key)}<li><b>{x.label}</b> {x.full}</li>{/each}
  </ul>
</div>

<style>
  .card { margin: 0 0 10px; padding: 12px 14px; border-radius: var(--r-card); background: var(--panel); box-shadow: 0 1px 0 var(--line), 0 0 0 2px var(--accent-soft); display: grid; gap: 10px; }
  .scroll { overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; font-size: 13px; }
  th, td { padding: 5px 8px; text-align: right; white-space: nowrap; }
  thead th { font-weight: 800; color: var(--accent); }
  tbody th { text-align: left; font-weight: 500; color: var(--muted); padding-left: 0; }
  tbody tr + tr { border-top: 1px solid var(--line); }
  td.best { font-weight: 800; color: var(--ok); }
  .say { margin: 0; font-weight: 650; font-size: 14px; }
  .legend { margin: 0; padding: 0; list-style: none; display: grid; gap: 2px; }
  .legend b { color: var(--accent); margin-right: 4px; }
</style>
