<script>
  /* Short notices. Each has a severity, shown by its stripe, dot and
   * icon (never by colour alone): crit ('bad': something failed),
   * warn ('low'), ok ('ok', 'good'), info ('alert': an alert came in, or
   * no tone). Phones: above the tab bar; wider: bottom right. Failures are
   * announced at once (role alert), the rest politely. */
  import { store } from '../lib/store.svelte.js';
  import { fly } from 'svelte/transition';

  const SEV = { bad: 'crit', low: 'warn', ok: 'ok', good: 'ok', alert: 'info' };
  const sevOf = t => SEV[t.tone] || 'info';
  const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
</script>

<div class="toasts" aria-live="polite">
  {#each store.toasts as t (t.id)}
    {@const sev = sevOf(t)}
    <div class="toast {sev} {t.tone === 'alert' ? 'alert' : ''}" role={sev === 'crit' ? 'alert' : 'status'} transition:fly={{ y: 16, duration: reduce ? 0 : 200 }}>
      <span class="ic" aria-hidden="true">{sev === 'crit' ? '!' : sev === 'warn' ? '!' : sev === 'ok' ? '✓' : 'i'}</span>
      <span class="txt">{t.text}</span>
      {#if t.action}
        <button onclick={() => { t.action.run(); store.dismiss(t.id); }}>{t.action.label}</button>
      {/if}
      <button class="x" onclick={() => store.dismiss(t.id)} aria-label="Dismiss">×</button>
    </div>
  {/each}
</div>

<style>
  .toasts {
    position: fixed; left: 0; right: 0; z-index: 60; pointer-events: none;
    bottom: calc(var(--tabbar-h) + var(--safe-b) + 10px);
    display: grid; justify-items: center; gap: 8px; padding: 0 12px;
  }
  @media (min-width: 768px) {
    .toasts { left: auto; right: calc(20px + var(--safe-r)); bottom: calc(20px + var(--safe-b)); width: min(420px, calc(100vw - var(--nav-w) - 40px)); justify-items: stretch; padding: 0; }
  }
  .toast {
    pointer-events: auto; display: flex; align-items: center; gap: 10px; max-width: 560px; width: 100%;
    padding: 10px 6px 10px 12px; border-radius: var(--r-card); font-size: var(--fs-md);
    /* the toast's own dark colours in both themes, as before */
    background: #1f232b; color: #f2f4f8; box-shadow: inset 3px 0 0 #8fb4ff;
  }
  .ic { flex: none; width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; font-size: 12px; font-weight: 900; line-height: 1; background: #8fb4ff; color: #1f232b; }
  .toast.alert { background: #1d2b4a; }
  .toast.crit { background: #5a1d19; box-shadow: inset 3px 0 0 var(--s-bad); }
  .toast.crit .ic { background: var(--s-bad); color: var(--on-fill); }
  .toast.warn { box-shadow: inset 3px 0 0 var(--s-low); }
  .toast.warn .ic { background: var(--s-low); color: #1f232b; }
  .toast.ok { box-shadow: inset 3px 0 0 var(--s-ok); }
  .toast.ok .ic { background: var(--s-ok); color: var(--on-fill); }
  .txt { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; }
  button { flex: none; border: 0; background: none; color: #8fb4ff; font-weight: 700; font-size: var(--fs-md); padding: 6px 6px; min-height: 36px; border-radius: var(--r); cursor: pointer; }
  button:hover { background: rgba(255, 255, 255, .08); }
  .x { width: 32px; padding: 0; color: rgba(242, 244, 248, .7); font-size: 20px; font-weight: 400; }
</style>
