<script>
  /* New venue / Edit venue (2026-12-04, core/events.js venueCheck, as the
   * popup's venue form). Required: the name and the time zone (Europe/Tirane
   * unless changed). full: every field, the sections editor and the drawn
   * map too (the Venues page); else the few a New event needs at once
   * (name, city, country, time zone, type), the rest kept as they are.
   * Checked as the database checks it: errors once Save is pressed,
   * warnings (no city, a look-alike name) as you type.
   * Stands (the extension's docs/plans/listing-scans.md D6, D22): each
   * section's stand, kept by its code while the lines are edited; sections
   * with the same stand form one tribune (an event's scans can read the
   * tribunes the team lists in). Fill from viagogo / StubHub (D31): the
   * sections a platform's layout of this venue has that the lines lack, and
   * the stands its zones name; nothing is saved until Save. Sections come
   * by their short names ("Section 104" -> "104", a GA / FS / US with the
   * platform's name as its description: docs/plans/sector-short-names.md).
   * Shorten names (S9): the saved codes the short-name rule changes, with
   * everything on them, after the database's preview; applied at once, for
   * the whole team. */
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { saveVenue, venueLayouts, shortenVenue } from '../lib/actions.js';
  import { plural } from '../lib/fmt.js';
  import { untrack } from 'svelte';

  /* venue: the one to edit (the mirror's), or null for a new one */
  let { venue = null, full = false, name = '', onsaved = () => {}, oncancel = null } = $props();
  const E = SK.events;
  /* the zones a team here meets; any other IANA zone can be typed */
  const ZONES = ['Europe/Tirane', 'Europe/Belgrade', 'Europe/Skopje', 'Europe/Podgorica', 'Europe/Sarajevo', 'Europe/Zagreb', 'Europe/Athens',
    'Europe/Istanbul', 'Europe/Rome', 'Europe/Vienna', 'Europe/Berlin', 'Europe/Paris', 'Europe/Madrid', 'Europe/Amsterdam', 'Europe/London'];

  const start = v => ({
    name: v ? v.name : name, city: v ? v.city : '', country: v ? v.country : '', tz: v ? v.tz : E.DEFAULT_TZ,
    kind: v ? v.kind : 'stadium', capacity: v && v.capacity !== null ? String(v.capacity) : '',
    aliases: v ? (v.aliases || []).join('\n') : '', mapId: v ? v.mapId || '' : '',
    sectionsText: v ? E.sectionsText(v.sections) : '', notes: v ? v.notes : ''
  });
  // svelte-ignore state_referenced_locally
  let f = $state(start(venue));
  let tried = $state(false);
  let busy = $state(false);

  /* each section's stand: folded code -> stand */
  const N = s => SK.util.normKey(s);
  const STAND_MAX = SK.layouts.LIMITS.stand;
  // svelte-ignore state_referenced_locally
  let stands = $state(Object.fromEntries(((venue && venue.sections) || []).filter(s => s && s.stand).map(s => [N(s.code), s.stand])));

  /* what Save sends: in the short form, only its fields (the rest stay) */
  const fields = () => {
    const out = { id: venue ? venue.id : undefined, name: f.name, city: f.city, country: f.country, tz: f.tz, kind: f.kind };
    if (full) Object.assign(out, { capacity: f.capacity, aliases: f.aliases, mapId: f.mapId, sectionsText: f.sectionsText, notes: f.notes, stands: $state.snapshot(stands) });
    return out;
  };
  const check = $derived(E.venueCheck(fields(), (store.mirror && store.mirror.venues) || {}));
  const parsed = $derived(full ? E.parseSections(f.sectionsText).sections : []);
  const sectionCount = $derived(parsed.length);

  /* ---------------- stands ---------------- */
  let showStands = $state(false);
  let standOrder = $state([]);           // the codes, grouped by stand when opened (rows don't jump while typing)
  const num = (a, b) => String(a).localeCompare(String(b), 'en', { numeric: true });
  function sortStands() {
    const st = $state.snapshot(stands);
    standOrder = parsed.map(s => s.code).sort((a, b) => ((st[N(a)] ? 0 : 1) - (st[N(b)] ? 0 : 1)) || num(st[N(a)] || '', st[N(b)] || '') || num(a, b));
  }
  $effect(() => { if (showStands) { parsed; untrack(sortStands); } });
  const standList = $derived([...new Set(parsed.map(s => (stands[N(s.code)] || '').trim()).filter(Boolean))].sort(num));
  const standed = $derived(parsed.filter(s => (stands[N(s.code)] || '').trim()).length);
  const standCount = st => parsed.filter(s => (stands[N(s.code)] || '').trim() === st).length;
  const nameOf = $derived(new Map(parsed.map(s => [s.code, s.name])));
  /* one stand on many sections at once: "N101-N107" or "N101, N102" */
  let bulkCodes = $state('');
  let bulkStand = $state('');
  function setBulk() {
    const want = new Set(E.parseSections(bulkCodes).sections.map(s => N(s.code)));
    const hit = parsed.filter(s => want.has(N(s.code)));
    if (!hit.length) { store.toast('None of those sections is in the list.', { tone: 'bad' }); return; }
    const st = bulkStand.trim().slice(0, STAND_MAX);
    for (const s of hit) { if (st) stands[N(s.code)] = st; else delete stands[N(s.code)]; }
    store.toast(st ? `${plural(hit.length, 'section')} in ${st}: Save to keep it` : `${plural(hit.length, 'section')} without a stand: Save to keep it`);
    bulkCodes = '';
  }

  /* ---------------- Fill from viagogo / StubHub (D31) ---------------- */
  let layouts = $state(null);            // null: not asked yet
  let fillBusy = $state(false);
  let fillKey = $state('');
  const layoutKey = l => l.market + ':' + l.layoutId;
  const layoutText = l => `${SK.market.marketLabel(l.market)} · ${l.label || 'map ' + l.layoutId} · ${plural(l.sections.length, 'section')}`;
  async function askLayouts() {
    fillBusy = true;
    try {
      layouts = await venueLayouts(venue.id);
      fillKey = layouts.length ? layoutKey(layouts[0]) : '';
    } catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { fillBusy = false; }
  }
  const fillFrom = $derived(layouts ? layouts.find(l => layoutKey(l) === fillKey) || null : null);
  const toAdd = $derived(fillFrom ? SK.layouts.fillVenue({ sections: parsed }, fillFrom) : []);
  /* and the stand of the sections already there without one, from the layout's zone names */
  const toStand = $derived.by(() => {
    if (!fillFrom) return [];
    const zone = new Map();
    for (const [, name, z, short] of fillFrom.sections) {
      const k = N(short || SK.layouts.shortOf(name));
      if (k && String(z || '').trim() && !zone.has(k)) zone.set(k, String(z).trim().slice(0, STAND_MAX));
    }
    return parsed.filter(s => !(stands[N(s.code)] || '').trim() && zone.has(N(s.code))).map(s => ({ code: s.code, stand: zone.get(N(s.code)) }));
  });
  function fill() {
    const lines = toAdd.map(s => (s.name && s.name !== s.code ? `${s.code} · ${s.name}` : s.code));
    if (lines.length) f.sectionsText = (f.sectionsText.trim() ? f.sectionsText.replace(/\s*$/, '\n') : '') + lines.join('\n');
    for (const s of toAdd) if (s.stand && !stands[N(s.code)]) stands[N(s.code)] = s.stand;
    for (const s of toStand) stands[N(s.code)] = s.stand;
    store.toast([toAdd.length ? plural(toAdd.length, 'section') + ' added' : '', toStand.length ? plural(toStand.length, 'stand') + ' set' : ''].filter(Boolean).join(', ') + ': Save to keep them');
    layouts = null;
  }

  /* ---------------- Shorten names (sector-short-names.md S9) ---------------- */
  let shorten = $state(null);            // the database's preview: { answer, stale }
  let shortenBusy = $state(false);
  /* the venue as saved (the lines may be edited and not saved yet) */
  const saved = $derived(venue ? ((store.mirror && store.mirror.venues) || {})[venue.id] || venue : null);
  const toShorten = $derived(saved ? SK.layouts.toShorten(saved) : []);
  const linesEdited = $derived(!!saved && f.sectionsText.trim() !== E.sectionsText(saved.sections).trim());
  const shortenWords = $derived(shorten ? SK.layouts.shortenText(shorten.answer) : null);
  async function askShorten() {
    shortenBusy = true;
    try { shorten = { answer: await shortenVenue(venue.id, true), stale: false }; }
    catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { shortenBusy = false; }
  }
  async function applyShorten() {
    shortenBusy = true;
    try {
      const r = await shortenVenue(venue.id, false, shorten.answer.sig);
      if (r && r.stale) { shorten = { answer: r, stale: true }; return; }
      shorten = null;
      layouts = null;
      /* the lines and stands as the database has them now */
      const now = ((store.mirror && store.mirror.venues) || {})[venue.id];
      if (now) {
        f.sectionsText = E.sectionsText(now.sections);
        stands = Object.fromEntries((now.sections || []).filter(s => s && s.stand).map(s => [N(s.code), s.stand]));
      }
      store.toast(`${(now || saved).name}: ${plural(((r && r.pairs) || []).length, 'section code')} shortened`);
    } catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { shortenBusy = false; }
  }

  const drawing = $derived(store.maps.find(x => x.id === f.mapId) || null);

  /* the drawing's sections, for a venue that has none typed, with the stand
   * each one is in where the drawing says (Wembley's StubHub zones) */
  function takeDrawn() {
    if (!drawing) return;
    f.sectionsText = drawing.sections.map(s => s.code).join('\n');
    for (const s of drawing.sections) if (s.stand && !stands[N(s.code)]) stands[N(s.code)] = String(s.stand).slice(0, STAND_MAX);
  }

  async function save() {
    tried = true;
    if (check.errors.length) return;
    busy = true;
    try {
      const res = await saveVenue(fields());
      store.toast(`${res.venue.name} saved${res.warnings.length ? ': ' + res.warnings.join(' ') : ''}`);
      onsaved(res.venue);
    } catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { busy = false; }
  }
</script>

<div class="venue-form">
  <label class="field"><span>Name</span>
    <input class="input" bind:value={f.name} autocomplete="off" placeholder="Air Albania Stadium" /></label>
  <div class="two">
    <label class="field"><span>City</span><input class="input" bind:value={f.city} autocomplete="off" placeholder="Tirana" /></label>
    <label class="field"><span>Country</span>
      <input class="input" bind:value={f.country} autocomplete="off" autocapitalize="characters" maxlength="2" placeholder="AL" /></label>
  </div>
  <div class="two">
    <label class="field"><span>Time zone</span>
      <input class="input" bind:value={f.tz} list="venue-zones" autocomplete="off" autocapitalize="off" spellcheck="false" />
      <datalist id="venue-zones">{#each ZONES as z}<option value={z}></option>{/each}</datalist></label>
    <label class="field"><span>Type</span>
      <select class="input" bind:value={f.kind}>{#each E.VENUE_KINDS as k (k.key)}<option value={k.key}>{k.label}</option>{/each}</select></label>
  </div>
  {#if full}
    <label class="field"><span>Capacity</span>
      <input class="input num" type="number" inputmode="numeric" min="1" step="1" bind:value={f.capacity} placeholder="—" /></label>
    <label class="field"><span>Other spellings (one a line: how sites write it)</span>
      <textarea class="input" rows="2" bind:value={f.aliases} placeholder="AIR ALBANIA STADIUM"></textarea></label>
    <label class="field"><span>Drawn map</span>
      <select class="input" bind:value={f.mapId}>
        <option value="">None</option>
        {#each store.maps as m (m.id)}<option value={m.id}>{m.name}</option>{/each}
        {#if f.mapId && !drawing}<option value={f.mapId}>{f.mapId} (not in the database yet)</option>{/if}
      </select></label>
    <label class="field"><span>Sections ({sectionCount}): one a line, "N101" or "E206 · East upper"; "N101-N107" is all seven</span>
      <textarea class="input mono" rows="6" bind:value={f.sectionsText} placeholder={'N101-N107\nE206 · East upper'}></textarea></label>
    {#if drawing && !f.sectionsText.trim()}
      <button class="btn small" type="button" onclick={takeDrawn}>Take the drawing's {drawing.sections.length} sections</button>
    {/if}
    {#if venue}
      <!-- the sections and stands a viagogo or StubHub layout of this venue has (D31) -->
      <div class="fill">
        {#if layouts === null}
          <button class="btn small" type="button" onclick={askLayouts} disabled={fillBusy}>{fillBusy ? 'Looking…' : 'Fill from viagogo / StubHub'}</button>
        {:else if !layouts.length}
          <p class="muted small">No viagogo or StubHub layout seen for this venue yet. Open one of its events on either site. <button class="btn small linkish" type="button" onclick={() => (layouts = null)}>OK</button></p>
        {:else}
          <label class="field"><span>Fill from</span>
            <select class="input" bind:value={fillKey}>{#each layouts as l (layoutKey(l))}<option value={layoutKey(l)}>{layoutText(l)}</option>{/each}</select></label>
          <p class="small">{#if toAdd.length || toStand.length}
            {toAdd.length ? `Adds ${plural(toAdd.length, 'section')}: ${toAdd.slice(0, 12).map(s => s.code + (s.stand ? ` (${s.stand})` : '')).join(', ')}${toAdd.length > 12 ? ` +${toAdd.length - 12}` : ''}.` : ''}
            {toStand.length ? `Gives ${plural(toStand.length, 'section')} already here ${toStand.length === 1 ? 'its' : 'their'} stand.` : ''}
            Nothing is saved until Save.
          {:else}<span class="muted">It has nothing these sections lack.</span>{/if}</p>
          <div class="fill-actions">
            <button class="btn small" type="button" onclick={() => (layouts = null)}>Cancel</button>
            <button class="btn small primary" type="button" onclick={fill} disabled={!toAdd.length && !toStand.length}>Add</button>
          </div>
        {/if}
      </div>
    {/if}
    {#if saved && (toShorten.length || shorten)}
      <!-- Shorten names (sector-short-names.md S9): what changes first, then Apply -->
      <div class="shorten">
        {#if !shorten}
          <button class="btn small" type="button" onclick={askShorten} disabled={shortenBusy || linesEdited}
            title={linesEdited ? 'Save or undo your edits to the sections first' : `${plural(toShorten.length, 'section code')} can be shorter ("${toShorten[0].from}" → "${toShorten[0].to}"): see what changes first`}>{shortenBusy ? 'Looking…' : 'Shorten names'}</button>
          {#if linesEdited}<p class="muted small">Save or undo your edits to the sections first.</p>{/if}
        {:else}
          <b>Shorten {saved.name}'s names</b>
          {#if shorten.stale}<div class="banner low">The venue changed since that preview: this is the new one.</div>{/if}
          {#if !shortenWords.lines.length}
            <p class="muted small">Nothing to shorten: every code is short already. <button class="btn small linkish" type="button" onclick={() => (shorten = null)}>OK</button></p>
          {:else}
            <ul class="shorten-list">{#each shortenWords.lines as line, i (i)}<li>{line}</li>{/each}</ul>
            <p class="small">{shortenWords.moves}</p>
            <p class="muted small">{shortenWords.note} Apply changes it at once, for the whole team.</p>
            <div class="fill-actions">
              <button class="btn small" type="button" onclick={() => (shorten = null)} disabled={shortenBusy}>Cancel</button>
              <button class="btn small primary" type="button" onclick={applyShorten} disabled={shortenBusy}>{shortenBusy ? 'Applying…' : 'Apply'}</button>
            </div>
          {/if}
        {/if}
      </div>
    {/if}
    {#if sectionCount}
      <!-- each section's stand (D22): the same stand makes one tribune -->
      <div class="stands">
        <button class="btn small linkish" type="button" onclick={() => (showStands = !showStands)}>
          {showStands ? 'Hide' : 'Stands'} · {standed} of {plural(sectionCount, 'section')}{standList.length ? ` in ${plural(standList.length, 'stand')}` : ''}
        </button>
        {#if showStands}
          <p class="muted small">Sections with the same stand form one tribune: an event's automatic scans can read the tribunes the team lists in.{standList.length ? ' ' + standList.map(st => `${st} (${standCount(st)})`).join(' · ') : ''}</p>
          <div class="bulk">
            <input class="input" bind:value={bulkCodes} placeholder="N101-N107" aria-label="Sections" autocomplete="off" />
            <input class="input" bind:value={bulkStand} placeholder="Stand" list="venue-stands" maxlength={STAND_MAX} aria-label="Stand" autocomplete="off" />
            <button class="btn small" type="button" onclick={setBulk} disabled={!bulkCodes.trim()}>Set</button>
          </div>
          <datalist id="venue-stands">{#each standList as st (st)}<option value={st}></option>{/each}</datalist>
          <div class="stand-list">
            {#each standOrder as code (code)}
              <label class="stand-row"><b>{code}</b>{#if nameOf.get(code) && nameOf.get(code) !== code}<span class="muted small">{nameOf.get(code)}</span>{/if}
                <input class="input" value={stands[N(code)] || ''} list="venue-stands" maxlength={STAND_MAX} placeholder="—" aria-label={'Stand of ' + code}
                  oninput={e => { const st = e.currentTarget.value; if (st.trim()) stands[N(code)] = st; else delete stands[N(code)]; }} /></label>
            {/each}
          </div>
        {/if}
      </div>
    {/if}
    <label class="field"><span>Notes</span>
      <textarea class="input" rows="2" bind:value={f.notes} placeholder="Gates, parking, box office…"></textarea></label>
  {/if}

  {#if tried && check.errors.length}<div class="banner bad">{#each check.errors as e}<div>{e}</div>{/each}</div>{/if}
  {#if f.name.trim() && check.warnings.length}<p class="muted small">{check.warnings.join(' ')}</p>{/if}

  <div class="actions">
    {#if oncancel}<button class="btn" type="button" onclick={oncancel} disabled={busy}>Cancel</button>{/if}
    <button class="btn primary grow" type="button" onclick={save} disabled={busy}>{busy ? 'Saving…' : venue ? 'Save venue' : 'Add venue'}</button>
  </div>
</div>

<style>
  .venue-form { display: grid; gap: 12px; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  textarea { resize: vertical; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 14px; }
  .actions { display: flex; gap: 8px; }
  .actions .grow { flex: 1; }
  .banner div + div { margin-top: 4px; }
  .fill, .stands, .shorten { display: grid; gap: 8px; }
  .fill p, .stands p, .shorten p { margin: 0; }
  .shorten-list { margin: 0; padding-left: 20px; max-height: 220px; overflow: auto; font-size: 14px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .fill-actions { display: flex; gap: 8px; justify-content: flex-end; }
  .linkish { justify-self: start; background: none; color: var(--accent); padding: 0; }
  .bulk { display: grid; grid-template-columns: 1fr 1fr auto; gap: 8px; }
  .stand-list { max-height: 340px; overflow: auto; display: grid; gap: 4px; }
  .stand-row { display: grid; grid-template-columns: auto 1fr minmax(110px, 40%); align-items: center; gap: 8px; font-size: 14px; }
  .stand-row .input { padding-top: 6px; padding-bottom: 6px; }
</style>
