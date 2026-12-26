<script>
  /* A stadium, every section coloured by what the team's last scans found:
   * blue by how many seats are free, grey with none, hatched when the site
   * says sold out, pale when nobody has read it. Your requests outline their
   * section in their status colour. A badge counts your tickets there, its
   * colour saying how they stand: pink = requested and listed on viagogo,
   * dark = requested, not listed yet, amber = listed with no request.
   *
   * Interactive: drag to pan, pinch / wheel / double-tap / + − to zoom, tap
   * a section to open it. As a preview (interactive=false) it is a picture
   * that does nothing.
   *
   * Where one block sells several prices (Posttick), `cats` picks some: each
   * section then counts only the seats at those prices, from its full scan,
   * and a block is "together" only within them, as the extension judges a
   * request with picked prices. Coloured dots show which prices a block
   * still has free.
   *
   * With `sold` ({ <section code>: { tickets, sales } }, codes compared
   * without spaces or case) it is the map of viagogo's last sales instead:
   * each section coloured by how many tickets sold there, darker for more,
   * with the count on it, and nothing of requests or free seats. A section
   * with sales can be tapped then; `picked` (its code) is outlined.
   *
   * With `market` ({ byCode, range }, lib/vgview.js marketMapOf) it is the
   * Market map (the extension's docs/plans/stubhub.md phase 3): each section
   * coloured by its cheapest listing in dollars by quartile of the event's sections,
   * cheap red to dear green (the owner's pick), with its listings count on
   * it; a section with listings can be tapped.
   *
   * `groups` ([{ key, label, codes, tickets, count }], lib/names.js) are the
   * team's tribune names (a viagogo name over several sections, core/names.js)
   * that something sits on: your listings in seats mode, sales in Sales mode.
   * Each is drawn on its group: its sections outlined together, the name and
   * the count over them. */
  import { untrack } from 'svelte';
  import { SK } from '../lib/sk.js';
  import { marketTone } from '../lib/vgview.js';

  let { venue, event, requests = [], listings = [], minBlock = 0, cats = [], scans = {}, sold = null, market = null, picked = '', groups = [], interactive = true, onpick = () => {} } = $props();

  // svelte-ignore state_referenced_locally
  const [VX, VY, VW, VH] = venue.viewBox;            // a venue never changes under a mounted map
  let vb = $state({ x: VX, y: VY, w: VW, h: VH });
  let svg = $state();
  const MAX_ZOOM = 6;

  /* ---------------- what each section shows -------------------------- */

  const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const sectorByCode = $derived(new Map((event ? event.sectors : []).map(s => [norm(s.code), s])));
  const TONE_RANK = { bad: 3, low: 2, ok: 1, none: 0 };

  /* the event's prices, dearest first: { key, color, price } */
  const priceOf = $derived(event && event.cats ? event.cats : {});
  const byPrice = (a, b) => ((priceOf[b] || {}).price || 0) - ((priceOf[a] || {}).price || 0);

  const soldMax = $derived(sold ? Math.max(1, ...Object.values(sold).map(x => Number(x.tickets) || 0)) : 1);

  const info = $derived.by(() => {
    const out = {};
    if (market) {
      for (const sec of venue.sections) {
        const x = (market.byCode || {})[norm(sec.code)];
        const n = x ? Number(x.listings) || 0 : 0;
        out[sec.code] = {
          sector: sectorByCode.get(norm(sec.code)) || null, free: n ? n : null, dots: [], tables: null, perTable: 0, wanted: 0,
          fill: n ? marketTone(x.cheapest, market.range) : 'nosale', figs: !!(x && x.figures),
          reqTone: null, reqCount: 0, held: false, tickets: 0, badge: null, dim: false, ticketsOf: '',
          soldTip: x ? `${sec.code}: ${n} listing${n === 1 ? '' : 's'}${x.cheapest !== null ? `, from $${x.cheapest.toFixed(2)}` : ''}${x.figures ? ' (StubHub figures: outside its scan)' : ''}` : ''
        };
      }
      return out;
    }
    if (sold) {
      for (const sec of venue.sections) {
        const x = sold[norm(sec.code)];
        const n = x ? Number(x.tickets) || 0 : 0;
        const r = n / soldMax;
        out[sec.code] = {
          sector: sectorByCode.get(norm(sec.code)) || null, free: n ? n : null, dots: [], tables: null, perTable: 0, wanted: 0,
          fill: !n ? 'nosale' : r <= 0.25 ? 'h1' : r <= 0.5 ? 'h2' : r <= 0.75 ? 'h3' : 'h4',
          reqTone: null, reqCount: 0, held: false, tickets: 0, badge: null, dim: false, ticketsOf: '',
          soldTip: x ? `${sec.code}: ${n} ticket${n === 1 ? '' : 's'} in ${x.sales} sale${x.sales === 1 ? '' : 's'}` : ''
        };
      }
      return out;
    }
    const pickedCats = cats && cats.length ? cats.map(String) : null;
    for (const sec of venue.sections) {
      const s = sectorByCode.get(norm(sec.code)) || null;
      const sum = s && s.summary;
      const sold = !!(s && s.meta && s.meta.status === 'soldout');
      const scan = s ? (scans || {})[s.id] : null;
      /* at the picked prices: from the full scan, or unknown until it arrives */
      const view = pickedCats ? (scan ? SK.rules.blocksFor(scan, pickedCats) : null) : null;
      const free = pickedCats ? (view ? view.available : null) : (sum && !sum.unmapped ? Number(sum.available) || 0 : null);
      const longest = pickedCats ? (view ? view.longest : 0) : (sum ? Number(sum.longest) || 0 : 0);
      const dots = (sum && Array.isArray(sum.cats) ? sum.cats.map(String) : [])
        .filter(k => priceOf[k] && (!pickedCats || pickedCats.includes(k))).sort(byPrice).slice(0, 6)
        .map(k => priceOf[k].color || 'var(--muted)');
      const mine = s ? requests.filter(r => !r.done && String(r.sec) === String(s.id)) : [];
      /* open requests win; violet (bought) only when every one here is bought */
      const open = mine.filter(r => !r.bought);
      const held = !open.length && mine.length > 0;
      const tone = held ? 'bought' : open.reduce((t, r) => (TONE_RANK[r.tone] > TONE_RANK[t] ? r.tone : t), 'none');
      const lst = s ? listings.filter(l => String(l.sectorId) === String(s.id)) : [];
      /* tickets wanted here, else tickets listed here: one request per section
       * is the usual, so a count of them would read 1 everywhere */
      const wantedQty = (held ? mine : open).reduce((n, r) => n + (Number(r.qty) || 0), 0);
      const listedQty = lst.reduce((n, l) => n + (Number(l.tickets) || 0), 0);
      /* both when a request here has its listing; a listing whose request is
       * done or gone counts as a listing alone */
      const linked = mine.some(r => r.listing);
      const openIds = new Set(mine.map(r => r.id));
      const loose = lst.filter(l => !l.requestId || !openIds.has(l.requestId));
      const badge = linked ? 'both' : mine.length ? 'req' : loose.length ? 'list' : null;
      let fill = 'unread';
      if (!s) fill = 'off';                                          // drawn, but not sold for this event
      else if (sum && sum.unmapped) fill = 'standing';               // the site publishes no seats for it
      else if (free === null) fill = sold ? 'sold' : 'unread';
      else if (free === 0) fill = sold ? 'sold' : 'zero';
      else fill = free < 10 ? 'l1' : free < 50 ? 'l2' : free < 200 ? 'l3' : 'l4';
      const fits = !minBlock || longest >= minBlock;
      /* a grid of tables: each table free (every seat) or not, from the full scan */
      let tables = null, perTable = 0;
      if (sec.shape === 'grid' && s) {
        perTable = Number(s.meta && s.meta.perTable) || 6;
        if (scan && scan.rows) {
          tables = {};
          for (const row of scan.rows) tables[String(row.r)] = row.s.length > 0 && row.s.every(p => p[2]);
        }
      }
      out[sec.code] = {
        sector: s, free, fill, sold, dots, tables, perTable, wanted: s ? s.wanted : 0,
        reqTone: mine.length ? tone : null, reqCount: mine.length, held,
        tickets: wantedQty || listedQty, badge, dim: !fits,
        ticketsOf: held ? 'bought' : badge === 'both' ? 'requested and listed' : badge === 'req' ? 'requested, not listed yet' : 'listed, no request'
      };
    }
    return out;
  });

  /* tribune names: the sections of each, and where its name goes (on the
   * top edge of the group, so the sections' own codes and counts stay in
   * sight), with a pill as wide as its text */
  const boxOf = s => {
    if (s.shape === 'rect' || s.shape === 'grid') return { x0: s.x, y0: s.y, x1: s.x + s.w, y1: s.y + s.h };
    const xs = s.points.map(q => q[0]), ys = s.points.map(q => q[1]);
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  };
  const drawnGroups = $derived((groups || []).map(g => {
    const want = new Set((g.codes || []).map(norm));
    const secs = venue.sections.filter(s => want.has(norm(s.code)));
    if (!secs.length) return null;
    const boxes = secs.map(boxOf);
    const x = (Math.min(...boxes.map(b => b.x0)) + Math.max(...boxes.map(b => b.x1))) / 2;
    const y = Math.min(...boxes.map(b => b.y0));
    const size = Math.max(14, Math.min(26, Math.min(...secs.map(s => s.label.size || 16))));
    const n = Number(g.tickets) || Number(g.count) || 0;
    const text = `${g.label} · ${n}`;
    const unit = market ? 'listing' : 'ticket';
    const w = text.length * size * 0.62 + size;
    return {
      key: g.key, secs, x, y, size, text, w, h: size * 1.6,
      title: `${g.label}: ${n} ${unit}${n === 1 ? '' : 's'} on ${secs.map(s => s.code).join(', ')}${sold ? ' (sold)' : market ? ' (for sale)' : ''}`
    };
  }).filter(Boolean));

  /* ---------------- pan and zoom ------------------------------------- */

  const clampVb = v => {
    const w = Math.min(VW, Math.max(VW / MAX_ZOOM, v.w));
    const h = w * VH / VW;
    const pad = w * 0.25;
    return {
      x: Math.min(VX + VW - w + pad, Math.max(VX - pad, v.x)),
      y: Math.min(VY + VH - h + pad, Math.max(VY - pad, v.y)),
      w, h
    };
  };

  /* client px -> drawing units, for a given viewBox (the svg letterboxes it) */
  function geometry(v) {
    const r = svg.getBoundingClientRect();
    const s = Math.min(r.width / v.w, r.height / v.h);
    return { r, s, ox: (r.width - v.w * s) / 2, oy: (r.height - v.h * s) / 2 };
  }
  function toSvg(cx, cy, v) {
    const g = geometry(v);
    return { x: v.x + (cx - g.r.left - g.ox) / g.s, y: v.y + (cy - g.r.top - g.oy) / g.s };
  }
  /* the viewBox of width w that puts drawing point p under client point (cx, cy) */
  function placing(p, cx, cy, w) {
    const h = w * VH / VW;
    const g = geometry({ x: 0, y: 0, w, h });
    return { x: p.x - (cx - g.r.left - g.ox) / g.s, y: p.y - (cy - g.r.top - g.oy) / g.s, w, h };
  }

  let anim = 0;
  function animateTo(target) {
    cancelAnimationFrame(anim);
    const from = { ...vb }, to = clampVb(target), t0 = performance.now();
    const step = now => {
      const k = Math.min(1, (now - t0) / 260), e = 1 - Math.pow(1 - k, 3);
      vb = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, w: from.w + (to.w - from.w) * e, h: from.h + (to.h - from.h) * e };
      if (k < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  }
  export function zoomBy(factor, cx, cy) {
    const r = svg.getBoundingClientRect();
    const px = cx ?? r.left + r.width / 2, py = cy ?? r.top + r.height / 2;
    animateTo(placing(toSvg(px, py, vb), px, py, vb.w / factor));
  }
  export function reset() { animateTo({ x: VX, y: VY, w: VW, h: VH }); }
  export const zoomed = () => vb.w < VW * 0.98;

  const pointers = new Map();
  let gesture = null;              // { kind: 'pan' | 'pinch', ... }
  let moved = 0;
  let lastTap = { t: 0, x: 0, y: 0 };

  function down(e) {
    if (!interactive) return;
    cancelAnimationFrame(anim);
    svg.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) { moved = 0; gesture = { kind: 'pan', start: { x: e.clientX, y: e.clientY }, vb0: { ...vb } }; }
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      gesture = { kind: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y), p: toSvg(mid.x, mid.y, vb), w0: vb.w };
      moved = 99;
    }
  }
  function move(e) {
    if (!pointers.has(e.pointerId) || !gesture) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gesture.kind === 'pan' && pointers.size === 1) {
      const dx = e.clientX - gesture.start.x, dy = e.clientY - gesture.start.y;
      moved = Math.max(moved, Math.hypot(dx, dy));
      const s = geometry(gesture.vb0).s;
      vb = clampVb({ ...gesture.vb0, x: gesture.vb0.x - dx / s, y: gesture.vb0.y - dy / s });
    } else if (gesture.kind === 'pinch' && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const w = Math.min(VW, Math.max(VW / MAX_ZOOM, gesture.w0 * gesture.d0 / Math.max(1, d)));
      vb = clampVb(placing(gesture.p, mid.x, mid.y, w));
    }
  }
  function up(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pointers.size === 1) {               // a pinch became a pan: start it from here
      const [p] = [...pointers.values()];
      gesture = { kind: 'pan', start: { ...p }, vb0: { ...vb } };
      return;
    }
    if (pointers.size) return;
    gesture = null;
    if (moved > 8) return;
    /* a tap: a section opens; a double tap elsewhere zooms in (or back out) */
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const code = hit && hit.closest && hit.closest('[data-code]') && hit.closest('[data-code]').dataset.code;
    /* a table is named only when it was big enough on screen to be tapped
     * on purpose; at full view a cell is a few pixels, and a finger covers
     * its neighbours too (the grid still opens) */
    const cell = hit && hit.closest ? hit.closest('[data-table]') : null;
    const table = cell && cell.getBoundingClientRect().width >= 16 ? cell.dataset.table : null;
    const now = performance.now();
    if (code) { onpick(code, info[code] && info[code].sector, table ? { table } : null); lastTap = { t: 0 }; return; }
    if (now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) {
      if (vb.w <= VW / MAX_ZOOM * 1.05) reset(); else zoomBy(2.2, e.clientX, e.clientY);
      lastTap = { t: 0 };
    } else lastTap = { t: now, x: e.clientX, y: e.clientY };
  }
  function wheel(e) {
    if (!interactive) return;
    e.preventDefault();
    const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025));
    cancelAnimationFrame(anim);
    vb = clampVb(placing(toSvg(e.clientX, e.clientY, vb), e.clientX, e.clientY, vb.w / factor));
  }

  /* a section opened from outside (the list below the map): bring it into view */
  export function focus(code) {
    const s = venue.sections.find(x => x.code === code);
    if (!s) return;
    const box = s.shape === 'rect' ? s : (() => {
      const xs = s.points.map(p => p[0]), ys = s.points.map(p => p[1]);
      return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    })();
    const w = Math.max(VW / 3.5, box.w * 4);
    untrack(() => animateTo({ x: box.x + box.w / 2 - w / 2, y: box.y + box.h / 2 - (w * VH / VW) / 2, w }));
  }

  const p = $derived(venue.pitch || { x: 0, y: 0, w: 0, h: 0 });
</script>

<!-- a drawing that can't be drawn says so here, and the page around it stays (docs/plans/venue-maps.md VM15) -->
<svelte:boundary>
<svg bind:this={svg} class="map" class:interactive viewBox="{vb.x} {vb.y} {vb.w} {vb.h}" preserveAspectRatio="xMidYMid meet"
  role={interactive ? 'application' : 'img'} aria-label="{venue.name} map"
  onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onwheel={wheel}>
  <defs>
    <pattern id="hatch-{venue.id}" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="10" height="10" class="sold-bg" />
      <line x1="0" y1="0" x2="0" y2="10" class="sold-line" />
    </pattern>
  </defs>

  <path d={venue.outline} class="outline" />

  <!-- one stage, or one per floor when the floors are drawn side by side -->
  {#each [].concat(venue.stage || []) as st}
    <g class="stage">
      {#if st.points}
        <polygon points={st.points.map(q => q.join(',')).join(' ')} />
        <text x={st.lx} y={st.ly} font-size="34">{st.label}</text>
      {:else}
        <rect x={st.x} y={st.y} width={st.w} height={st.h} />
        <text x={st.x + st.w / 2} y={st.y + st.h / 2} font-size="34">{st.label}</text>
      {/if}
    </g>
  {/each}

  {#each venue.texts || [] as t}
    <text x={t.x} y={t.y} font-size={t.size || 34} class="floor" transform={t.rotate ? `rotate(${t.rotate} ${t.x} ${t.y})` : null}>{t.text}</text>
  {/each}

  {#if venue.pitch}
  <!-- the pitch -->
  <g class="pitch">
    <rect x={p.x} y={p.y} width={p.w} height={p.h} class="grass" />
    <g class="lines">
      <rect x={p.x + 55} y={p.y + 40} width={p.w - 110} height={p.h - 80} />
      <line x1={p.x + p.w / 2} y1={p.y + 40} x2={p.x + p.w / 2} y2={p.y + p.h - 40} />
      <circle cx={p.x + p.w / 2} cy={p.y + p.h / 2} r="82" />
      <rect x={p.x + 55} y={p.y + 108} width="140" height="348" />
      <rect x={p.x + p.w - 195} y={p.y + 108} width="140" height="348" />
      <rect x={p.x + 55} y={p.y + 203} width="55" height="158" />
      <rect x={p.x + p.w - 110} y={p.y + 203} width="55" height="158" />
    </g>
  </g>
  {/if}

  {#each venue.sections as s (s.code)}
    {@const i = info[s.code]}
    <g class="sec {i.fill}" class:figs={i.figs} class:dim={i.dim} class:pick={sold || market ? i.free !== null : !!i.sector} class:picked={!!picked && norm(picked) === norm(s.code)} data-code={s.code}>
      {#if i.soldTip}<title>{i.soldTip}</title>{/if}
      {#if s.shape === 'grid'}
        {@const cw = s.w / s.cols}
        {@const ch = s.h / s.rows}
        <rect x={s.x - 6} y={s.y - 6} width={s.w + 12} height={s.h + 12} rx="6" class="shape grid-bg" />
        {#each Array(s.rows) as _, row}
          {#each Array(s.cols) as _, col}
            {@const n = s.table(row, col)}
            {@const st = i.tables ? (i.tables[String(n)] === true ? 'tfree' : i.tables[String(n)] === false ? 'ttaken' : 'tnone') : 'tunknown'}
            <g class="table {st}" data-table={n}>
              <rect x={s.x + col * cw + 1.5} y={s.y + row * ch + 1.5} width={cw - 3} height={ch - 3} rx="3" />
              <text x={s.x + col * cw + cw / 2} y={s.y + row * ch + ch / 2} font-size="11">{n}</text>
            </g>
          {/each}
        {/each}
        {#if i.reqTone}<rect x={s.x - 6} y={s.y - 6} width={s.w + 12} height={s.h + 12} rx="6" class="req {i.reqTone}" />{/if}
        <text x={s.label.x} y={s.label.y} font-size={s.label.size} class="code grid-title">
          Bar tables{i.free !== null ? ` · ${Math.round(i.free / (i.perTable || 6))} free` : ''}
        </text>
      {:else if s.shape === 'rect'}
        <rect x={s.x} y={s.y} width={s.w} height={s.h} rx="4" class="shape" fill={i.fill === 'sold' ? `url(#hatch-${venue.id})` : null} />
        {#if i.reqTone}<rect x={s.x + 3} y={s.y + 3} width={s.w - 6} height={s.h - 6} rx="3" class="req {i.reqTone}" />{/if}
      {:else}
        <polygon points={s.points.map(q => q.join(',')).join(' ')} class="shape" fill={i.fill === 'sold' ? `url(#hatch-${venue.id})` : null} />
        {#if i.reqTone}<polygon points={s.points.map(q => q.join(',')).join(' ')} class="req {i.reqTone}" />{/if}
      {/if}
      {#if s.shape !== 'grid'}
      <text x={s.label.x} y={s.label.y} font-size={s.label.size} transform={s.label.rotate ? `rotate(${s.label.rotate} ${s.label.x} ${s.label.y})` : null}
        class="code" dy={(i.free !== null || i.fill === 'standing') && s.label.size >= 16 ? -6 : 0}>{s.label.text || s.code}</text>
      {/if}
      {#if i.fill === 'standing' && s.label.size >= 16}
        <text x={s.label.x} y={s.label.y} dy={s.label.size * 0.85} font-size={s.label.size * 0.6} class="note"
          transform={s.label.rotate ? `rotate(${s.label.rotate} ${s.label.x} ${s.label.y})` : null}>standing</text>
      {/if}
      {#if i.free !== null && s.label.size >= 16 && s.shape !== 'grid'}
        <text x={s.label.x} y={s.label.y} dy={s.label.size * 0.85} font-size={s.label.size * 0.72} class="free"
          transform={s.label.rotate ? `rotate(${s.label.rotate} ${s.label.x} ${s.label.y})` : null}>{i.free}</text>
      {/if}
      {#if i.dots.length && s.label.size >= 20}
        <!-- under the label, turned with it like the code and the count -->
        <g transform={s.label.rotate ? `rotate(${s.label.rotate} ${s.label.x} ${s.label.y})` : null}>
          {#each i.dots as color, k}
            <circle cx={s.label.x + (k - (i.dots.length - 1) / 2) * s.label.size * 0.6} cy={s.label.y + s.label.size * 1.75}
              r={s.label.size * 0.22} fill={color} class="pdot" />
          {/each}
        </g>
      {/if}
      {#if i.tickets}
        {@const big = s.shape === 'poly' && s.label.size >= 20}
        <!-- a label can say where its badge goes (label.bx, label.by), as a turned one must -->
        {@const bx = s.label.bx ?? (s.shape === 'rect' || s.shape === 'grid' ? s.x + s.w - 10 : s.label.x + (big ? s.label.size * 1.4 : 14))}
        {@const by = s.label.by ?? (s.shape === 'rect' ? s.y + 10 : s.shape === 'grid' ? s.y - 10 : s.label.y - (big ? s.label.size : 14))}
        {@const bny = by - 3}
        {@const r = String(i.tickets).length > 2 ? 15 : 12}
        <circle cx={bx} cy={by} r={r} class="badge {i.badge}" class:held={i.held}><title>{i.tickets} tickets {i.ticketsOf}</title></circle>
        <text x={bx} y={bny} dy="5" font-size={r === 12 ? 14 : 12} class="badge-n {i.badge}" class:held={i.held}>{i.tickets}</text>
      {/if}
    </g>
  {/each}

  <!-- tribune names: on their group of sections, over everything else; taps go through -->
  {#each drawnGroups as g (g.key)}
    <g class="grp" class:sold={!!sold}>
      <title>{g.title}</title>
      {#each g.secs as s (s.code)}
        {#if s.shape === 'rect' || s.shape === 'grid'}
          <rect x={s.x} y={s.y} width={s.w} height={s.h} rx="4" class="grp-edge" />
        {:else}
          <polygon points={s.points.map(q => q.join(',')).join(' ')} class="grp-edge" />
        {/if}
      {/each}
      <rect x={g.x - g.w / 2} y={g.y - g.h / 2} width={g.w} height={g.h} rx={g.h / 2} class="grp-pill" />
      <text x={g.x} y={g.y} font-size={g.size} class="grp-n">{g.text}</text>
    </g>
  {/each}
</svg>
  {#snippet failed()}<p class="map-broken">This map can't be drawn right now. Its drawing needs fixing; the rest of the page works as usual.</p>{/snippet}
</svelte:boundary>

<style>
  .map { display: block; width: 100%; height: 100%; user-select: none; -webkit-user-select: none; }
  .map.interactive { touch-action: none; cursor: grab; }
  .map.interactive:active { cursor: grabbing; }
  .outline { fill: var(--map-bg); stroke: var(--map-edge); stroke-width: 6; }
  .grass { fill: var(--map-grass); }
  .lines * { fill: none; stroke: var(--map-line); stroke-width: 2; }

  .sec .shape { stroke: var(--map-bg); stroke-width: 2; transition: opacity .2s; }
  /* Market: StubHub's own figures, for a sector its scoped scan did not read */
  .sec.figs .shape { stroke: var(--muted); stroke-dasharray: 5 4; }
  .sec.unread .shape { fill: var(--sec-unread); }
  .sec.zero .shape { fill: var(--sec-zero); }
  .sec.l1 .shape { fill: var(--sec-l1); }
  .sec.l2 .shape { fill: var(--sec-l2); }
  .sec.l3 .shape { fill: var(--sec-l3); }
  .sec.l4 .shape { fill: var(--sec-l4); }
  /* viagogo's last sales: tickets sold per section, darker for more */
  .sec.nosale .shape { fill: var(--sec-unread); }
  .sec.h1 .shape { fill: color-mix(in srgb, var(--s-low) 35%, var(--sec-zero)); }
  .sec.h2 .shape { fill: color-mix(in srgb, var(--s-low) 65%, var(--sec-zero)); }
  .sec.h3 .shape { fill: color-mix(in srgb, var(--s-bad) 70%, var(--s-low)); }
  .sec.h4 .shape { fill: var(--s-bad); }
  /* the Market map: cheap red → dear green */
  .sec.m1 .shape { fill: var(--s-bad); }
  .sec.m2 .shape { fill: color-mix(in srgb, var(--s-low) 75%, var(--sec-zero)); }
  .sec.m3 .shape { fill: color-mix(in srgb, var(--s-ok) 55%, var(--sec-zero)); }
  .sec.m4 .shape { fill: var(--s-ok); }
  .m1 .code, .m1 .free, .m4 .code, .m4 .free { fill: var(--sec-strong-ink); }
  .nosale .code { fill: var(--muted); font-weight: 500; }
  .h3 .code, .h3 .free, .h4 .code, .h4 .free { fill: var(--sec-strong-ink); }
  .sold-bg { fill: var(--sec-zero); }
  .sold-line { stroke: var(--sec-sold-line); stroke-width: 4; }
  .sec.dim { opacity: .22; }
  /* the section whose sales are listed under the map */
  .sec.picked .shape { stroke: var(--accent); stroke-width: 7; paint-order: stroke; }
  .sec.picked { filter: drop-shadow(0 0 6px color-mix(in srgb, var(--accent) 55%, transparent)); }
  .interactive .sec.pick { cursor: pointer; }
  .interactive .sec.pick:hover .shape { filter: brightness(.94); }

  .req { fill: none; stroke-width: 6; stroke-linejoin: round; }
  .req.ok { stroke: var(--s-ok); } .req.low { stroke: var(--s-low); } .req.bad { stroke: var(--s-bad); } .req.none { stroke: var(--s-none); }
  .req.bought { stroke: var(--s-bought); }

  text { text-anchor: middle; dominant-baseline: middle; pointer-events: none; font-family: system-ui, -apple-system, sans-serif; }
  .code { fill: var(--sec-ink); font-weight: 650; }
  .free { fill: var(--sec-ink); font-weight: 800; }
  .l3 .code, .l3 .free, .l4 .code, .l4 .free { fill: var(--sec-strong-ink); }
  .unread .code { fill: var(--muted); font-weight: 500; }
  .stage rect, .stage polygon { fill: var(--map-stage); }
  .sec.off .shape { fill: var(--sec-off); }
  .sec.off .code { fill: var(--muted); opacity: .6; font-weight: 500; }
  .sec.standing .shape { fill: var(--sec-standing); }
  .note { fill: var(--muted); font-weight: 600; }
  .grid-bg { fill: var(--map-bg) !important; stroke: var(--map-edge); stroke-width: 2; }
  /* sits on the map background, not on the coloured section: never white */
  .sec .grid-title { font-weight: 750; fill: var(--sec-ink); }
  .table rect { fill: var(--sec-unread); stroke: var(--map-bg); stroke-width: 1; }
  .table text { fill: var(--muted); font-weight: 600; }
  .table.tfree rect { fill: var(--sec-l3); }
  .table.tfree text { fill: var(--sec-strong-ink); font-weight: 800; }
  .table.ttaken rect { fill: var(--sec-zero); }
  .table.ttaken text { opacity: .55; }
  .stage text { fill: var(--map-stage-ink); font-weight: 700; letter-spacing: .04em; }
  /* a floor's name over its half of the drawing */
  .floor { fill: var(--muted); font-weight: 750; letter-spacing: .08em; }
  .pdot { stroke: var(--map-bg); stroke-width: 1.5; pointer-events: none; }
  .badge { fill: var(--map-listing); stroke: var(--map-bg); stroke-width: 2.5; }
  .badge.req { fill: var(--badge-req); }
  .badge.list { fill: var(--badge-list); }
  .badge-n { fill: var(--sec-strong-ink); font-weight: 800; }
  .badge-n.req { fill: var(--badge-req-ink); }
  .badge-n.list { fill: var(--badge-list-ink); }
  /* every request here is bought */
  .badge.held { fill: var(--s-bought); }
  .badge-n.held { fill: var(--sec-strong-ink); }
  /* a tribune name over its sections */
  .grp { pointer-events: none; }
  .grp-edge { fill: none; stroke: var(--map-listing); stroke-width: 5; stroke-dasharray: 14 8; stroke-linejoin: round; }
  .grp.sold .grp-edge { stroke: var(--s-bad); }
  .grp-pill { fill: var(--map-listing); stroke: var(--map-bg); stroke-width: 2.5; }
  .grp.sold .grp-pill { fill: var(--s-bad); }
  .grp-n { fill: var(--sec-strong-ink); font-weight: 800; }
  .map-broken { margin: 12px; color: var(--muted); font-size: 14px; }
</style>
