<script>
  /* The Calculator's keypad, for desktops (a wide window and a mouse):
   * a display that shows both boxes, They cost and You ask, and keys that
   * type into the one that is on. Your keyboard types the same way, from
   * anywhere on the page, so clicks and keys look the same: the key dips and
   * the digit rises into the display. Enter goes to the other box, Esc
   * empties the one that is on.
   *
   *   buy, sell      the two boxes' text (bindable)
   *   active         'buy' | 'sell': the box the keys type into (bindable)
   *   buyCurrency, sellCurrency
   *   inputs         { buy, sell }: the page's own <input>s, so a key typed
   *                  in one goes where its caret is */
  import { untrack, tick } from 'svelte';
  import { SK } from '../lib/sk.js';
  import { clean } from '../lib/decimal.js';
  import { router } from '../lib/router.svelte.js';
  import Icon from './Icon.svelte';

  let { buy = $bindable(''), sell = $bindable(''), active = $bindable('buy'), buyCurrency = 'ALL', sellCurrency = 'USD', inputs = {} } = $props();

  const P = SK.profit;
  const MAX = 12;   // digits a box takes from the keypad
  const ROWS = [
    { key: 'buy', label: 'They cost' },
    { key: 'sell', label: 'You ask' }
  ];
  const KEYS = [
    { k: '7' }, { k: '8' }, { k: '9' }, { k: 'back', label: 'Delete a digit', icon: 'backspace' },
    { k: '4' }, { k: '5' }, { k: '6' }, { k: 'clear', label: 'Empty this box', text: 'C' },
    { k: '1' }, { k: '2' }, { k: '3' }, { k: 'next', label: 'The other box', text: 'Next', tall: true },
    { k: '0', wide: true }, { k: '.', label: 'Decimal point' }
  ];

  const text = key => String((key === 'buy' ? buy : sell) ?? '');
  const put = (key, v) => { if (key === 'buy') buy = v; else sell = v; };

  /* ------------------------------------------------------------------
   * The display keeps each character with an id. Only a character that is
   * really new mounts, so it alone rises in: typing, a target picked, Swap
   * and paste all animate just what changed.
   * ------------------------------------------------------------------ */
  let seq = 0;
  const born = s => [...s].map(c => ({ id: ++seq, c, fresh: false }));
  function diff(prev, s) {
    const next = [...s];
    let p = 0;
    while (p < prev.length && p < next.length && prev[p].c === next[p]) p++;
    let q = 0;
    while (q < prev.length - p && q < next.length - p && prev[prev.length - 1 - q].c === next[next.length - 1 - q]) q++;
    const mid = next.slice(p, next.length - q).map(c => ({ id: ++seq, c, fresh: true }));
    return [...prev.slice(0, p), ...mid, ...prev.slice(prev.length - q)];
  }
  let chars = $state({ buy: born(text('buy')), sell: born(text('sell')) });
  $effect.pre(() => {
    const b = text('buy'), s = text('sell');
    untrack(() => {
      if (chars.buy.map(x => x.c).join('') !== b) chars.buy = diff(chars.buy, b);
      if (chars.sell.map(x => x.c).join('') !== s) chars.sell = diff(chars.sell, s);
    });
  });

  /* ------------------------------------------------------------------
   * One way in, for a click and for a key.
   * ------------------------------------------------------------------ */
  const keyEls = {};
  const rowEls = {};
  const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function dip(k) {
    const b = keyEls[k];
    if (!b || still || !b.animate) return;
    b.animate([
      { transform: 'scale(1)', background: 'var(--key-hit)' },
      { transform: 'scale(.92)', background: 'var(--key-hit)', offset: 0.35 },
      { transform: 'scale(1)' }
    ], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  function nope(key) {
    const r = rowEls[key];
    if (!r || still || !r.animate) return;
    r.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], { duration: 180 });
  }

  async function press(k) {
    dip(k);
    const key = active;
    if (k === 'next') { active = key === 'buy' ? 'sell' : 'buy'; return; }
    const el = inputs[key];
    const now = text(key);
    if (k === 'clear') { if (now === '') nope(key); put(key, ''); return; }
    /* where the caret is, when the page's own box has the focus; else the end */
    const mine = el && document.activeElement === el && el.selectionStart !== null;
    let a = mine ? el.selectionStart : now.length;
    let b = mine ? el.selectionEnd : now.length;
    let next;
    if (k === 'back' || k === 'del') {
      if (a === b) { if (k === 'back') a = Math.max(0, a - 1); else b = Math.min(now.length, b + 1); }
      next = now.slice(0, a) + now.slice(b);
    } else {
      if (now.length - (b - a) >= MAX) { nope(key); return; }
      next = now.slice(0, a) + k + now.slice(b);
      a += 1;
    }
    const out = clean(next);
    if (out === now) { nope(key); return; }
    put(key, out);
    if (mine) {
      await tick();
      const c = Math.min(out.length, clean(next.slice(0, a)).length);
      el.setSelectionRange(c, c);
    }
  }

  /* the keyboard, from anywhere on the page; other boxes and open sheets keep their keys */
  function onKey(e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    const t = e.target;
    const ours = t === inputs.buy || t === inputs.sell;
    const editable = t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if (editable && !ours) return;
    if (router.sheet && !ours) return;
    const plain = !t || t === document.body || ours;
    let k = null;
    if (/^[0-9]$/.test(e.key)) k = e.key;
    else if (e.key === '.' || e.key === ',' || e.key === 'Decimal') k = '.';
    else if (e.key === 'Backspace') k = 'back';
    else if (e.key === 'Delete') k = ours ? 'del' : 'back';
    else if (e.key === 'Escape' && plain) k = 'clear';
    else if ((e.key === 'Enter' || e.key === '=') && plain) k = 'next';
    if (!k) return;
    if (k === 'back' && !ours && !plain) return;   // Backspace on a button does nothing anyway
    e.preventDefault();
    press(k);
    if (k === 'next' && ours) inputs[active]?.focus();
  }
  /* a click on a key leaves the focus (and the caret) where it was */
  const keep = e => e.preventDefault();
</script>

<svelte:window onkeydown={onKey} />

<div class="pad" role="group" aria-label="Keypad">
  <div class="screen" aria-live="polite">
    {#each ROWS as row (row.key)}
      {@const s = text(row.key)}
      {@const cur = row.key === 'buy' ? buyCurrency : sellCurrency}
      <button type="button" class="row" class:on={active === row.key} bind:this={rowEls[row.key]}
        onmousedown={keep} onclick={() => (active = row.key)} aria-pressed={active === row.key}>
        <span class="top"><span>{row.label}</span><span class="cur">{s !== '' && Number(s) > 0 ? P.formatMoney(Number(s), cur) : cur}</span></span>
        <span class="digits num" class:long={s.length > 9}>
          {#if !s.length}<span class="zero">0</span>{/if}
          {#each chars[row.key] as x (x.id)}<span class:fresh={x.fresh}>{x.c}</span>{/each}
          {#if active === row.key}<span class="caret" aria-hidden="true"></span>{/if}
        </span>
      </button>
    {/each}
  </div>

  <div class="keys">
    {#each KEYS as key (key.k)}
      <button type="button" class="key" class:op={key.icon || key.text} class:next={key.k === 'next'} class:tall={key.tall} class:wide={key.wide}
        bind:this={keyEls[key.k]} onmousedown={keep} onclick={() => press(key.k)} aria-label={key.label || key.k}>
        {#if key.icon}<Icon name={key.icon} size={24} />{:else}{key.text || key.k}{/if}
      </button>
    {/each}
  </div>
  <p class="hint">Or type on your keyboard: <kbd>0–9</kbd> <kbd>.</kbd> or <kbd>,</kbd><br /><kbd>Enter</kbd> the other box · <kbd>Esc</kbd> empty it</p>
</div>

<style>
  .pad {
    --key-hit: var(--accent-soft);
    position: sticky; top: 16px;
    display: grid; gap: 14px; padding: 16px;
    background: var(--panel); border: 1px solid var(--line); border-radius: var(--r-card);
  }
  .screen { display: grid; gap: 6px; padding: 8px; background: var(--soft); border-radius: var(--r); }
  .row {
    display: grid; gap: 4px; text-align: left; width: 100%; padding: 10px 14px 8px;
    background: transparent; border: 0; border-left: 3px solid transparent; border-radius: var(--r);
    color: var(--muted); cursor: pointer; font: inherit;
  }
  .row:hover { background: var(--hover); }
  .row.on { background: var(--panel); border-left-color: var(--accent); color: var(--ink); box-shadow: 0 1px 2px var(--shadow); }
  .top { display: flex; justify-content: space-between; gap: 8px; font-size: var(--fs-sm); font-weight: 600; }
  .top .cur { color: var(--muted); font-weight: 500; }
  .digits { display: flex; align-items: center; justify-content: flex-end; min-height: 52px; overflow: hidden; white-space: nowrap; font-size: 42px; font-weight: 700; line-height: 1; }
  .digits.long { font-size: 30px; }
  .digits > span { display: inline-block; }
  .zero { color: var(--muted); opacity: .45; }
  .fresh { animation: rise .2s var(--ease) both; }
  @keyframes rise {
    from { transform: translateY(55%) scale(1.15); opacity: 0; color: var(--accent); }
    60% { color: var(--accent); }
    to { transform: none; opacity: 1; }
  }
  .caret { width: 3px; height: 38px; margin-left: 3px; background: var(--accent); border-radius: 1px; animation: blink 1s steps(1) infinite; }
  @keyframes blink { 50% { opacity: 0; } }

  .keys { display: grid; grid-template-columns: repeat(4, 1fr); grid-auto-rows: 68px; gap: 10px; }
  .key {
    display: grid; place-items: center; padding: 0;
    border: 1px solid var(--line); border-radius: 12px; background: var(--panel); color: var(--ink);
    font: inherit; font-size: 26px; font-weight: 650; font-variant-numeric: tabular-nums;
    cursor: pointer; transition: background-color .12s, border-color .12s;
  }
  .key:hover { background: var(--hover); border-color: color-mix(in srgb, var(--line) 50%, var(--muted)); }
  .key:active { background: var(--key-hit); }
  .key:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  .key.op { background: var(--soft); color: var(--muted); font-size: 19px; }
  .key.op:hover { color: var(--ink); }
  .key.next { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }
  .key.next:hover { background: color-mix(in srgb, var(--accent) 88%, var(--ink)); color: var(--accent-ink); }
  .key.tall { grid-row: span 2; }
  .key.wide { grid-column: span 2; }
  .hint { margin: 0; font-size: var(--fs-xs); color: var(--muted); line-height: 1.6; }
  kbd { font: inherit; font-size: 11px; padding: 0 4px; border: 1px solid var(--line); border-bottom-width: 2px; border-radius: 4px; background: var(--soft); color: var(--ink); }
</style>
