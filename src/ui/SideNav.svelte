<script>
  /* The sidebar, tablets and up (>= 768px; the bottom tab bar is for
   * phones). An icon rail up to 1023px, with names from 1024px. The same
   * sections and badges as the tab bar (lib/nav.js), then Notes, Settings
   * and how the PCs and this device's sync stand. */
  import Icon from './Icon.svelte';
  import PcStatus from './PcStatus.svelte';
  import { router } from '../lib/router.svelte.js';
  import { store } from '../lib/store.svelte.js';
  import { TABS, activeTab, badgesOf } from '../lib/nav.js';

  const active = $derived(activeTab(router.route, router.lastTab, true));
  const badges = $derived(badgesOf(store));
  const notes = $derived(store.view ? store.view.notesMine : 0);

  function pick(e, name) {
    if (active === name && router.route.name === name) {
      e.preventDefault();
      document.querySelector('.scroll')?.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
</script>

<nav class="side" aria-label="Sections">
  <a class="brand" href="#/" aria-label="Seat Tracker, Now">
    <img src="./icons/icon-192.png" alt="" width="28" height="28" />
    <span class="nm">Seat Tracker</span>
  </a>

  <ul class="items">
    {#each TABS as t}
      {@const b = badges[t.name]}
      <li>
        <a class="item" class:on={active === t.name} href={t.name === 'now' ? '#/' : '#/' + t.name}
          onclick={e => pick(e, t.name)} aria-current={active === t.name ? 'page' : undefined}
          aria-label={b ? `${t.label}, ${b.label}` : t.label} title={t.label}>
          <span class="ic"><Icon name={t.icon} size={22} />{#if b}<span class="badge {b.sev} dotonly" aria-hidden="true">{b.n}</span>{/if}</span>
          <span class="lbl">{t.label}</span>
          {#if b}<span class="badge {b.sev} full" aria-hidden="true">{b.n}</span>{/if}
        </a>
      </li>
    {/each}
  </ul>

  <div class="foot">
    <button class="item" type="button" onclick={() => router.openSheet({ kind: 'notes', page: location.hash || '#/' })}
      aria-label={notes ? `Notes, ${notes} assigned to you` : 'Notes'} title="Notes: bugs, issues, ideas and your own notes">
      <span class="ic"><Icon name="edit" size={22} />{#if notes}<span class="badge info dotonly" aria-hidden="true">{notes > 99 ? '99+' : notes}</span>{/if}</span>
      <span class="lbl">Notes</span>
      {#if notes}<span class="badge info full" aria-hidden="true">{notes > 99 ? '99+' : notes}</span>{/if}
    </button>
    <a class="item" class:on={active === 'settings'} href="#/settings" aria-current={active === 'settings' ? 'page' : undefined} title="Settings">
      <span class="ic"><Icon name="settings" size={22} /></span>
      <span class="lbl">Settings</span>
    </a>
    <div class="pcs"><PcStatus place="side" /></div>
  </div>
</nav>

<style>
  .side {
    position: fixed; z-index: 21; left: 0; top: var(--safe-t); bottom: 0; width: var(--nav-w);
    display: none; flex-direction: column; gap: 4px;
    padding: 12px 10px calc(12px + var(--safe-b)) calc(10px + var(--safe-l));
    background: var(--panel); border-right: 1px solid var(--line);
    view-transition-name: sidenav;
  }
  @media (min-width: 768px) { .side { display: flex; } }
  .brand { display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 0 8px; margin-bottom: 8px; color: var(--ink); font-weight: 750; font-size: var(--fs-md); letter-spacing: -.01em; text-decoration: none; }
  .brand img { border-radius: 6px; flex: none; }
  .items { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
  .item {
    position: relative; display: flex; align-items: center; gap: 12px; width: 100%; min-height: 44px; padding: 0 10px;
    border: 0; border-radius: var(--r); background: none; color: var(--muted); font: inherit; font-size: var(--fs-md); font-weight: 600;
    text-decoration: none !important; cursor: pointer; text-align: left;
  }
  .item:hover { background: var(--hover); color: var(--ink); }
  .item.on { background: var(--selected); color: var(--ink); }
  .item.on::before { content: ''; position: absolute; left: 0; top: 8px; bottom: 8px; width: 3px; border-radius: 2px; background: var(--accent); }
  .item.on .ic { color: var(--accent); }
  .ic { position: relative; display: grid; flex: none; }
  .lbl { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .foot { margin-top: auto; display: grid; gap: 2px; padding-top: 10px; border-top: 1px solid var(--line); }
  .pcs { padding: 8px 0 0; }

  .badge { min-width: 20px; height: 20px; padding: 0 6px; border-radius: 10px; font-size: 11px; font-weight: 800; display: grid; place-items: center; line-height: 1; }
  .badge.crit { background: var(--sev-crit); color: var(--sev-crit-ink); animation: blink 1.2s ease-in-out infinite; }
  .badge.warn { background: var(--warn); color: var(--warn-ink); }
  .badge.info { background: var(--accent); color: var(--accent-ink); }
  .badge.dotonly { display: none; position: absolute; top: -6px; right: -10px; border: 2px solid var(--panel); }
  @keyframes blink { 50% { transform: scale(1.15); } }
  @media (prefers-reduced-motion: reduce) { .badge.crit { animation: none; } }

  /* the rail (768–1023px): icons, the name small under each */
  @media (max-width: 1023.98px) {
    .side { padding-left: calc(6px + var(--safe-l)); padding-right: 6px; align-items: stretch; }
    .brand { justify-content: center; padding: 0; }
    .brand .nm { display: none; }
    .item { flex-direction: column; justify-content: center; gap: 3px; min-height: 56px; padding: 6px 2px; font-size: 11px; text-align: center; }
    .item.on::before { top: 12px; bottom: 12px; }
    .lbl { flex: none; width: 100%; }
    .badge.full { display: none; }
    .badge.dotonly { display: grid; }
    .pcs { display: flex; justify-content: center; }
  }
</style>
