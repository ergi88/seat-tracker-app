<script>
  /* Paid: what the order came to, all the lot's tickets, fees in, in the
   * lot's currency (2026-12-24). Beside the Face value box (one ticket, one
   * for the lot; the parent's), it works the fees out: Paid - face value ×
   * tickets, shared evenly, and says what a ticket cost. Left empty: no
   * fees (it shows face value × tickets). A total under the face values is
   * refused (SK.profit.lotMoney; the save says so too).
   *
   *   paid      what was typed (bindable string; '' = not typed)
   *   paidShown what stands in the box until typed (the PDF's face values and
   *             fees added up; '' = face value × tickets, no fees)
   *   face      the face value in use (typed, or the one standing in its box)
   *   qty, currency */
  import { decimal } from '../lib/decimal.js';
  import { SK } from '../lib/sk.js';
  import { money } from '../lib/fmt.js';

  let { paid = $bindable(''), paidShown = '', face = '', qty = 1, currency = 'ALL' } = $props();
  const P = SK.profit;
  const SIGN = { EUR: '€', USD: '$', GBP: '£', ALL: 'L' };
  const n = $derived(Math.max(1, Math.round(Number(qty)) || 1));
  const m = $derived(P.lotMoney(face, paid !== '' ? paid : paidShown, n, currency));
  const each = $derived(m.price ? P.eachOf({ price: m.price, fees: m.fees, qty: n }) : null);
  const note = $derived(m.problem ? m.problem
    : !m.price ? 'Type the face value, or what the order came to.'
    : `Fees ${money(m.fees, currency)} · cost a ticket ${money(each, currency)}`);
</script>

<label class="field paid"><span>Paid ({SIGN[currency] || currency}){n > 1 ? ` · ${n} tickets, fees in` : ', fees in'}</span>
  <input class="input num" class:auto={paid === ''} type="text" inputmode="decimal" use:decimal value={paid}
    placeholder={m.paid !== null && m.paid !== undefined ? String(m.paid) : '—'} oninput={e => (paid = e.currentTarget.value)} /></label>
<p class="tiny fees" class:bad={!!m.problem} class:muted={!m.problem}>{note}</p>

<style>
  .paid { margin-bottom: 4px; }
  .fees { margin: 0 4px 12px; }
  .fees.bad { color: var(--bad); font-weight: 650; }
  /* empty: the face values' total stands in the box, to be typed over */
  .input.auto::placeholder { color: var(--ink); opacity: .7; }
</style>
