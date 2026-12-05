<script>
  /* New venue / Edit venue (2026-12-04, core/events.js venueCheck, as the
   * popup's venue form). Required: the name and the time zone (Europe/Tirane
   * unless changed). full: every field, the sections editor and the drawn
   * map too (the Venues page); else the few a New event needs at once
   * (name, city, country, time zone, type), the rest kept as they are.
   * Checked as the database checks it: errors once Save is pressed,
   * warnings (no city, a look-alike name) as you type. */
  import { SK } from '../lib/sk.js';
  import { store } from '../lib/store.svelte.js';
  import { saveVenue } from '../lib/actions.js';
  import { VENUES } from '../lib/venues.js';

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

  /* what Save sends: in the short form, only its fields (the rest stay) */
  const fields = () => {
    const out = { id: venue ? venue.id : undefined, name: f.name, city: f.city, country: f.country, tz: f.tz, kind: f.kind };
    if (full) Object.assign(out, { capacity: f.capacity, aliases: f.aliases, mapId: f.mapId, sectionsText: f.sectionsText, notes: f.notes });
    return out;
  };
  const check = $derived(E.venueCheck(fields(), (store.mirror && store.mirror.venues) || {}));
  const sectionCount = $derived(full ? E.parseSections(f.sectionsText).sections.length : 0);
  const drawing = $derived(VENUES.find(x => x.id === f.mapId) || null);

  /* the drawing's sections, for a venue that has none typed */
  function takeDrawn() {
    if (!drawing) return;
    f.sectionsText = drawing.sections.map(s => s.code).join('\n');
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
        {#each VENUES as m (m.id)}<option value={m.id}>{m.name}</option>{/each}
      </select></label>
    <label class="field"><span>Sections ({sectionCount}): one a line, "N101" or "E206 · East upper"; "N101-N107" is all seven</span>
      <textarea class="input mono" rows="6" bind:value={f.sectionsText} placeholder={'N101-N107\nE206 · East upper'}></textarea></label>
    {#if drawing && !f.sectionsText.trim()}
      <button class="btn small" type="button" onclick={takeDrawn}>Take the drawing's {drawing.sections.length} sections</button>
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
</style>
