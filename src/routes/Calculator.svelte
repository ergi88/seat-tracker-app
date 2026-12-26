<script>
  /* The extension's price calculator (ui/components.js priceCalculator):
   * what the tickets cost and what you would ask, in any two currencies,
   * give what viagogo and StubHub each pay out, the profit, the win rate and
   * the break-even. A buy price alone is enough for what to ask on each at
   * x1.5, x2, x2.5 and x3. Each market's share is learned from your own
   * listings on it (none: its usual share, core/profit.js KEEP). Every
   * figure comes from core/profit.js, so it always agrees with a real
   * listing. What you type is kept on this device. On a desktop a keypad
   * sits beside it (ui/CalcPad.svelte): clicked or typed on the keyboard,
   * it fills both boxes. The layout follows its own width (container
   * queries): one column on a phone, side by side when there is room. */
  import { decimal } from '../lib/decimal.js';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { media } from '../lib/media.svelte.js';
  import Stepper from '../ui/Stepper.svelte';
  import CalcPad from '../ui/CalcPad.svelte';
  import Icon from '../ui/Icon.svelte';

  const P = SK.profit;
  const v = $derived(store.view);
  const rates = $derived((v && v.fx && v.fx.rates) || {});
  const pct = r => Math.round(r * 1000) / 10;

  const saved = store.deviceSettings.calc || {};
  let buy = $state(saved.buy ?? '');
  let buyCurrency = $state(saved.buyCurrency || P.BASE);
  let sell = $state(saved.sell ?? '');
  let sellCurrency = $state(saved.sellCurrency || 'USD');
  let tickets = $state(Number(saved.tickets) || 1);
  /* null = follow what your listings on that market say it pays */
  let keepPct = $state(saved.keepPct ?? null);
  let shKeepPct = $state(saved.shKeepPct ?? null);

  /* saved on every change, so closing the app straight after typing keeps it */
  $effect(() => {
    store.saveDeviceSettings({ calc: { buy, buyCurrency, sell, sellCurrency, tickets, keepPct, shKeepPct } });
  });

  function market(id, name, typed) {
    const learned = v ? P.keepRatio(v.listings, id) : null;
    const shown = typed ?? pct(learned || P.keepOf(id));
    const keep = Number(shown) / 100;
    const q = P.quote({ buy, buyCurrency, sell, sellCurrency, tickets, keep }, rates);
    const be = P.breakEvenAsk({ buy, buyCurrency, sellCurrency, keep }, rates);
    return {
      id, name, shown, q,
      source: typed !== null ? 'typed' : learned ? 'learned from your listings' : 'its usual share',
      targets: be > 0 ? P.WIN_TARGETS.map(w => ({ w, price: P.askFor(be, w) })) : [],
      each: Number(sell) * (q.ratio || 1)
    };
  }
  const markets = $derived([market('viagogo', 'viagogo', keepPct), market('stubhub', 'StubHub', shKeepPct)]);
  const q = $derived(markets[0].q);
  const asks = $derived(markets.some(m => m.targets.length));
  /* the one that leaves you more, when there is a profit to compare */
  const best = $derived.by(() => {
    const [a, b] = markets;
    if (a.q.missing || b.q.missing || a.q.total === b.q.total) return null;
    return a.q.total > b.q.total ? a.id : b.id;
  });

  function setKeep(id, raw) {
    const n = Number(raw);
    const value = n > 0 && n <= 100 ? n : null;
    if (id === 'viagogo') keepPct = value; else shKeepPct = value;
  }
  function pick(price) { sell = String(price); navigator.vibrate?.(6); }

  /* the keypad: desktops only (a wide window and a mouse) */
  const pad = $derived(media.desktop && media.fine);
  let active = $state('buy');
  let buyEl = $state(null), sellEl = $state(null);

  function swap() {
    [buy, sell] = [sell, buy];
    [buyCurrency, sellCurrency] = [sellCurrency, buyCurrency];
  }
  function clear() { buy = ''; sell = ''; tickets = 1; keepPct = null; shKeepPct = null; }
</script>

<div class="calc" class:withpad={pad}>
  <div class="main">
    <section class="card form">
      <div class="pair">
        <label class="money-field">
          <span class="lbl">They cost <small>a ticket</small></span>
          <span class="money">
            <input class="input num" type="text" inputmode="decimal" use:decimal placeholder="0" bind:value={buy}
              bind:this={buyEl} class:on={pad && active === 'buy'} onfocus={() => (active = 'buy')} />
            <select class="input cur" bind:value={buyCurrency} aria-label="Currency they cost in">
              {#each P.CURRENCIES as c}<option value={c}>{c}</option>{/each}
            </select>
          </span>
        </label>
        <button type="button" class="swap" onclick={swap} aria-label="Swap the two prices" title="Swap the two prices"><Icon name="swap" size={18} /></button>
        <label class="money-field">
          <span class="lbl">You ask <small>a ticket</small></span>
          <span class="money">
            <input class="input num" type="text" inputmode="decimal" use:decimal placeholder="0" bind:value={sell}
              bind:this={sellEl} class:on={pad && active === 'sell'} onfocus={() => (active = 'sell')} />
            <select class="input cur" bind:value={sellCurrency} aria-label="Currency you ask in">
              {#each P.CURRENCIES as c}<option value={c}>{c}</option>{/each}
            </select>
          </span>
        </label>
      </div>

      <div class="opts">
        <div class="opt">
          <span class="lbl">Tickets</span>
          <Stepper value={tickets} onchange={n => (tickets = n)} />
        </div>
        {#each markets as m (m.id)}
          <label class="opt">
            <span class="lbl">{m.name} pays<small>{m.source}</small></span>
            <span class="pct">
              <input class="input num" type="text" inputmode="decimal" use:decimal value={m.shown}
                onchange={e => setKeep(m.id, e.currentTarget.value)} aria-label="{m.name} pays, %" />
              <span>%</span>
            </span>
          </label>
        {/each}
      </div>
    </section>

    {#if asks}
      <section class="asks">
        <h3 class="section-title">Ask for <small>times what the tickets cost, after each market's cut</small></h3>
        <div class="grid" role="group" aria-label="Asks for x1.5 to x3">
          <span class="corner"></span>
          {#each P.WIN_TARGETS as w}<span class="w">×{w}</span>{/each}
          {#each markets as m (m.id)}
            <span class="mk">{m.name}</span>
            {#each P.WIN_TARGETS as w, i (w)}
              {@const t = m.targets[i]}
              {#if t}
                <button type="button" class="ask num" class:on={Number(sell) === t.price} onclick={() => pick(t.price)}
                  title="Ask {P.formatMoney(t.price, sellCurrency)} on {m.name} to get {w} times what the tickets cost back">
                  {P.formatMoney(t.price, sellCurrency)}
                </button>
              {:else}<span class="ask none">—</span>{/if}
            {/each}
          {/each}
        </div>
      </section>
    {/if}

    {#if q.missing === 'sell'}
      <p class="card msg muted">{asks ? 'Pick an ask above, or type one.' : 'Type what the tickets cost and what you would ask.'}</p>
    {:else if q.missing === 'rate'}
      <p class="card msg low">No exchange rate for {q.currency} yet. The rates are read every 12 hours by a PC with Seat Tracker, and arrive with the next sync.</p>
    {:else}
      <div class="results">
        {#each markets as m (m.id)}
          <section class="card res" class:best={best === m.id}>
            <header>
              <b>{m.name} pays you</b>
              {#if best === m.id}<span class="tag">pays more</span>{/if}
            </header>
            {#if m.q.missing !== 'buy'}
              <div class="big num {m.q.total >= 0 ? 'ok' : 'bad'}">{P.formatLek(m.q.total, true)} <small>{P.winRateText(m.q.winRate)}</small></div>
              <div class="sub muted num">{P.formatLek(m.q.perTicket, true)} a ticket</div>
            {/if}
            <div class="kv"><span>Pays you</span><b class="num">{P.formatMoney(m.each, sellCurrency)} each · {P.formatMoney(m.each * m.q.tickets, sellCurrency)} for {m.q.tickets}</b></div>
            <div class="kv"><span>That is</span><b class="num">{P.formatLek(m.q.payoutL)} each</b></div>
            {#if m.q.missing !== 'buy'}
              <div class="kv"><span>Break-even ask</span><b class="num {Number(sell) < m.q.breakEven ? 'bad' : ''}">{P.formatMoney(m.q.breakEven, sellCurrency)}</b></div>
            {/if}
          </section>
        {/each}
      </div>
    {/if}

    <div class="foot">
      <p class="tiny muted">
        {#if q.missing === 'buy'}Add what the tickets cost to see the profit.{:else if q.costL}They cost {P.formatLek(q.costL)} each.{/if}
        {#if v && v.fx && v.fx.day}{' '}{P.fxNote(v.fx)}{v.fx.manual && Object.keys(v.fx.manual).length ? ' · some typed by hand' : ''}{/if}
      </p>
      <button class="btn small" onclick={clear}>Clear</button>
    </div>
  </div>
  {#if pad}<CalcPad bind:buy bind:sell bind:active {buyCurrency} {sellCurrency} inputs={{ buy: buyEl, sell: sellEl }} />{/if}
</div>

<style>
  .calc { margin-top: 14px; }
  .calc.withpad { display: grid; grid-template-columns: minmax(0, 1fr) clamp(300px, 28vw, 400px); gap: 24px; align-items: start; }
  .main { min-width: 0; display: grid; gap: 14px; container-type: inline-size; }
  .card { background: var(--panel); border-radius: var(--r-card); border: 1px solid var(--line); }
  .lbl { font-size: 14px; font-weight: 600; display: grid; }
  .lbl small { font-weight: 400; font-size: 12px; color: var(--muted); }

  /* the two prices: stacked on a phone, side by side with Swap between when there is room */
  .form { padding: 14px; display: grid; gap: 14px; }
  .pair { display: grid; gap: 10px; }
  .money-field { display: grid; gap: 6px; min-width: 0; }
  .money-field .lbl { display: flex; gap: 6px; align-items: baseline; }
  .money { display: grid; grid-template-columns: minmax(0, 1fr) 92px; gap: 8px; }
  .money .input { font-size: 22px; font-weight: 700; min-height: 52px; }
  .money .input.on { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
  .money .cur { font-size: 16px; font-weight: 600; }
  .swap {
    justify-self: end; width: 36px; height: 36px; margin: -6px 0; display: grid; place-items: center; padding: 0;
    border: 1px solid var(--line); border-radius: 50%; background: var(--soft); color: var(--muted); cursor: pointer; transform: rotate(90deg);
  }
  .swap:hover { color: var(--accent); border-color: var(--accent); }

  /* Tickets and the two shares: rows on a phone, three tiles when there is room */
  .opts { display: grid; border-top: 1px solid var(--line); }
  .opt { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 10px; padding: 10px 0; }
  .opt + .opt { border-top: 1px solid var(--line); }
  .pct { display: inline-flex; align-items: center; gap: 6px; }
  .pct .input { width: 84px; text-align: right; }

  /* x1.5 … x3: one row per market */
  .asks .section-title { display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; margin: 0 0 8px; }
  .asks .section-title small { text-transform: none; letter-spacing: 0; font-size: 12.5px; font-weight: 400; color: var(--muted); }
  .grid { display: grid; grid-template-columns: auto repeat(4, minmax(0, 1fr)); gap: 6px; align-items: center; }
  .w { text-align: center; font-size: 13px; font-weight: 700; color: var(--muted); }
  .mk { font-size: 13px; font-weight: 650; padding-right: 4px; }
  .ask {
    min-height: 44px; padding: 6px 4px; border-radius: 10px; border: 1.5px solid var(--line); background: var(--panel);
    font: inherit; font-size: 14px; font-weight: 650; color: var(--ink); cursor: pointer; text-align: center;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .ask:hover { border-color: color-mix(in srgb, var(--accent) 50%, var(--line)); }
  .ask:active { transform: scale(.97); }
  .ask.on { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); }
  .ask.none { display: grid; place-items: center; color: var(--muted); border-style: dashed; cursor: default; }

  /* what each market pays: stacked on a phone, side by side when there is room */
  .msg { margin: 0; padding: 14px; }
  .results { display: grid; gap: 14px; }
  .res { padding: 14px; display: grid; gap: 8px; align-content: start; }
  .res.best { border-color: var(--ok); box-shadow: 0 0 0 1px var(--ok); }
  .res header { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 15px; }
  .tag { font-size: 12px; font-weight: 650; color: var(--ok); background: var(--okbg); padding: 2px 8px; border-radius: 99px; }
  .big { font-size: 30px; font-weight: 750; line-height: 1.1; }
  .big small { font-size: 16px; font-weight: 600; }
  .sub { margin-top: -4px; font-size: 14px; }
  .kv { display: flex; justify-content: space-between; gap: 12px; font-size: 14px; }
  .kv span { color: var(--muted); }
  .kv b { text-align: right; }
  .foot { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .foot p { margin: 0; }

  @container (min-width: 560px) {
    .pair { grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: end; gap: 12px; }
    .swap { margin: 0 0 8px; transform: none; justify-self: center; }
    .opts { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; border-top: 0; }
    .opt { grid-template-columns: none; align-content: start; justify-items: start; gap: 6px; padding: 12px; background: var(--soft); border-radius: var(--r); }
    .opt + .opt { border-top: 0; }
    .opt :global(.stepper) { background: var(--panel); }
    .results { grid-template-columns: 1fr 1fr; }
    .ask { font-size: 15px; min-height: 48px; }
    .mk { font-size: 14px; padding-right: 10px; }
  }
  @container (min-width: 760px) {
    .big { font-size: 34px; }
  }
</style>
