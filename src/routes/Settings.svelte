<script>
  import { decimal } from '../lib/decimal.js';
  import Page from '../ui/Page.svelte';
  import Icon from '../ui/Icon.svelte';
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { router, href } from '../lib/router.svelte.js';
  import { saveSettings, setDisplayName, testPhone, savePriceWatchSettings, saveListingSyncSettings } from '../lib/actions.js';
  import { ago, clock, plural } from '../lib/fmt.js';
  import TimeField from '../ui/TimeField.svelte';
  import { canBadge, installed, permission, askPermission } from '../lib/badge.js';

  const v = $derived(store.view);
  /* the newest extension version the team has released (What's new) */
  const latestExt = $derived(((v && v.whatsNew) || []).find(e => e.product === 'extension')?.version || '');
  const s = $derived(v ? v.settings : null);
  const theme = $derived(store.deviceSettings.theme || 'system');

  async function save(changes, ok) {
    try { await saveSettings(changes); if (ok) store.toast(ok); }
    catch (e) { store.toast(e.message, { tone: 'bad' }); }
  }
  /* the viagogo score (team): the two percentages are kept as fractions. Each field saves only
     itself (saveSettings deep-merges it into the team's vgScore), so it never puts back another
     field's old value */
  const pctOf = x => Math.round((Number(x) || 0) * 1000) / 10;
  function saveScore(key, raw, kind) {
    const n = Number(String(raw).replace(',', '.'));
    if (raw === '' || !Number.isFinite(n)) return;
    /* the margin can be up to 100% (shown + margin = listed), the cut up to 50% */
    const value = kind === 'pct' ? Math.min(key === 'margin' ? 100 : 50, Math.max(0, n)) / 100 : Math.min(20, Math.max(0, Math.round(n)));
    save({ vgScore: { [key]: value } }, 'Saved for the whole team');
  }
  /* Price watch (yours; the extension's docs/plans/price-watch.md): your PC, how often, the gap, the max drop */
  const PW = SK.pricewatch;
  const pw = $derived(v && v.priceWatch ? v.priceWatch : null);
  async function savePw(changes) {
    try { await savePriceWatchSettings(changes); store.toast('Saved'); } catch (e) { store.toast(e.message, { tone: 'bad' }); }
  }
  /* Sync listings (yours; the extension's core/listingsync.js): the PC the Inventory tab's button asks */
  const ls = $derived(v && v.listingSync ? v.listingSync : null);
  async function saveLs(device) {
    try { await saveListingSyncSettings({ device }); store.toast('Saved'); } catch (e) { store.toast(e.message, { tone: 'bad' }); }
  }
  function savePwNumber(key, raw) {
    const n = Number(String(raw).replace(',', '.'));
    if (raw === '' || !Number.isFinite(n) || n <= 0) return;
    savePw(key === 'maxDrop' ? { maxDrop: Math.min(25, Math.max(1, Math.round(n))) / 100 } : { gap: Math.min(50, n) });
  }
  async function rename(name) {
    if (!name.trim() || name.trim() === v.displayName) return;
    try { await setDisplayName(name); store.toast('Name saved'); } catch (e) { store.toast(e.message, { tone: 'bad' }); }
  }
  async function test() {
    try { await testPhone(); store.toast('Test sent. Check your phone.'); } catch (e) { store.toast(e.message, { tone: 'bad' }); }
  }
  function route(type, where, on) {
    save({ notify: { [type]: { [where]: on } } });
  }
  async function signOut() {
    await store.signOut();
    location.hash = '#/';
  }
  let syncing = $state(false);
  async function syncNow() {
    syncing = true;
    const ok = await store.syncFull();
    syncing = false;
    store.toast(ok ? 'Up to date' : `Not synced: ${store.sync.error}`, { tone: ok ? '' : 'bad' });
  }
  const builtAt = new Date(__BUILT_AT__);
  const syncedText = $derived.by(() => {
    store.now;
    if (!store.sync.at) return 'not yet';
    const s = Math.max(0, Math.round((store.now - store.sync.at) / 1000));
    return s < 10 ? 'just now' : s < 60 ? `${s} s ago` : ago(store.sync.at);
  });
  /* notifications from the app itself, and the icon badge: what this phone allows */
  let perm = $state(permission());
  const autoCount = $derived(v ? v.attention.length : 0);
  const appNotify = $derived(store.deviceSettings.appNotify !== false);
  const PERM_TEXT = {
    granted: 'Notifications allowed',
    denied: 'Notifications blocked',
    default: 'Notifications not asked yet',
    unsupported: 'This browser has no notifications'
  };
  const notifyHint = $derived(
    !installed() ? 'Open the app from its home-screen icon (Share → Add to Home Screen), not from Safari: notifications and the badge only work on an installed app.'
      : perm === 'denied' ? 'Notifications were refused. Turn them on in the iPhone Settings → Notifications → Seat Tracker, then come back.'
        : perm !== 'granted' ? 'Allow notifications to get alerts as notifications and the count on the app icon.'
          : appNotify ? 'New alerts show as notifications while the app is open or just left. With the app closed, ntfy still brings them.'
            : 'New alerts show as a message inside the app. ntfy still brings them with the app closed.');
  async function ask() {
    perm = await askPermission();
    store.toast(PERM_TEXT[perm], { tone: perm === 'granted' ? '' : 'bad' });
  }

  const phoneLink = $derived(s && s.phoneTopic ? `${s.ntfyServer}/${encodeURIComponent(s.phoneTopic)}` : '');

  /* ---------------- section tabs ----------------
   * The strip sticks under the top bar. Scrolling moves the active tab to
   * the section under it; a tap scrolls to that section. */
  const SECTIONS = [
    { key: 'you', label: 'You' }, { key: 'alerts', label: 'Alerts' }, { key: 'buying', label: 'Buying' },
    { key: 'team', label: 'Team' }, { key: 'app', label: 'App' }
  ];
  let strip = $state();
  let active = $state('you');
  let scroller = null;
  let lockUntil = 0;                       // while a tap's smooth scroll runs, the tapped tab stays on

  /* where a section's top sits once the strip has stuck: just under it */
  function line() {
    const cs = getComputedStyle(strip);
    const top = scroller.getBoundingClientRect().top + parseFloat(cs.top);
    /* on a wide page the strip is a list beside the sections: it covers none of them */
    return cs.flexDirection === 'column' ? top : top + strip.offsetHeight;
  }
  function setActive(k) {
    if (active === k) return;
    active = k;
    const b = strip && strip.querySelector(`[data-k="${k}"]`);
    if (b && getComputedStyle(strip).flexDirection !== 'column') strip.scrollTo({ left: b.offsetLeft - (strip.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
  }
  function spy() {
    if (!scroller || !strip || performance.now() < lockUntil) return;
    const at = line() + 16;
    let cur = SECTIONS[0].key;
    for (const t of SECTIONS) {
      const el = document.getElementById('s-' + t.key);
      if (el && el.getBoundingClientRect().top <= at) cur = t.key;
    }
    /* the last sections may be too short to reach the top: the end of the page is theirs */
    if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4) cur = SECTIONS[SECTIONS.length - 1].key;
    setActive(cur);
  }
  function go(k) {
    const el = document.getElementById('s-' + k);
    if (!el || !scroller) return;
    setActive(k);
    lockUntil = performance.now() + 800;
    scroller.scrollTo({ top: scroller.scrollTop + el.getBoundingClientRect().top - line() - 8, behavior: 'smooth' });
  }
  $effect(() => {
    if (!strip || scroller) return;
    scroller = strip.closest('.scroll');
    if (!scroller) return;
    const onScroll = () => spy();
    const onEnd = () => { lockUntil = 0; spy(); };
    scroller.addEventListener('scroll', onScroll, { passive: true });
    scroller.addEventListener('scrollend', onEnd);
    return () => { scroller.removeEventListener('scroll', onScroll); scroller.removeEventListener('scrollend', onEnd); scroller = null; };
  });
</script>

<Page title="Settings" back={() => router.back('#/')} refresh={false} wide>
  {#if s}
  <!-- a wide page: the sections' list on the left, the sections beside it -->
  <div class="set">
    <!-- one tab per section; it follows the scroll, and a tap scrolls to its section -->
    <nav class="tabs" bind:this={strip} aria-label="Settings sections">
      {#each SECTIONS as t (t.key)}
        <button data-k={t.key} class:on={active === t.key} aria-current={active === t.key ? 'true' : undefined} onclick={() => go(t.key)}>{t.label}</button>
      {/each}
    </nav>

    <div class="secs">
    <section class="sec you" id="s-you">
      <header class="sec-head"><span class="sec-icon"><Icon name="user" size={20} /></span><span><h2>You</h2><p>Your name, how the app looks, and defaults for new requests</p></span></header>
      <h3 class="section-title">Profile</h3>
      <div class="group pad">
        <label class="field"><span>Display name (what teammates see)</span>
          <input class="input" value={v.displayName} onchange={e => rename(e.currentTarget.value)} /></label>
        <p class="muted small">Signed in as {store.user.email}</p>
      </div>
      <h3 class="section-title">Appearance</h3>
      <div class="seg">
        {#each [['system', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']] as [k, label]}
          <button class:on={theme === k} onclick={() => store.saveDeviceSettings({ theme: k })}>{label}</button>
        {/each}
      </div>
      <h3 class="section-title">Requests order</h3>
      <div class="seg two-way">
        {#each [['options', 'Fewest options first'], ['number', 'By number']] as [k, label]}
          <button class:on={s.listSort === k} onclick={() => save({ listSort: k })}>{label}</button>
        {/each}
      </div>
      <h3 class="section-title">New requests</h3>
      <div class="group pad">
        <label class="switch"><span>Side by side by default</span>
          <input type="checkbox" checked={s.together} onchange={e => save({ together: e.currentTarget.checked })} /></label>
        <div class="two">
          <label class="field"><span>Block warn</span><input class="input" type="number" inputmode="numeric" value={s.defaultWarn} onchange={e => save({ defaultWarn: Number(e.currentTarget.value) })} /></label>
          <label class="field"><span>Options warn</span><input class="input" type="number" inputmode="numeric" value={s.defaultOpts} onchange={e => save({ defaultOpts: Number(e.currentTarget.value) })} /></label>
        </div>
      </div>
    </section>

    <section class="sec alerts" id="s-alerts">
      <header class="sec-head"><span class="sec-icon"><Icon name="bell" size={20} /></span><span><h2>Alerts</h2><p>What reaches your phone and this app, and when</p></span></header>
      <h3 class="section-title">Notifications and badge</h3>
      <div class="group">
        <div class="row static">
          <span class="grow"><span class="title">{PERM_TEXT[perm]}</span>
            <span class="sub">{installed() ? 'Opened from the home screen' : 'Opened in the browser'} · {canBadge() ? 'badge supported' : 'no badge here'}</span></span>
          {#if perm === 'default'}
            <button class="btn small primary" onclick={ask}>Ask for permission</button>
          {:else if perm !== 'unsupported'}
            <button class="btn small" onclick={ask}>Ask again</button>
          {/if}
        </div>
        <div class="pad">
          <label class="switch"><span>Show alerts as notifications</span>
            <input type="checkbox" checked={appNotify} disabled={perm !== 'granted'}
              onchange={e => store.saveDeviceSettings({ appNotify: e.currentTarget.checked })} /></label>
        </div>
        <div class="row static">
          <span class="grow"><span class="title">Badge on the app icon</span>
            <span class="sub">{autoCount} request{autoCount === 1 ? '' : 's'} needing you</span></span>
        </div>
      </div>
      <p class="muted small hint">{notifyHint}</p>
      <h3 class="section-title">Phone alerts (ntfy)</h3>
      <div class="group pad">
        <label class="field"><span>Your ntfy topic</span>
          <input class="input" value={s.phoneTopic} autocapitalize="off" autocomplete="off" spellcheck="false"
            onchange={e => save({ phoneTopic: e.currentTarget.value.trim() }, 'Topic saved')} placeholder="a long, hard-to-guess name" /></label>
        <div class="buttons">
          <button class="btn small" onclick={test} disabled={!s.phoneTopic}>Send a test</button>
          {#if phoneLink}<a class="btn small" href={phoneLink} target="_blank" rel="noopener"><Icon name="external" size={16} /> Open in ntfy</a>{/if}
        </div>
        <p class="muted small">The extension pushes every alert to this topic from whichever PC finds the change, so alerts reach you with this app closed. Install the ntfy app and subscribe to the same topic.</p>
      </div>
      <h3 class="section-title">Which alerts</h3>
      <div class="group">
        <div class="row head"><span class="grow"></span><span class="col">Phone</span><span class="col">PCs</span></div>
        {#each SK.settings.NOTIFY_TYPES as t}
          <!-- locked: the double-sale alarm, always on (core/settings.js) -->
          <div class="row static">
            <span class="grow">{t.label}{#if t.locked}<small class="muted"> · always on, through mute and quiet hours</small>{:else if t.inbox}<small class="muted"> · through mute and quiet hours; PCs: Inbox only, never a pop-up</small>{/if}</span>
            <span class="col"><input type="checkbox" checked={t.locked || s.notify[t.key].phone} disabled={t.locked} onchange={e => route(t.key, 'phone', e.currentTarget.checked)} aria-label="{t.label} on the phone" /></span>
            <span class="col"><input type="checkbox" checked={t.locked || s.notify[t.key].desktop} disabled={t.locked} onchange={e => route(t.key, 'desktop', e.currentTarget.checked)} aria-label="{t.label} on PCs" /></span>
          </div>
        {/each}
      </div>
      <h3 class="section-title">Quiet hours (phone)</h3>
      <div class="group pad">
        <label class="switch"><span>Quiet at night</span>
          <input type="checkbox" checked={s.quiet.enabled} onchange={e => save({ quiet: { enabled: e.currentTarget.checked } })} /></label>
        {#if s.quiet.enabled}
          <div class="two">
            <label class="field"><span>From</span><TimeField value={s.quiet.from} onchange={v => save({ quiet: { from: v } })} /></label>
            <label class="field"><span>To</span><TimeField value={s.quiet.to} onchange={v => save({ quiet: { to: v } })} /></label>
          </div>
          <label class="switch"><span>Still tell me when tickets become available</span>
            <input type="checkbox" checked={s.quiet.allowAvailable} onchange={e => save({ quiet: { allowAvailable: e.currentTarget.checked } })} /></label>
        {/if}
      </div>
      {#if pw}
        <h3 class="section-title" id="s-pricewatch">Price watch (yours)</h3>
        <div class="group pad">
          <label class="field" title="The PC that watches your events and changes a price when you press Update: one of yours, signed in to viagogo, left on"><span>Price watch PC</span>
            <select class="input" value={pw.settings.device} onchange={e => savePw({ device: e.currentTarget.value })} disabled={!store.online}>
              <option value="">None (price watch stops)</option>
              {#each pw.pcs as p (p.id)}<option value={p.id}>{p.name}{p.online ? '' : ' · offline'}</option>{/each}
              {#if pw.settings.device && !pw.pcs.some(p => p.id === pw.settings.device)}<option value={pw.settings.device}>A PC no longer on the list</option>{/if}
            </select></label>
          <div class="limits">
            <label class="field"><span>Every</span>
              <select class="input" value={String(pw.settings.everyMin)} onchange={e => savePw({ everyMin: Number(e.currentTarget.value) })} disabled={!store.online}>
                {#each PW.EVERY_CHOICES as n (n)}<option value={String(n)}>{n} min</option>{/each}
              </select></label>
            <label class="field" title="How far below the competitor's shown price the suggested price should show"><span>Gap</span>
              <input class="input num" type="text" inputmode="decimal" use:decimal value={pw.settings.gap} onchange={e => savePwNumber('gap', e.currentTarget.value)} disabled={!store.online} /></label>
            <label class="field" title="The most one Update price may lower a listing. A bigger drop gets no Update button"><span>Max drop per update %</span>
              <input class="input num" type="number" inputmode="numeric" min="1" max="25" value={Math.round(pw.settings.maxDrop * 100)} onchange={e => savePwNumber('maxDrop', e.currentTarget.value)} disabled={!store.online} /></label>
          </div>
          <p class="muted small">{!pw.device ? 'No price watch PC: nothing is watched. Pick one of your PCs that stays on and signed in to viagogo.'
            : `${pw.device.name} is ${pw.device.online ? 'online' : `offline${pw.device.since ? ` since ${clock(pw.device.since)}` : ''}`}.`}
            Turn it on per event on the event's page. When a competitor shows cheaper in your section you get Competitor ahead, with Update to $…: that changes only that listing's price.</p>
        </div>
      {/if}
      {#if ls}
        <h3 class="section-title" id="s-listingsync">Sync listings (yours)</h3>
        <div class="group pad">
          <label class="field" title="The PC the Inventory tab's Sync listings asks to read all your viagogo listings: one of yours, signed in to viagogo, left on"><span>Listings sync PC</span>
            <select class="input" value={ls.settings.device} onchange={e => saveLs(e.currentTarget.value)} disabled={!store.online}>
              <option value="">Your Price watch PC</option>
              {#each ls.pcs as p (p.id)}<option value={p.id}>{p.name}{p.online ? '' : ' · offline'}</option>{/each}
              {#if ls.settings.device && !ls.pcs.some(p => p.id === ls.settings.device)}<option value={ls.settings.device}>A PC no longer on the list</option>{/if}
            </select></label>
          <p class="muted small">{!ls.pc ? 'No PC is set, here or for Price watch: Sync listings cannot run. Pick one of your PCs that stays on and signed in to viagogo.'
            : `Sync listings goes to ${ls.pc.name}${ls.pc.from === 'priceWatch' ? ' (your Price watch PC)' : ''}, ${ls.pc.online ? 'online now' : `offline${ls.pc.since ? ` since ${clock(ls.pc.since)}` : ''}: a press fails at once`}.`}
            Press Sync listings on the Inventory tab after adding or changing a listing on viagogo from the phone: that PC reads all your listings within 30 s. You get a push when it starts and when it ends (through mute and quiet hours), and the result in Inbox.{ls.lastLine ? ` Last: ${ls.lastLine}.` : ''}</p>
        </div>
      {/if}
    </section>

    <section class="sec buying" id="s-buying">
      <header class="sec-head"><span class="sec-icon"><Icon name="ticket" size={20} /></span><span><h2>Buying</h2><p>Your buying accounts and how many tickets each may buy</p></span></header>
      <h3 class="section-title">Accounts</h3>
      <div class="group">
        <a class="row" href={href.accounts()}>
          <span class="grow"><span class="title">Buying accounts</span>
            <span class="sub">{v.accounts.length ? `${v.accounts.length} saved · only you see them` : 'Save the emails you buy tickets with'}</span></span>
          <Icon name="chev" size={18} />
        </a>
      </div>
      <h3 class="section-title">Ticket PDFs</h3>
      <div class="group">
        <a class="row" href={href.pdf()}>
          <span class="grow"><span class="title">PDF tools</span>
            <span class="sub">Merge pages from several PDFs into one, or split a PDF into several files</span></span>
          <Icon name="chev" size={18} />
        </a>
      </div>
      <h3 class="section-title">Tickets per account, by site (whole team)</h3>
      <div class="group pad">
        <div class="limits">
          {#each SK.siteList() as site (site.id)}
            <label class="field"><span>{site.label}</span>
              <input class="input num" type="number" inputmode="numeric" min="0" value={s.buyLimits[site.id] || ''} placeholder="none"
                onchange={e => save({ buyLimits: { [site.id]: Number(e.currentTarget.value) || 0 } }, 'Saved for the whole team')} /></label>
          {/each}
        </div>
        <p class="muted small">The default for every event on that site. An event that differs gets its own on its page, under Buys.</p>
      </div>
    </section>

    <section class="sec team" id="s-team">
      <header class="sec-head"><span class="sec-icon"><Icon name="pc" size={20} /></span><span><h2>Team</h2><p>Shared by everyone: venues, scanning and the PCs that do it</p></span></header>
      <h3 class="section-title">Venues</h3>
      <div class="group">
        <a class="row" href={href.venues()}>
          <span class="grow"><span class="title">Venues</span>
            <span class="sub">{v.venues.length ? `${v.venues.length} saved · time zone, sections, drawn map` : 'None yet: time zone, sections, drawn map'}</span></span>
          <Icon name="chev" size={18} />
        </a>
      </div>
      <h3 class="section-title">Scanning</h3>
      <div class="group pad">
        <label class="field"><span>Auto-check every (minutes, 0 = off)</span>
          <input class="input" type="number" inputmode="numeric" min="0" max="1440" value={s.autoMin}
            onchange={e => save({ autoMin: SK.util.clampInt(e.currentTarget.value, 5, 0, 1440) }, 'Saved for the whole team')} /></label>
        <p class="muted small">Each event can still have its own interval, set on a PC.</p>
        <!-- the extension's docs/plans/listing-scans.md D9, D25: how often PCs scan each event's
             viagogo and StubHub pages in a background tab -->
        <label class="field"><span>Listing scans every</span>
          <select class="input" value={String(s.listScanMin)}
            onchange={e => save({ listScanMin: Number(e.currentTarget.value) }, 'Saved for the whole team')}>
            {#each SK.listScan.EVERY_CHOICES as n (n)}<option value={String(n)}>{n ? SK.listScan.everyText(n).replace(/^every/, 'Every') : 'Off'}</option>{/each}
          </select></label>
        <p class="muted small">PCs that take part scan each event's viagogo and StubHub listings in a background tab this often, once someone has scanned the page by hand. An event can have its own interval and pick what the scans read, on its page.</p>
      </div>
      <h3 class="section-title">viagogo score</h3>
      <div class="group pad">
        <div class="limits">
          <label class="field"><span>Default margin %</span>
            <input class="input num" type="text" inputmode="decimal" use:decimal value={pctOf(s.vgScore.margin)} onchange={e => saveScore('margin', e.currentTarget.value, 'pct')} /></label>
          <label class="field"><span>viagogo cut %</span>
            <input class="input num" type="text" inputmode="decimal" use:decimal value={pctOf(s.vgScore.cut)} onchange={e => saveScore('cut', e.currentTarget.value, 'pct')} /></label>
          <label class="field"><span>Profit weight</span>
            <input class="input num" type="number" inputmode="numeric" min="0" max="20" value={s.vgScore.adjProfit} onchange={e => saveScore('adjProfit', e.currentTarget.value)} /></label>
          <label class="field"><span>Demand weight</span>
            <input class="input num" type="number" inputmode="numeric" min="0" max="20" value={s.vgScore.adjDemand} onchange={e => saveScore('adjDemand', e.currentTarget.value)} /></label>
          <label class="field"><span>Competition weight</span>
            <input class="input num" type="number" inputmode="numeric" min="0" max="20" value={s.vgScore.adjCompetition} onchange={e => saveScore('adjCompetition', e.currentTarget.value)} /></label>
        </div>
        <p class="muted small">A listing's sell price is its viagogo price taken back through the margin, less viagogo's cut; its score compares that with the section's face value (x2 is 80). The margin is measured on the team's listings when a scan shows them: this one is used when none does. The weights are the most points profit, demand and competition can add or take off (0 turns one off).</p>
      </div>
      <h3 class="section-title">PCs</h3>
      <div class="group">
        {#each v.devices as d (d.id)}
          <div class="row static">
            <span class="dot {d.blocked ? 'bad' : d.online ? 'ok' : ''}"></span>
            <span class="grow"><span class="title">{d.name}</span><span class="sub">{d.owner} · {d.version ? 'Seat Tracker ' + d.version + ' · ' : ''}{d.online ? 'online' : 'seen ' + ago(d.lastSeen)}</span>
              <span class="sub" class:pc-warn={d.assigned && d.scanWhy}>{d.assigned ? `picked to scan ${plural(d.assigned, 'event')}` : 'no event picked'} · {d.scanWhy === '' ? 'can run listing scans now' : d.scanWhy === 'offline' ? (d.assigned ? 'offline: the team\'s PCs scan its events' : 'offline') : `can't run listing scans: it ${SK.listScan.PC_WHY[d.scanWhy] || 'is not ready'}`}</span></span>
            {#if d.blocked}<span class="pill bad" title="The team requires {v.requiredUpdate ? v.requiredUpdate.version : 'a newer version'}: this PC does nothing until it is updated">needs update</span>{/if}
          </div>
        {:else}
          <div class="row static muted">No PC has signed in yet.</div>
        {/each}
      </div>
      {#if v.requiredUpdate}
        <p class="muted small">Every PC must run Seat Tracker {v.requiredUpdate.version} (shared in a PC's Updates). One on an older version does nothing for the team until it is updated.</p>
      {/if}
    </section>

    <section class="sec app" id="s-app">
      <header class="sec-head"><span class="sec-icon"><Icon name="settings" size={20} /></span><span><h2>App</h2><p>Syncing, updates and signing out</p></span></header>
      <h3 class="section-title">Sync and updates</h3>
      <div class="group">
        <div class="row static">
          <span class="grow"><span class="title">Team data</span>
            <span class="sub" class:bad={store.stale || store.sync.error}>{store.sync.error ? 'Not syncing: ' + store.sync.error : 'Synced ' + syncedText}</span></span>
          <button class="btn small" onclick={syncNow} disabled={syncing || !store.online}>{syncing ? 'Syncing…' : 'Sync now'}</button>
        </div>
        <div class="row static">
          <span class="grow"><span class="title">App {__APP_VERSION__}{latestExt ? ` · Extension ${latestExt}` : ''}</span>
            <span class="sub">{store.update.ready ? 'A newer version is ready' : 'Built ' + builtAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ' ' + clock(builtAt.getTime())}</span></span>
          {#if store.update.ready}
            <button class="btn small primary" onclick={() => store.reloadApp()}>Update</button>
          {:else}
            <button class="btn small" onclick={() => store.checkForUpdate(false)} disabled={store.update.checking || !store.online}>{store.update.checking ? 'Checking…' : 'Check'}</button>
          {/if}
        </div>
        <a class="row" href={href.whatsnew()}>
          <span class="grow"><span class="title">What's new</span>
            <span class="sub">Every version of the app and the extension: what changed and where</span></span>
          <Icon name="chev" size={18} />
        </a>
        <div class="row static">
          <span class="grow"><span class="title">Reload the app</span>
            <span class="sub">Starts it again, like refreshing a browser tab</span></span>
          <button class="btn small" onclick={() => store.reloadApp()}>Reload</button>
        </div>
      </div>
      <p class="muted small hint">New team data arrives by itself every 15 seconds while the app is open, and the moment you open it again. Pull down on any list to sync from scratch.</p>
      <button class="btn block danger out" onclick={signOut}>Sign out</button>
      <p class="muted tiny center">Seat Tracker app {__APP_VERSION__} · shared code from extension {SK.config.version}</p>
    </section>
    </div>
  </div>
  {/if}
</Page>

<style>
  .pc-warn { color: var(--low); }
  .pad { padding: 14px 16px; display: grid; gap: 12px; }
  .seg { display: grid; grid-template-columns: repeat(3, 1fr); padding: 3px; border-radius: 11px; background: var(--softer); }
  .seg button { min-height: 34px; border: 0; border-radius: 9px; background: none; font-weight: 600; font-size: 14px; color: var(--muted); cursor: pointer; }
  .seg.two-way { grid-template-columns: 1fr 1fr; }
  .seg button.on { background: var(--panel); color: var(--ink); box-shadow: inset 0 0 0 1px var(--line); }
  .buttons { display: flex; flex-wrap: wrap; gap: 8px; }
  .head { min-height: 36px; font-size: 12px; color: var(--muted); font-weight: 600; }
  .col { width: 52px; text-align: center; flex: none; }
  .col input, .switch input { width: 22px; height: 22px; accent-color: var(--accent); }
  .static { cursor: default; }
  .static:active { background: none; }
  .row .title, .row .sub { display: block; }
  .switch { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 36px; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .out { margin-top: 28px; }
  .center { text-align: center; margin-top: 14px; }
  .hint { margin: 8px 4px 0; }
  .sub.bad { color: var(--bad); }
  /* the tabs: stuck under the top bar while the page scrolls */
  .tabs {
    position: sticky; top: calc(48px + var(--safe-t)); z-index: 4;
    display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none;
    margin: 14px calc(-16px - var(--safe-r)) 0 calc(-16px - var(--safe-l));
    padding: 8px calc(16px + var(--safe-r)) 10px calc(16px + var(--safe-l));
    background: var(--bar); border-bottom: 1px solid var(--line);
    -webkit-backdrop-filter: saturate(180%) blur(20px); backdrop-filter: saturate(180%) blur(20px);
  }
  .tabs::-webkit-scrollbar { display: none; }
  a.row { color: inherit; }
  .tabs button {
    flex: none; min-height: 36px; padding: 0 16px; border: 0; border-radius: 99px;
    background: var(--panel); border: 1px solid var(--line); color: var(--ink);
    font: inherit; font-size: 15px; font-weight: 600; cursor: pointer; transition: background .2s, color .2s;
  }
  .tabs button.on { background: var(--ink); color: var(--bg); box-shadow: none; }

  /* each section: its own coloured header, set apart from the next */
  .sec { --tint: var(--accent); --tintbg: var(--accent-soft); padding-top: 26px; scroll-margin-top: 110px; }
  .sec + .sec { margin-top: 18px; border-top: 1px solid var(--line); }
  .sec.alerts { --tint: var(--low); --tintbg: var(--lowbg); }
  .sec.buying { --tint: var(--bought); --tintbg: var(--boughtbg); }
  .sec.team { --tint: var(--ok); --tintbg: var(--okbg); }
  .sec.app { --tint: var(--none); --tintbg: var(--nonebg); }
  .sec-head { display: flex; align-items: center; gap: 12px; margin: 0 2px 4px; }
  .sec-icon { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; flex: none; background: var(--tintbg); color: var(--tint); }
  .sec-head h2 { margin: 0; font-size: 22px; font-weight: 750; letter-spacing: -.01em; }
  .sec-head p { margin: 1px 0 0; font-size: 13.5px; color: var(--muted); }
  .sec :global(.section-title) { margin-top: 18px; }
  .limits { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }

  /* with the sidebar the top bar no longer floats over the page: the strip sticks to the top, inside the gutter */
  @media (min-width: 768px) {
    .tabs { top: 0; margin-left: 0; margin-right: 0; padding-left: 0; padding-right: 0; background: var(--bg); }
  }
  /* a wide page: the list of sections stays on the left; in each section a
   * setting's name is on the left and its controls on the right */
  .secs { min-width: 0; }
  @container page (min-width: 900px) {
    .set { display: grid; grid-template-columns: 180px minmax(0, 980px); gap: 0 40px; justify-content: center; align-items: start; }
    .tabs {
      top: 12px; flex-direction: column; gap: 2px; overflow: visible;
      margin: 26px 0 0; padding: 0; background: none; border: 0;
      -webkit-backdrop-filter: none; backdrop-filter: none;
    }
    .tabs button { text-align: left; border: 0; border-radius: var(--r); background: none; color: var(--muted); padding: 0 12px; min-height: 40px; font-size: 14.5px; }
    .tabs button:hover { background: var(--hover); color: var(--ink); }
    .tabs button.on { background: var(--selected); color: var(--ink); box-shadow: inset 3px 0 0 var(--accent); }
    .sec { display: grid; grid-template-columns: 200px minmax(0, 1fr); column-gap: 32px; align-items: start; scroll-margin-top: 12px; }
    .sec > :global(*) { grid-column: 2; min-width: 0; }
    .sec > .sec-head { grid-column: 1 / -1; margin-bottom: 8px; }
    .sec > :global(.section-title) { grid-column: 1; margin-top: 18px; padding-top: 12px; line-height: 1.35; }
    .sec > :global(.section-title) + :global(*) { margin-top: 18px; }
    .sec > :global(.hint), .sec > :global(p) { margin-top: 8px; }
  }
</style>
