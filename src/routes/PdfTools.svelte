<script>
  /* PDF tools (#/pdf, from Inventory and Settings): any PDFs, on the
   * device alone (nothing is sent anywhere, nothing is kept after leaving).
   *
   * Add one PDF or several: every page shows as a small picture, numbered
   * 1, 2, 3… across all the files, in the files' order (name order as added,
   * then moved with the arrows). Tap pages to tick them, or tick in one go:
   * All, None, or page N of each file (a seller who sends each ticket as
   * a two-page PDF, the ticket on page 1: "Page 1 of each file").
   *
   * Merge: the ticked pages, in order, as one PDF.
   * Split: the ticked pages (or every page, with none ticked) as one PDF
   * each, or every N pages, or as typed (1-2, 3, 4-10: the numbers on the
   * pictures; 1+3 joins pages apart).
   *
   * What is made is listed: View, Save and Share each file, or Save all /
   * Share all (on a phone, Share has Save to Files). lib/pdftools.js does
   * the work, lib/ticketfile.js saves and shares. */
  import Page from '../ui/Page.svelte';
  import Icon from '../ui/Icon.svelte';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { pageCount, makePdfs, parseRanges, everyN, pageOfEach, byName, baseName, thumbs } from '../lib/pdftools.js';
  import { bytesOf, saveBytes, pdfFile, canShareFiles, shareFiles, viewBytes } from '../lib/ticketfile.js';
  import { plural } from '../lib/fmt.js';

  const MAX_PAGES = 400;
  const MAX_MB = 50;

  /* the files' bytes stay out of the reactive state: only what shows is in it */
  const data = new Map();
  let files = $state([]);                    // [{ id, name, n, thumbs: [url | null] }]
  let picked = $state(new Set());            // 'fileId:page'
  let mode = $state('merge');                // 'merge' | 'split'
  let how = $state('each');                  // split: 'each' | 'every' | 'ranges'
  let every = $state(2);
  let ranges = $state('');
  let which = $state('1');                   // page N of each file: '1', '2'… or 'last'
  let name = $state('');
  let results = $state([]);                  // [{ name, bytes, pages }]
  let busy = $state(false);
  let reading = $state('');
  let dragging = $state(false);
  let gone = false;
  let seq = 0;

  const pages = $derived(files.flatMap((x, f) => Array.from({ length: x.n }, (_, p) => ({ key: x.id + ':' + p, f, p, x }))));
  const ticked = $derived(pages.filter(g => picked.has(g.key)));
  const most = $derived(files.reduce((n, x) => Math.max(n, x.n), 0));
  const base = $derived(baseName(name));
  const sharing = $derived(typeof navigator !== 'undefined' && canShareFiles([pdfFile(new Uint8Array(1), 'x.pdf')]));

  /* what Split would make, worked out as you type: [[page]] or a mistake */
  const plan = $derived.by(() => {
    if (!pages.length) return { groups: [], err: '' };
    const from = ticked.length ? ticked : pages;
    if (how === 'each') return { groups: everyN(from, 1), err: '' };
    if (how === 'every') return { groups: everyN(from, every), err: '' };
    if (!ranges.trim()) return { groups: [], err: '' };
    try { return { groups: parseRanges(ranges, pages.length).map(g => g.map(i => pages[i])), err: '' }; }
    catch (e) { return { groups: [], err: e.message }; }
  });

  /* ---------------- adding and arranging files ---------------- */
  async function addFiles(list) {
    list = [...list].filter(f => /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)).sort((a, b) => byName(a.name, b.name));
    if (!list.length) { store.toast('Pick PDF files.', { tone: 'bad' }); return; }
    busy = true;
    const bad = [];
    let total = pages.length;
    for (const file of list) {
      reading = file.name;
      try {
        if (file.size > MAX_MB * 1024 * 1024) throw new Error(`it is over ${MAX_MB} MB`);
        const bytes = await bytesOf(file);
        const n = await pageCount(bytes);
        if (total + n > MAX_PAGES) throw new Error(`that would be over ${MAX_PAGES} pages in all`);
        total += n;
        const id = 'f' + ++seq;
        data.set(id, bytes);
        files.push({ id, name: file.name, n, thumbs: Array(n).fill(null) });
        draw(id, bytes);
      } catch (e) {
        bad.push(`${file.name}: ${e.message}`);
      }
    }
    reading = '';
    busy = false;
    results = [];
    if (!name && files.length) name = files.length > 1 ? `${baseName(files[0].name)} merged` : baseName(files[0].name);
    if (bad.length) store.toast(`Not added: ${bad.join(' · ')}`, { tone: 'bad', ms: 7000 });
  }
  function onPick(ev) {
    const input = ev.currentTarget;
    const list = [...(input.files || [])];
    input.value = '';
    if (list.length) addFiles(list);
  }
  function onDrop(ev) {
    ev.preventDefault();
    dragging = false;
    if (ev.dataTransfer && ev.dataTransfer.files.length) addFiles(ev.dataTransfer.files);
  }

  /* the pictures, one file after the other so a phone keeps up */
  let drawing = Promise.resolve();
  function draw(id, bytes) {
    const alive = () => !gone && files.some(x => x.id === id);
    drawing = drawing.then(() => thumbs(bytes, {
      width: 150, stop: () => !alive(),
      onThumb: (p, url) => { const x = files.find(y => y.id === id); if (x) x.thumbs[p] = url; else URL.revokeObjectURL(url); }
    })).catch(e => console.warn('[seat-tracker] page pictures:', e.message));
  }
  const freeThumbs = x => x.thumbs.forEach(u => u && URL.revokeObjectURL(u));

  function move(i, by) {
    const j = i + by;
    if (j < 0 || j >= files.length) return;
    const next = files.slice();
    [next[i], next[j]] = [next[j], next[i]];
    files = next;
    results = [];
  }
  function removeFile(x) {
    freeThumbs(x);
    data.delete(x.id);
    files = files.filter(y => y.id !== x.id);
    picked = new Set([...picked].filter(k => !k.startsWith(x.id + ':')));
    results = [];
  }
  function clearAll() {
    files.forEach(freeThumbs);
    data.clear();
    files = [];
    picked = new Set();
    results = [];
    name = '';
  }
  $effect(() => () => { gone = true; files.forEach(freeThumbs); });

  /* ---------------- ticking pages ---------------- */
  const tick = key => { const s = new Set(picked); if (s.has(key)) s.delete(key); else s.add(key); picked = s; };
  const tickAll = () => (picked = new Set(pages.map(g => g.key)));
  const tickNone = () => (picked = new Set());
  function tickEach() {
    picked = new Set(pageOfEach(files, which).map(({ f, p }) => files[f].id + ':' + p));
    if (!picked.size) store.toast(`No file has a page ${which}.`, { tone: 'bad' });
  }

  /* ---------------- making the PDFs ---------------- */
  const sources = () => files.map(x => data.get(x.id));
  async function make(groups, names) {
    busy = true;
    try {
      const out = await makePdfs(sources(), groups.map(g => g.map(({ f, p }) => ({ f, p }))));
      results = out.map((bytes, i) => ({ name: names[i], bytes, pages: groups[i].length }));
      setTimeout(() => document.getElementById('pdf-results')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
    } catch (e) {
      store.toast(`Could not make the PDF: ${e.message}`, { tone: 'bad' });
    } finally {
      busy = false;
    }
  }
  function merge() {
    if (!ticked.length) { store.toast('Tick the pages to put together first.', { tone: 'bad' }); return; }
    make([ticked], [`${base}.pdf`]);
  }
  function split() {
    if (plan.err) { store.toast(plan.err, { tone: 'bad' }); return; }
    if (!plan.groups.length) { store.toast('Type the pages of each file first, such as 1-2, 3, 4-10.', { tone: 'bad' }); return; }
    const w = String(plan.groups.length).length;
    make(plan.groups, plan.groups.map((_, i) => `${base}-${String(i + 1).padStart(w, '0')}.pdf`));
  }

  /* ---------------- saving and sharing ---------------- */
  async function saveAll() {
    busy = true;
    /* a moment between files, or a browser drops all but the first */
    for (const [i, r] of results.entries()) {
      if (i) await new Promise(res => setTimeout(res, 450));
      saveBytes(r.bytes, r.name);
    }
    busy = false;
    store.toast(results.length > 1 ? `Saving ${plural(results.length, 'file')}: if the browser asks, allow it to save several` : 'Saved');
  }
  async function share(list) {
    try {
      const how = await shareFiles(list.map(r => pdfFile(r.bytes, r.name)), list.length === 1 ? list[0].name : base);
      if (how === 'again') store.toast('Tap Share once more.');
    } catch (e) {
      store.toast(`Could not share: ${e.message}`, { tone: 'bad' });
    }
  }
  const kb = n => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
</script>

<Page title="PDF tools" subtitle={files.length ? `${plural(files.length, 'file')} · ${plural(pages.length, 'page')}` : 'Merge and split PDFs'} back={() => router.back('#/inventory')} refresh={false} wide>
  {#snippet actions()}
    {#if files.length}<button class="btn small" onclick={clearAll} disabled={busy}>Start again</button>{/if}
  {/snippet}

  <div class="tool" class:dragging role="region" aria-label="PDF files"
    ondragover={e => { e.preventDefault(); dragging = true; }} ondragleave={() => (dragging = false)} ondrop={onDrop}>

    {#if !files.length}
      <div class="drop">
        <Icon name="file" size={34} />
        <h3>Put PDFs together, or take one apart</h3>
        <p class="muted small">Add the PDFs: every page shows here. Tick pages to merge them into one PDF, or split a PDF into several files. It all happens on this device: the files are not sent anywhere.</p>
        <label class="btn primary filebtn"><Icon name="plus" size={18} /> Add PDFs
          <input type="file" accept="application/pdf,.pdf" multiple onchange={onPick} disabled={busy} /></label>
        <p class="tiny muted wide-only">Or drop PDF files here.</p>
        {#if reading}<p class="tiny muted">Reading {reading}…</p>{/if}
      </div>
    {:else}
      <div class="cols main-side">
        <div class="stack tight">
          <div class="toolbar">
            <label class="btn small filebtn"><Icon name="plus" size={16} /> Add more
              <input type="file" accept="application/pdf,.pdf" multiple onchange={onPick} disabled={busy} /></label>
            <span class="picks">
              <button class="btn small" onclick={tickAll} disabled={busy}>All</button>
              <button class="btn small" onclick={tickNone} disabled={busy || !picked.size}>None</button>
              <span class="each">
                <button class="btn small" onclick={tickEach} disabled={busy}>Page</button>
                <select class="input small" bind:value={which} aria-label="Which page of each file">
                  {#each Array.from({ length: most }, (_, i) => String(i + 1)) as n (n)}<option value={n}>{n}</option>{/each}
                  <option value="last">last</option>
                </select>
                <span class="tiny muted">of each file</span>
              </span>
            </span>
            <span class="tiny muted count">{ticked.length ? `${ticked.length} of ${pages.length} ticked` : 'Tap pages to tick them'}</span>
          </div>
          {#if reading}<p class="tiny muted">Reading {reading}…</p>{/if}

          {#each files as x, i (x.id)}
            {@const first = pages.findIndex(g => g.x.id === x.id)}
            <section class="box file">
              <header class="fhead">
                <span class="grow"><b class="fname">{x.name}</b><small class="muted">{plural(x.n, 'page')} · pages {first + 1}{x.n > 1 ? `–${first + x.n}` : ''}</small></span>
                <button class="icon-btn" onclick={() => move(i, -1)} disabled={busy || i === 0} aria-label="Move {x.name} up"><span class="up"><Icon name="down" size={18} /></span></button>
                <button class="icon-btn" onclick={() => move(i, 1)} disabled={busy || i === files.length - 1} aria-label="Move {x.name} down"><Icon name="down" size={18} /></button>
                <button class="icon-btn" onclick={() => removeFile(x)} disabled={busy} aria-label="Remove {x.name}"><Icon name="trash" size={18} /></button>
              </header>
              <div class="pages">
                {#each x.thumbs as url, p (p)}
                  {@const key = x.id + ':' + p}
                  <button class="pg" class:on={picked.has(key)} onclick={() => tick(key)} aria-pressed={picked.has(key)}
                    aria-label="Page {first + p + 1} ({x.name}, page {p + 1} of {x.n})">
                    {#if url}<img src={url} alt="" />{:else}<span class="ph"></span>{/if}
                    <span class="no num">{first + p + 1}</span>
                    {#if picked.has(key)}<span class="ok-tick"><Icon name="check" size={14} /></span>{/if}
                    {#if files.length > 1}<small class="of">p. {p + 1}</small>{/if}
                  </button>
                {/each}
              </div>
            </section>
          {/each}
        </div>

        <div class="stack tight side">
          <div class="box pad">
            <div class="segbar modes" role="tablist">
              <button role="tab" class:on={mode === 'merge'} aria-selected={mode === 'merge'} onclick={() => (mode = 'merge')}>Merge</button>
              <button role="tab" class:on={mode === 'split'} aria-selected={mode === 'split'} onclick={() => (mode = 'split')}>Split</button>
            </div>
            <label class="field"><span>File name</span><input class="input" bind:value={name} autocomplete="off" placeholder="pages" /></label>

            {#if mode === 'merge'}
              <p class="help">The ticked pages, in the order shown, become one PDF.</p>
              <button class="btn primary block" onclick={merge} disabled={busy || !ticked.length}>
                <Icon name="file" size={18} /> {busy ? 'Working…' : ticked.length ? `Merge ${plural(ticked.length, 'page')} into one PDF` : 'Tick pages to merge'}</button>
            {:else}
              <div class="segbar hows">
                <button class:on={how === 'each'} onclick={() => (how = 'each')}>Every page</button>
                <button class:on={how === 'every'} onclick={() => (how = 'every')}>Every N pages</button>
                <button class:on={how === 'ranges'} onclick={() => (how = 'ranges')}>My way</button>
              </div>
              {#if how === 'every'}
                <label class="field"><span>Pages in each file</span>
                  <input class="input num" type="text" inputmode="numeric" value={every}
                    oninput={e => { const n = parseInt(e.currentTarget.value, 10); every = n > 0 ? Math.min(n, MAX_PAGES) : 1; }} /></label>
              {/if}
              {#if how === 'ranges'}
                <label class="field"><span>Pages of each file</span>
                  <input class="input" bind:value={ranges} autocomplete="off" placeholder="1-2, 3, 4-10" /></label>
                <p class="help">The numbers on the pages. A comma starts the next file, a dash is a run (5- goes to the end), a plus joins pages apart (1+3). Ticks do not count here.</p>
                {#if plan.err}<p class="help bad">{plan.err}</p>{/if}
              {:else}
                <p class="help">{ticked.length ? `The ${plural(ticked.length, 'ticked page')}` : 'Every page'}{how === 'each' ? ', each as a PDF of its own.' : `, ${every} to a file, in order.`}</p>
              {/if}
              <button class="btn primary block" onclick={split} disabled={busy || !plan.groups.length}>
                <Icon name="file" size={18} /> {busy ? 'Working…' : plan.groups.length ? `Split into ${plural(plan.groups.length, 'file')}` : 'Split'}</button>
            {/if}
          </div>

          {#if results.length}
            <div class="box results" id="pdf-results">
              <header class="fhead">
                <span class="grow"><b>Ready</b><small class="muted">{plural(results.length, 'file')}</small></span>
                {#if results.length > 1}
                  {#if sharing}<button class="btn small" onclick={() => share(results)} disabled={busy}><Icon name="share" size={16} /> Share all</button>{/if}
                  <button class="btn small primary" onclick={saveAll} disabled={busy}><Icon name="download" size={16} /> Save all</button>
                {/if}
              </header>
              {#each results as r, i (r.name + i)}
                <div class="row res">
                  <span class="grow"><span class="title">{r.name}</span><span class="sub">{plural(r.pages, 'page')} · {kb(r.bytes.length)}</span></span>
                  <button class="icon-btn" onclick={() => viewBytes(r.bytes)} aria-label="View {r.name}"><Icon name="eye" size={18} /></button>
                  {#if sharing}<button class="icon-btn" onclick={() => share([r])} aria-label="Share {r.name}"><Icon name="share" size={18} /></button>{/if}
                  <button class="btn small" onclick={() => saveBytes(r.bytes, r.name)} aria-label="Save {r.name}"><Icon name="download" size={16} /> Save</button>
                </div>
              {/each}
              {#if sharing}<p class="help pad">On a phone, Share has Save to Files (iPhone) or the apps to send it with.</p>{/if}
            </div>
          {/if}
        </div>
      </div>
    {/if}
  </div>
</Page>

<style>
  .tool { min-height: 50vh; border-radius: var(--r-card); }
  .tool.dragging { outline: 2px dashed var(--accent); outline-offset: 4px; }
  .drop { display: grid; justify-items: center; gap: 10px; text-align: center; padding: 48px 20px; max-width: 520px; margin: 0 auto; color: var(--ink); }
  .drop h3 { margin: 4px 0 0; font-size: var(--fs-lg); }
  .drop p { margin: 0; }
  .filebtn { position: relative; overflow: hidden; display: inline-flex; align-items: center; gap: 6px; }
  .filebtn input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
  .toolbar { margin: 0; }
  .picks { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .each { display: inline-flex; align-items: center; gap: 6px; }
  .each .input { width: auto; min-height: 32px; padding: 2px 8px; }
  .count { margin-left: auto; }
  .file { overflow: hidden; }
  .fhead { display: flex; align-items: center; gap: 4px; padding: 8px 8px 8px 12px; border-bottom: 1px solid var(--line); }
  .fhead .grow { display: grid; min-width: 0; flex: 1; }
  .fname { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .fhead small { font-size: var(--fs-xs); }
  .up { display: grid; transform: rotate(180deg); }
  .pages { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 10px; padding: 12px; }
  @media (min-width: 768px) { .pages { grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); } }
  .pg { position: relative; display: grid; padding: 0; border: 2px solid var(--line); border-radius: var(--r); background: #fff; cursor: pointer; overflow: hidden; aspect-ratio: 1 / 1.41; }
  .pg:hover { border-color: var(--muted); }
  .pg.on { border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent-soft); }
  .pg img, .ph { width: 100%; height: 100%; object-fit: contain; display: block; }
  .ph { background: linear-gradient(90deg, var(--soft), var(--softer), var(--soft)); background-size: 200% 100%; animation: shimmer 1.4s infinite linear; }
  @keyframes shimmer { to { background-position: -200% 0; } }
  @media (prefers-reduced-motion: reduce) { .ph { animation: none; } }
  .no { position: absolute; left: 4px; bottom: 4px; min-width: 22px; padding: 1px 6px; border-radius: 999px; background: rgba(22, 24, 29, .78); color: #fff; font-size: 12px; font-weight: 700; }
  .pg.on .no { background: var(--accent); }
  .ok-tick { position: absolute; top: 4px; right: 4px; display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--accent); color: var(--accent-ink); }
  .of { position: absolute; right: 4px; bottom: 4px; padding: 1px 5px; border-radius: 4px; background: rgba(255, 255, 255, .9); color: #16181d; font-size: 11px; }
  .side { position: sticky; top: 8px; }
  .side .box.pad { display: grid; gap: 12px; }
  .modes, .hows { display: flex; width: 100%; }
  .modes > button, .hows > button { flex: 1; justify-content: center; }
  .results .res { gap: 6px; padding-right: 10px; cursor: default; }
  .results .res .grow { display: grid; }
  .results .res .icon-btn, .results .res .btn { flex: none; }
  .help.bad { color: var(--bad); }
  .help.pad { padding: 8px 12px 12px; }
</style>
