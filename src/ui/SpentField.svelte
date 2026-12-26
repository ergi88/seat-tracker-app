<script>
  /* Spent (L): what the bank charged for a lot, in lek. Two boxes, per
   * ticket and the total: typing either fills the other (the lot keeps the
   * total). Until you type, it is auto: the lot at the rate of the day it
   * was bought, shown in the boxes, and it follows the lot as it changes.
   * Once typed it is "as charged" and never changes on its own; "Auto again"
   * hands it back to the rate.
   *
   *   total   the lek typed (bindable; null while auto)
   *   auto    true while it follows the rate (bindable)
   *   autoL   what auto comes to now (the parent works it out: model.js autoSpentOf)
   *   qty     tickets in the lot
   *   foreign the lot's price in its currency, all tickets (for the rate shown)
   *   currency, day ('YYYY-MM-DD': the day it was bought) */
  import { decimal } from '../lib/decimal.js';
  import { SK } from '../lib/sk.js';

  let { total = $bindable(null), auto = $bindable(true), autoL = null, qty = 1, foreign = null, currency = 'ALL', day = '' } = $props();

  const round = n => Math.round(Number(n) * 100) / 100;
  const show = n => (n === null || n === undefined || !Number.isFinite(Number(n)) ? '' : String(round(n)));
  /* what you typed, in the box you typed it in (the other one shows what it comes to) */
  let tTxt = $state(!auto && total !== null ? String(total) : '');
  let pTxt = $state('');
  const n = $derived(Math.max(1, Number(qty) || 1));
  const shown = $derived(auto ? autoL : total);
  const per = $derived(shown === null || shown === undefined ? null : Number(shown) / n);
  /* per ticket typed: the total follows the tickets */
  $effect(() => { if (pTxt !== '' && Number(pTxt) > 0) total = round(Number(pTxt) * n); });

  function typeTotal(v) {
    tTxt = v; pTxt = '';
    if (v === '' || !(Number(v) > 0)) { auto = true; total = null; return; }
    auto = false; total = round(v);
  }
  function typePer(v) {
    pTxt = v; tTxt = '';
    if (v === '' || !(Number(v) > 0)) { auto = true; total = null; return; }
    auto = false; total = round(Number(v) * n);
  }
  function again() { tTxt = ''; pTxt = ''; auto = true; total = null; }

  const rate = $derived(SK.profit.rateText(foreign, shown, currency));
  const dd = $derived((/^(\d{4})-(\d{2})-(\d{2})/.exec(day || '') || []).slice(1));
  const note = $derived(auto
    ? (autoL === null ? (currency !== 'ALL' && Number(foreign) > 0 ? `no ${currency} rate saved: type what the bank charged` : 'no price yet') : `auto${rate ? ' · ' + rate : ''}${dd.length ? ` on ${dd[2]}.${dd[1]}` : ''}`)
    : `as charged${rate ? ' · ' + rate : ''}`);
</script>

<div class="spent">
  <div class="head">
    <span class="label">Spent (L)</span>
    <small class="note" class:typed={!auto}>{note}</small>
    {#if !auto}<button type="button" class="again" onclick={again}>Auto again</button>{/if}
  </div>
  <div class="two">
    <label class="field"><span>Per ticket</span>
      <input class="input num" class:auto={pTxt === ''} type="text" inputmode="decimal" use:decimal
        value={pTxt} placeholder={show(per) || '—'} oninput={e => typePer(e.currentTarget.value)} /></label>
    <label class="field"><span>Total{n > 1 ? ` · ${n} tickets` : ''}</span>
      <input class="input num" class:auto={tTxt === ''} type="text" inputmode="decimal" use:decimal
        value={tTxt} placeholder={show(shown) || '—'} oninput={e => typeTotal(e.currentTarget.value)} /></label>
  </div>
</div>

<style>
  .spent { display: grid; gap: 6px; margin: 0 0 12px; }
  .head { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
  .label { font-size: 13px; font-weight: 650; color: var(--muted); }
  .note { flex: 1; min-width: 0; font-size: 12.5px; color: var(--muted); }
  .note.typed { color: var(--ok); font-weight: 650; }
  .again { border: 0; background: none; padding: 0; font: inherit; font-size: 13px; font-weight: 700; color: var(--accent); cursor: pointer; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  /* auto: the value it comes to stands in the box, to be typed over */
  .input.auto::placeholder { color: var(--ink); opacity: .7; }
</style>
