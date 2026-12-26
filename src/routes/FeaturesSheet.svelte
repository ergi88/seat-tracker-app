<script>
  /* Features per event (the extension's docs/plans/event-features.md 2.1):
   * your own checklist for one event, the same as the popup's and the
   * drawer's (ui/components.js featuresForm). A tick turns a feature on for
   * this event with no request needed: the work runs for the whole team, the
   * alerts come only to the people who ticked. A box that can't run here (no
   * ticket site; no viagogo or StubHub link for the Marketplace boxes, the
   * extension's docs/plans/stubhub.md phase 5) can't be ticked; one already ticked can be
   * unticked. Each box says whether it runs, and why not, with its fix. */
  import Sheet from '../ui/Sheet.svelte';
  import Icon from '../ui/Icon.svelte';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { saveFeatures, sweepDefault, lastSalePutBack } from '../lib/actions.js';

  let { eventKey = '' } = $props();
  let busy = $state('');            // the box or fix being saved

  const F = SK.features;
  const v = $derived(store.view);
  const ev = $derived(v && eventKey ? v.events.find(e => e.key === eventKey) || null : null);
  const view = $derived(ev && ev.features ? ev.features : { mine: {}, numbers: F.normalize({}).numbers, others: {} });
  /* a phone can't load a ticket site: a hand-made event becomes one through Same as a tracked event… */
  const FIX = { addSite: 'Same as a tracked event…', addViagogo: 'Edit event', sweepDefault: 'Sweep: Default', putBack: 'Put it back', pricePc: 'Settings → Price watch' };
  /* Price watch's minutes: your setting, or one of its choices for this event (never an empty number) */
  const yourEvery = $derived(v ? SK.pricewatch.settingsOf(v.settings).everyMin : 15);

  const stateOf = key => view.mine[key] || { ticked: false, state: 'cannot', text: '', fix: null };

  async function tick(f, on) {
    busy = f.key;
    try { await saveFeatures(eventKey, { [f.key]: on }, null); } catch (err) { store.toast(err.message, { tone: 'bad' }); } finally { busy = ''; }
  }
  async function setNumber(f, value) {
    if (f.number.choices && value === '') {
      busy = f.key;
      try { await saveFeatures(eventKey, null, { [f.number.key]: null }); } catch (err) { store.toast(err.message, { tone: 'bad' }); } finally { busy = ''; }
      return;
    }
    const bad = F.numberError(f.number.key, value);
    if (bad) { store.toast(`${f.label}: ${bad}.`, { tone: 'bad' }); return; }
    busy = f.key;
    try { await saveFeatures(eventKey, null, { [f.number.key]: Number(value) }); } catch (err) { store.toast(err.message, { tone: 'bad' }); } finally { busy = ''; }
  }
  async function fix(kind) {
    if (kind === 'addSite') { router.closeSheet(); setTimeout(() => router.openSheet({ kind: 'merge', from: eventKey }), 320); return; }
    if (kind === 'addViagogo') { router.closeSheet(); setTimeout(() => router.openSheet({ kind: 'event', eventKey }), 320); return; }
    if (kind === 'pricePc') { router.closeSheet(); setTimeout(() => { location.hash = '#/settings'; }, 320); return; }
    busy = kind;
    try {
      if (kind === 'sweepDefault') { await sweepDefault(eventKey); store.toast('Sector sweep back to the team default.'); }
      else if (kind === 'putBack') { await lastSalePutBack(eventKey); store.toast('Back on the last-sales scan.'); }
    } catch (err) { store.toast(err.message, { tone: 'bad' }); } finally { busy = ''; }
  }
</script>

{#if v}
  <Sheet title="Features">
    {#if !ev}
      <p class="muted">This event is no longer here: merged or deleted.</p>
    {:else}
      <p class="ff-head"><b>Your features on [{ev.num}] {ev.info.name}</b></p>
      <p class="muted small intro">A tick turns a feature on for this event with no request needed. The work runs for the whole team; the alerts come only to the people who ticked.</p>
      {#each F.GROUPS as g (g.key)}
        <h3 class="ff-group">{g.label}</h3>
        {#each F.FEATURES.filter(x => x.group === g.key) as f (f.key)}
          {@const s = stateOf(f.key)}
          {@const others = (view.others || {})[f.key] || []}
          <div class="ff-row" class:on={s.ticked} class:off={s.state !== 'running'}>
            <div class="ff-line">
              <label class="ff-box" title={f.help}>
                <input type="checkbox" checked={s.ticked} disabled={!!busy || !store.online || (s.state === 'cannot' && !s.ticked)}
                  onchange={e => tick(f, e.currentTarget.checked)} />
                <span>{f.label}</span>
              </label>
              {#if f.number && f.number.choices}
                <span class="ff-num">
                  <span class="muted small">{f.number.label}</span>
                  <select class="input" value={view.numbers[f.number.key] ? String(view.numbers[f.number.key]) : ''}
                    disabled={!s.ticked || !!busy || !store.online} title={s.ticked ? `${f.label}: how often, for this event` : 'Tick the box to change it'}
                    onchange={e => setNumber(f, e.currentTarget.value)}>
                    <option value="">your setting ({yourEvery} {f.number.unit})</option>
                    {#each f.number.choices as c (c)}<option value={String(c)}>{c} {f.number.unit}</option>{/each}
                  </select>
                </span>
              {:else if f.number}
                <span class="ff-num">
                  <span class="muted small">{f.number.label}</span>
                  <input class="input n" type="number" inputmode="numeric" min={f.number.min} max={f.number.max} value={view.numbers[f.number.key]}
                    disabled={!s.ticked || !!busy || !store.online} title={s.ticked ? `${f.label}: ${f.number.min}–${f.number.max} ${f.number.unit}` : 'Tick the box to change it'}
                    onchange={e => setNumber(f, e.currentTarget.value)} />
                  <span class="muted small">{f.number.unit}</span>
                </span>
              {/if}
            </div>
            <p class="ff-help muted small">{f.help}</p>
            {#if s.text || (s.fix && FIX[s.fix]) || others.length || (f.key === 'seats' && v.sweepLoad)}
              <div class="ff-notes">
                {#if s.text}<span class="state" class:bad={s.state === 'cannot' || s.state === 'teamOff'}>{s.text}</span>{/if}
                {#if s.fix && FIX[s.fix]}<button class="btn small" type="button" onclick={() => fix(s.fix)} disabled={!!busy || !store.online}>{FIX[s.fix]}</button>{/if}
                {#if others.length}<span class="others">also on for {others.join(', ')}</span>{/if}
                {#if f.key === 'seats' && v.sweepLoad}<span class="load">{v.sweepLoad.text}</span>{/if}
              </div>
            {/if}
          </div>
        {/each}
      {/each}
    {/if}
    {#snippet footer()}
      <button class="btn close" onclick={() => router.closeSheet()} aria-label="Close"><Icon name="down" size={18} /></button>
    {/snippet}
  </Sheet>
{/if}

<style>
  .ff-head { margin: 0 2px 4px; }
  .intro { margin: 0 2px 8px; line-height: 1.4; }
  .ff-group { margin: 16px 2px 6px; font-size: 12.5px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; color: var(--muted); }
  .ff-row { display: block; padding: 10px 12px; margin-bottom: 6px; border: 1.5px solid var(--line); border-radius: 12px; background: var(--panel); }
  .ff-row.on { border-color: var(--accent); }
  .ff-line { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .ff-box { display: inline-flex; align-items: center; gap: 8px; flex: 1; min-width: 0; font-weight: 650; }
  .ff-box input { width: 20px; height: 20px; flex: none; }
  .ff-num { display: inline-flex; align-items: center; gap: 6px; }
  .n { width: 70px; padding: 6px 8px; }
  .ff-help { margin: 4px 0 0 28px; line-height: 1.35; }
  .ff-notes { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin: 6px 0 0 28px; font-size: 13px; }
  .state { color: var(--muted); }
  .state.bad { color: var(--low); }
  .others { color: var(--accent); }
  .load { color: var(--muted); flex-basis: 100%; }
  .close { flex: none; margin-left: auto; }
</style>
