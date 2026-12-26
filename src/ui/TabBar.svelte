<script>
  /* The bottom tab bar, phones only (< 768px): the sidebar (SideNav)
   * takes over from tablets up. Badges by severity: lib/nav.js. */
  import Icon from './Icon.svelte';
  import { router } from '../lib/router.svelte.js';
  import { store } from '../lib/store.svelte.js';
  import { TABS, activeTab, badgesOf } from '../lib/nav.js';

  const active = $derived(activeTab(router.route, router.lastTab));
  const badges = $derived(badgesOf(store));

  function pick(name) {
    if (active === name && router.route.name === name) {
      /* tapping the tab you are on scrolls back to the top, as native tabs do */
      document.querySelector('.scroll')?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    router.go(name === 'now' ? '#/' : '#/' + name);
  }
</script>

<nav class="tabbar" aria-label="Sections">
  {#each TABS as t}
    {@const b = badges[t.name]}
    <button class="tab" class:on={active === t.name} onclick={() => pick(t.name)} aria-current={active === t.name ? 'page' : undefined}
      aria-label={b ? `${t.label}, ${b.label}` : undefined}>
      <span class="ic">
        <Icon name={t.icon} size={24} />
        {#if b}<span class="badge {b.sev}" aria-hidden="true">{b.n}</span>{/if}
      </span>
      <span class="lbl">{t.label}</span>
    </button>
  {/each}
</nav>

<style>
  .tabbar {
    position: fixed; left: 0; right: 0; bottom: 0; z-index: 20;
    display: grid; grid-template-columns: repeat(5, 1fr);
    height: calc(var(--tabbar-h) + var(--safe-b)); padding: 0 var(--safe-r) var(--safe-b) var(--safe-l);
    background: var(--bar); border-top: 1px solid var(--line);
    -webkit-backdrop-filter: saturate(160%) blur(18px); backdrop-filter: saturate(160%) blur(18px);
    view-transition-name: tabbar;
  }
  @media (min-width: 768px) { .tabbar { display: none; } }
  .tab {
    position: relative; display: grid; justify-items: center; align-content: center; gap: 2px;
    border: 0; background: none; color: var(--muted); cursor: pointer; padding: 6px 0 0;
  }
  .tab.on { color: var(--accent); }
  /* the active tab: a short bar on top, so it is not told by colour alone */
  .tab.on::before { content: ''; position: absolute; top: -1px; left: 30%; right: 30%; height: 2px; background: var(--accent); }
  .tab:active .ic { transform: scale(.88); }
  .ic { position: relative; display: grid; transition: transform .12s var(--ease); }
  .lbl { font-size: 11px; font-weight: 600; }
  .badge {
    position: absolute; top: -5px; left: 15px; min-width: 18px; height: 18px; padding: 0 5px;
    border-radius: 9px; font-size: 11px; font-weight: 800; line-height: 1;
    display: grid; place-items: center; border: 2px solid var(--bg);
  }
  .badge.crit { background: var(--sev-crit); color: var(--sev-crit-ink); animation: blink 1.2s ease-in-out infinite; }
  .badge.warn { background: var(--warn); color: var(--warn-ink); }
  .badge.info { background: var(--accent); color: var(--accent-ink); }
  @keyframes blink { 50% { transform: scale(1.18); } }
  @media (prefers-reduced-motion: reduce) { .badge.crit { animation: none; } }
</style>
