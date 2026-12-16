/* A saved viagogo event scan in the app: the drawer's filters over it, and
 * what changed between the two saved scans. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildView } from '../src/lib/model.js';
import { demoMirror, demoVgScans, ME } from '../src/lib/demo.js';
import { listingsOf, changesOf, timelineOf, standKey, daysTable, mergedOf, marketMapOf, marketTone, scoreOf, teamListingsFor, listScore, sortGroups, SORTS, faceOfSection, namesShown, multText, faceInfo, listedText, multTitle } from '../src/lib/vgview.js';
import { sectorPriceOf } from '../src/lib/model.js';
import { SK } from '../src/lib/sk.js';

const NOW = new Date(2026, 10, 12, 14, 0).getTime();
const v = buildView(demoMirror(NOW), ME, { now: NOW });
const ev = v.events.find(e => e.key === 'ebileta:2160');
const [newer, older, oldest] = demoVgScans(NOW).filter(x => x.eventId === '161613530');

test('stored scans: one entry per viagogo event, the team\'s, newest first, on its tracked event too', () => {
  assert.deepEqual(v.vgEvents.map(g => [g.vgEventId, g.scans.length]), [['161613530', 3], ['161600003', 1], ['161600005', 0]]);
  assert.equal(new Set(v.vgEvents[0].scans.map(x => x.by)).size, 2, 'stored by two people\'s PCs');
  assert.deepEqual(v.vgEvents[0].scans.map(x => x.dbId), ['vg2', 'vg1', 'vg0'], 'newest first');
  assert.equal(ev.vgScans.vgEventId, '161613530');
  assert.equal(ev.vgScans.latest.at, newer.at);
  assert.equal(v.vgEvents[0].latest.rows, null, 'the list syncs without the rows');
});

test('listings: the drawer\'s totals, then each filter narrows them', () => {
  const all = listingsOf(newer, { layout: 'sections' }, { ev });
  assert.equal(all.totals.listings, newer.rows.filter(r => !r.sold && r.price > 0).length);
  assert.equal(all.totals.ownListings, 2);
  assert.ok(all.standsOn, 'Air Albania codes on an eBileta event: stand chips');

  const mine = listingsOf(newer, { layout: 'sections', onlyMine: true }, { ev });
  assert.deepEqual(mine.sections.map(s => s.label).sort(), ['E106', 'W105']);

  const east = listingsOf(newer, { layout: 'sections', stands: ['E'] }, { ev });
  assert.ok(east.sections.length && east.sections.every(s => standKey(s.label) === 'E'));

  const found = listingsOf(newer, { layout: 'sections', q: 'e10' }, { ev });
  assert.ok(found.sections.every(s => /E10/.test(s.label)));
  assert.equal(listingsOf(newer, { layout: 'sections', q: '20000000001' }, { ev }).sections[0].label, 'E106', 'a listing ID finds its section');

  const instant = listingsOf(newer, { layout: 'sections', instant: true }, { ev, bought: new Set(['20000000001']) });
  assert.ok(instant.totals.listings < all.totals.listings && instant.all.listings === all.totals.listings);
  assert.ok(Object.values(SK.market.storeOf(newer).sections).some(s => s.label === 'E106'));
  assert.ok(instant.sections.some(s => s.label === 'E106'), 'yours whose request is Bought counts as in hand');
});

test('by price: cheapest first, tickets and sector price narrow it', () => {
  const any = listingsOf(newer, { layout: 'price' }, { ev });
  assert.ok(any.found.every((r, i) => !i || any.found[i - 1].price <= r.price));
  const single = listingsOf(newer, { layout: 'price', qty: 'single' }, { ev });
  assert.ok(single.found.length && single.found.every(r => r.qtyMax === 1));
  const ten = listingsOf(newer, { layout: 'price', qty: 'over10' }, { ev });
  assert.ok(ten.found.every(r => r.qtyMax > 10));
  assert.ok(any.groups.length > 1, 'sector prices from the event\'s price list');
  const g = any.groups.find(x => x.amount > 0);
  const at = listingsOf(newer, { layout: 'price', price: g.amount }, { ev });
  assert.ok(at.group && at.found.every(r => g.sections.some(s => s.key === r.sectionKey)));
  assert.equal(listingsOf(newer, { layout: 'price' }, { ev: null }).groups.length, 0, 'no tracked event, no sector prices');
});

test('changes: the older scan to the newer, by kind, only sections that changed', () => {
  const d = changesOf(older, newer, { kind: 'all', onlyChanged: true }, { ev });
  assert.equal(d.counts.all, d.changes.length);
  assert.ok(d.counts.new === 5 && d.counts.gone > 0 && d.counts.down > 0);
  const gone = changesOf(older, newer, { kind: 'gone' }, { ev });
  assert.ok(gone.shown.length && gone.shown.every(s => gone.changesIn(s.key).every(c => c.kind === 'gone')));
  const everything = changesOf(older, newer, { kind: 'all', onlyChanged: false }, { ev });
  assert.ok(everything.shown.length > d.shown.length, 'unticked, sections with no change show too');
  const mineMoved = d.changes.find(c => c.b && c.b.id === '20000000001');
  assert.equal(mineMoved.delta, -5, 'your E106 listing went from $84 to $79');
});

test('three or more scans: a timeline, oldest first, each listing followed', () => {
  const T = timelineOf([newer, oldest, older], { onlyChanged: true }, { ev });
  assert.deepEqual(T.scans.map(s => s.at), [oldest.at, older.at, newer.at], 'oldest on the left, whatever order they were ticked in');
  assert.equal(T.cols.length, 3);
  assert.ok(T.cols[0].listings < T.cols[1].listings, 'a few listings were not up a day before');
  assert.ok(T.shown.length && T.shown.every(s => s.changed), 'only sections that changed');
  assert.ok(timelineOf([newer, oldest, older], { onlyChanged: false }, { ev }).shown.length >= T.shown.length);
  const mine = T.tracks.find(t => t.cells.some(r => r && r.id === '20000000001'));
  assert.deepEqual(mine.cells.map(r => r && r.price), [84, 84, 79], 'your E106 listing: $84, $84, then $79');
  assert.ok(T.tracksIn(mine.key).includes(mine));
  assert.ok(T.standsOn && T.stands.length, 'the stand chips, as in Changes');
  const east = timelineOf([newer, oldest, older], { onlyChanged: false, stands: ['E'] }, { ev });
  assert.ok(east.shown.length && east.shown.every(s => standKey(s.label) === 'E'));
  assert.equal(T.steps.length, 2, 'what changed from each scan to the next');
});

test('daily records: on their event, newest first; an event with only days is listed too', () => {
  const g = v.vgEvents.find(x => x.vgEventId === '161613530');
  assert.equal(g.days.length, 4);
  assert.ok(g.days.every((d, i) => !i || g.days[i - 1].day > d.day), 'newest first');
  const only = v.vgEvents.find(x => x.vgEventId === '161600005');
  assert.equal(only.latest, null, 'no stored scan, only days');
  assert.equal(only.days.length, 2);
  assert.ok(only.name);
});

test('daysTable: each day\'s main kind, with estimated sales and their average price', () => {
  const g = v.vgEvents.find(x => x.vgEventId === '161613530');
  const rows = daysTable(g.days);
  assert.equal(rows.length, 4);
  assert.deepEqual(rows.map(r => r.day), g.days.map(d => d.day), 'newest first');
  for (const [i, r] of rows.entries()) {
    const k = g.days[i].summary.kinds[g.days[i].summary.main];
    assert.equal(r.listings, k.last.listings);
    assert.equal(r.tickets, k.last.tickets);
    assert.equal(r.low, k.low);
    assert.equal(r.soldTickets, k.sold.tickets);
    assert.equal(r.scans, g.days[i].scans);
    assert.equal(r.currency, 'USD');
    if (r.soldTickets) assert.equal(r.avgSold, Math.round(k.sold.value / k.sold.tickets * 100) / 100);
    else assert.equal(r.avgSold, null);
  }
  assert.ok(rows.some(r => r.soldTickets > 0), 'the demo sells something');
  assert.deepEqual(daysTable([{ day: '2026-11-01', scans: 1, summary: { v: 1, main: '', kinds: {} } }]), [], 'a day with no kind shows nothing');
});

test('StubHub (the extension\'s docs/plans/stubhub.md phase 2): its own entry, even under viagogo\'s number; on the event that links it; its own Sell page', () => {
  const m = demoMirror(NOW);
  const EV = '107524102';
  m.events['ebileta:2160'].links = (m.events['ebileta:2160'].links || []).concat({ market: 'stubhub', id: EV, url: '' });
  const base = demoVgScans(NOW)[0];
  /* a StubHub scan of the linked event, and one that shares viagogo's number */
  m.vgScans.sh1 = Object.assign({}, base, { dbId: 'sh1', id: 'sh1', market: 'stubhub', eventId: EV, eventKey: null, rows: null });
  m.vgScans.sh2 = Object.assign({}, base, { dbId: 'sh2', id: 'sh2', market: 'stubhub', eventId: base.eventId, eventKey: null, rows: null });
  const w = buildView(m, ME, { now: NOW });
  const sh = w.vgEvents.find(g => g.key === 'sh-' + EV);
  assert.ok(sh, 'StubHub\'s event is keyed sh-<number>');
  assert.deepEqual([sh.market, sh.platform, sh.vgEventId, sh.url], ['stubhub', 'StubHub', EV, `https://www.stubhub.ie/event/${EV}/`]);
  assert.equal(sh.eventKey, 'ebileta:2160', 'the event that links it');
  const same = w.vgEvents.find(g => g.key === 'sh-' + base.eventId);
  assert.deepEqual(same.scans.map(x => x.dbId), ['sh2'], 'never mixed with viagogo\'s scans of the same number');
  assert.equal(w.vgEvents.find(g => g.key === base.eventId).scans.some(x => x.market === 'stubhub'), false);
  const e = w.events.find(x => x.key === 'ebileta:2160');
  assert.equal(e.vgScans.market, 'viagogo');
  assert.equal(e.shScans.key, 'sh-' + EV);
  assert.equal(e.shSellUrl, `https://www.stubhub.ie/sell/sellTicket?eventIds=${EV}`);
});

/* The extension's docs/plans/stubhub.md phase 3: the event's viagogo and
 * StubHub scans as one list (Market scans' Both tab), and its Market map. */
const SH_SCAN = {
  market: 'stubhub', eventId: '555', at: NOW - 30 * 864e5, currency: 'USD', complete: true, rows: [
    { id: 's1', label: 'E202', row: '12', price: 142, currency: 'USD', qtyMin: 4, qtyMax: 4, mine: false },
    { id: 's2', label: 'E101', row: '3', price: 60, currency: 'USD', qtyMin: 2, qtyMax: 2, mine: true },
    { id: 's3', label: 'Parking', row: '', price: 20, currency: 'USD', qtyMin: 1, qtyMax: 1, mine: false }
  ]
};

test('both platforms: one list by map sector, the look-alike pair counted once, ranks per platform, the cheapest anywhere', () => {
  const one = mergedOf(newer, null, {}, { ev, toUsd: v.toUsd, now: NOW });
  const b = mergedOf(newer, SH_SCAN, {}, { ev, toUsd: v.toUsd, now: NOW });
  assert.equal(b.totals.pairs, 1);
  assert.equal(b.totals.listings, one.totals.listings + 3 - 1, 'the pair once');
  assert.deepEqual(b.platforms.map(p => [p.market, p.own, p.stale]), [['viagogo', true, false], ['stubhub', false, true]], 'the other scan is a month old: greyed');
  const e101 = b.sections.find(s => s.key === 'sec:E101');
  assert.equal(e101.cheapestUsd, 60);
  assert.deepEqual(e101.rows.map(r => [r.market, r.rank, r.anywhere]), [['stubhub', 1, true], ['viagogo', 1, false], ['viagogo', 2, false]]);
  const twins = b.sections.find(s => s.key === 'sec:E202').rows.filter(r => r.pair);
  assert.deepEqual(twins.map(r => [r.market, r.counted]), [['viagogo', true], ['stubhub', false]], 'viagogo\'s half counts');
  assert.deepEqual(b.sections.filter(s => !s.mapped).map(s => s.key), ['name:stubhub:PARKING'], 'no sector: its own name');
  assert.ok(b.shown, 'what the filters leave');
  const only = mergedOf(newer, SH_SCAN, { only: 'stubhub' }, { ev, toUsd: v.toUsd, now: NOW });
  assert.deepEqual([only.totals.listings, only.totals.pairs], [3, 0], 'StubHub alone');
});

test('the Market map: each sector its cheapest in dollars and listings; the colour range from the drawn ones; cheap red → dear green', () => {
  const mm = marketMapOf(mergedOf(newer, SH_SCAN, {}, { ev, toUsd: v.toUsd, now: NOW }));
  assert.deepEqual(mm.byCode.E101, { key: 'sec:E101', cheapest: 60, listings: 3, tickets: 15 });
  assert.deepEqual(mm.unmapped.map(s => s.key), ['name:stubhub:PARKING']);
  assert.ok(mm.range[0] > 20, 'Parking is not drawn, so it sets no colour');
  assert.equal(marketTone(mm.range[0], mm.range), 'm1');
  assert.equal(marketTone(mm.range[1], mm.range), 'm4');
  const tones = Object.values(mm.byCode).map(x => marketTone(x.cheapest, mm.range));
  for (const t of ['m1', 'm2', 'm3', 'm4']) assert.ok(tones.filter(x => x === t).length >= tones.length / 8, `${t}: quartiles spread the colours, one dear section or not`);
  assert.equal(marketTone(90, [10, 110]), 'm4', 'no cuts: a straight line');
  assert.equal(marketTone(null, mm.range), 'none');
  assert.equal(marketTone(50, [50, 50]), 'm2', 'one price: no spread');
  assert.equal(marketMapOf(null).range, null);
});

test('dollars at the day\'s rate, the team\'s override first', () => {
  assert.equal(v.toUsd(100, 'USD', newer.at), 100);
  assert.ok(v.toUsd(100, 'EUR', newer.at) > 100);
});

test('the app has the score and face cores', () => {
  assert.equal(typeof SK.score.event, 'function');
  assert.equal(typeof SK.face.match, 'function');
});


/* ---------------- the listing score on the scans pages (listing-score.md 9) ---------------- */

const scoreCtx = () => ({ ev, rates: v.fx.rates, settings: v.settings.vgScore, teamListings: teamListingsFor(v, '161613530', ev),
  scans: v.vgEvents.find(g => g.vgEventId === '161613530').scans });
const near = (a, b) => Math.abs(a - b) < 0.011;

test('scans page: section and event scores from the price list', () => {
  const e = scoreOf(newer, scoreCtx());
  assert.equal(e.state, 'scored');
  assert.deepEqual(e.margin, { pct: 0.0316, from: 'measured', n: 2, at: null }, 'measured on your two listings in the scan, as listed ÷ shown − 1: $84 for $79 (6.3%), $61 for $61 (0%)');
  const e102 = Object.values(e.sections).find(x => x.label === 'E102');
  assert.equal(e102.face, 3500, 'the typed price list beats the site\'s own price');
  assert.equal(e102.faceCur, 'ALL');
  assert.ok(e.priced > 1 && e.priced <= e.of);
  assert.equal(e.priced, Object.values(e.sections).filter(x => x.face !== null).length);
  const scored = Object.values(e.sections).filter(x => x.score !== null);
  const w = scored.reduce((t, x) => t + x.tickets, 0);
  assert.ok(near(e.score, scored.reduce((t, x) => t + x.score * x.tickets, 0) / w), 'the event: its sections weighted by tickets');
  assert.equal(e.best.length, 3);
  assert.ok(e.best.every((k, i) => !i || e.sections[k].score <= e.sections[e.best[i - 1]].score), 'best first');
  assert.ok(Object.keys(e.listings).length > 0, 'each listing of a priced section has its multiplier');
});

test('scans page: Score 80+ keeps only sections scoring 80+', () => {
  const ctx = Object.assign(scoreCtx(), { score: scoreOf(newer, scoreCtx()) });
  const secScore = s => (ctx.score.sections[s.key] || {}).score;
  const all = listingsOf(newer, { layout: 'sections' }, ctx);
  const top = listingsOf(newer, { layout: 'sections', minScore: 80 }, ctx);
  assert.ok(top.sections.length > 0 && top.sections.length < all.sections.length, `${top.sections.length} of ${all.sections.length}`);
  assert.ok(top.sections.every(s => secScore(s) >= 80));
  const byPrice = listingsOf(newer, { layout: 'price', minScore: 80 }, ctx);
  assert.ok(byPrice.found.length > 0 && byPrice.found.every(r => ctx.score.listings[String(r.id)].score >= 80), 'By price: each listing\'s own score');
  assert.equal(listingsOf(newer, { layout: 'sections', minScore: 80 }, { ev }).sections.length, all.sections.length, 'no score: the filter does nothing');
});

test('scans page: Best score sort', () => {
  assert.ok(SORTS.some(([k, label]) => k === 'score' && label === 'Best score'));
  const ctx = Object.assign(scoreCtx(), { score: scoreOf(newer, scoreCtx()) });
  const sc = listingsOf(newer, { layout: 'sections', sort: 'score' }, ctx).sections.map(s => { const x = ctx.score.sections[s.key]; return x && x.score !== null ? x.score : null; });
  const cut = sc.indexOf(null) < 0 ? sc.length : sc.indexOf(null);
  assert.ok(cut > 0 && sc.slice(0, cut).every((x, i) => !i || x <= sc[i - 1]), 'best first');
  assert.ok(sc.slice(cut).every(x => x === null), 'the unscored last');
});

test('scans page: no linked event uses the snapshot', () => {
  const g = v.vgEvents.find(x => !x.eventKey && x.latest && x.latest.summary && x.latest.summary.score);
  assert.ok(g, 'the demo has an untracked event stored with its score');
  const e = scoreOf(g.latest, { ev: null });
  assert.equal(e.score, g.latest.summary.score.score);
  assert.equal(e.state, 'scored');
  assert.equal(e.snapshot, true);
  assert.equal(e.listings, null, 'a snapshot keeps no listing scores');
  assert.deepEqual(e.best, Object.entries(g.latest.summary.score.sections).sort(([, a], [, b]) => b.score - a.score).slice(0, 3).map(([k]) => k));
  assert.equal(scoreOf(Object.assign({}, g.latest, { summary: null }), { ev: null }), null, 'stored without one: no score');
});

test('scans list: sorted by score, unscored last', () => {
  const sorted = sortGroups(v.vgEvents, 'score');
  const sc = sorted.map(listScore);
  const cut = sc.indexOf(null) < 0 ? sc.length : sc.indexOf(null);
  assert.ok(cut >= 1 && sc.slice(0, cut).every((x, i) => !i || x <= sc[i - 1]), 'scored first, best first');
  assert.ok(sc.slice(cut).every(x => x === null));
  assert.deepEqual(sorted.slice(cut).map(g => g.vgEventId), v.vgEvents.filter(g => listScore(g) === null).map(g => g.vgEventId), 'the unscored in their usual order');
  assert.deepEqual(sortGroups(v.vgEvents, 'recent').map(g => g.vgEventId), v.vgEvents.map(g => g.vgEventId), 'Recent: as they come');
});

test('the scans list syncs each scan\'s summary (its stored score), never its rows', async () => {
  const { SPECS } = await import('../src/lib/shapes.js');
  const cols = SPECS.find(s => s.name === 'vgScans').select.split(',');
  assert.ok(cols.includes('summary'), 'summary: the list\'s scores, the margin and demand');
  assert.ok(!cols.includes('rows'));
});

test('a learned price-list row: the app scores with the site\'s own price (listing score 4.3)', () => {
  const ev = { key: 'ebileta:2153', site: 'ebileta', extra: {}, sectors: [{ id: '70', code: 'E106', name: 'E106', meta: {} }] };
  const m = { sectorPrices: { 'ebileta:2153': { 70: { amount: 3200, currency: 'ALL', source: 'learned' } } },
    scanMeta: { 'ebileta:2153': { 70: { summary: { price: { min: 2000, max: 2500, currency: 'ALL' } } } } } };
  const p = sectorPriceOf(m, ev, ev.sectors[0], []);
  assert.equal(p.source, 'learned');
  assert.equal(p.site && p.site.amount, 2500, 'the site\'s price kept beside it');
  ev.sectors[0].price = p;
  const f = faceOfSection(ev, 'E106');
  assert.deepEqual([f.amount, f.currency, f.split, f.from], [2500, 'ALL', true, 'auto'], 'the site\'s range at its dearest');
  assert.deepEqual(f.prices.map(p => p.amount), [2500, 2000], 'both ends of it, as labels (listing score 15.2)');
});

test('scans page: the team\'s price for a viagogo section (Save for team on a tracked event) is the one scored, the event\'s price beside it as a label (listing score 15.3)', () => {
  const m = demoMirror(NOW);
  m.events['ebileta:2160'].extra = { idSM: '900', viagogo: { events: ['albania-serbia'], sectors: { e102: '1' },
    faces: { e102: { amount: 2000, currency: 'ALL', label: 'E102', by: 'u2', at: 1 } } } };
  const v2 = buildView(m, ME, { now: NOW });
  const ev2 = v2.events.find(e => e.key === 'ebileta:2160');
  assert.equal(ev2.vgFaces && ev2.vgFaces.e102 && ev2.vgFaces.e102.amount, 2000, 'the event carries the team\'s section prices');
  assert.deepEqual({ ...ev2.vgSectors }, { e102: '1' }, 'and the sections viagogo remembered');
  const f = faceOfSection(ev2, 'E102');
  assert.deepEqual([f.amount, f.currency, f.picked, f.from], [2000, 'ALL', true, 'team']);
  assert.deepEqual(f.prices.map(p => p.amount), [3500], 'the price list\'s price stays its label');
  const e = scoreOf(newer, Object.assign(scoreCtx(), { ev: ev2 }));
  const e102 = Object.values(e.sections).find(x => x.label === 'E102');
  assert.equal(e102.face, 2000, 'scored with the team\'s price');
  assert.equal(e102.from, 'team');
});

test('scans page: a section priced only on a PC (face code, Use here) is scored from the face value stored with the scan (spec 8)', () => {
  const m = demoMirror(NOW);
  const scans = demoVgScans(NOW);
  for (const s of scans) (m.vgScans = m.vgScans || {})[s.dbId || s.id] = s;
  const v = buildView(m, ME, { now: NOW });
  const g = v.vgEvents.find(x => x.vgEventId === '161613530');
  const ev = v.events.find(e => e.key === g.eventKey);
  const scan = structuredClone(scans.find(s => s.eventId === '161613530'));
  const ctx = { ev, rates: v.fx.rates, settings: v.settings.vgScore, teamListings: teamListingsFor(v, '161613530', ev), scans: g.scans };
  const before = scoreOf(scan, ctx);
  const k = Object.keys(before.sections).find(x => before.sections[x].face === null);
  assert.ok(k, 'the demo has a section the team\'s price list does not price');
  /* the drawer stored this scan with a face code linked on its PC for that section */
  scan.summary = Object.assign({}, scan.summary, { score: { v: 1, score: 88, plus: false, state: 'scored', priced: before.priced + 1, of: before.of,
    margin: before.margin, sections: { [k]: { score: 95, mult: 3.4, face: 1000, faceCur: 'ALL' } } } });
  const after = scoreOf(scan, ctx);
  assert.equal(after.sections[k].face, 1000, 'its face value is the one stored with the scan');
  assert.ok(Number.isFinite(after.sections[k].score), 'so it has a score');
  assert.equal(after.priced, before.priced + 1, 'and counts as priced, as in the drawer');
  const priced = Object.keys(before.sections).find(x => before.sections[x].face !== null);
  assert.equal(after.sections[priced].face, before.sections[priced].face, 'a section the price list prices keeps the price list\'s');
});

test('scans page: a multiplier as a range over a section\'s several prices; its face value, why, and known prices as labels (listing score 15.2, 15.3)', () => {
  assert.equal(multText({ mult: 1.43, range: [0.46, 1.9] }), 'x0.46–1.9', 'against the dearest and the cheapest');
  assert.equal(multText({ mult: 1.43, range: null }), 'x1.4');
  assert.equal(multText(null), '—');
  const money = (n, c) => `${n} ${c}`;
  assert.deepEqual(faceInfo({ face: 2000, faceCur: 'ALL', from: 'team', split: false, prices: [{ amount: 3500, currency: 'ALL' }] }, money),
    { face: '2000 ALL', why: "the team's", labels: [{ text: '3500 ALL', on: false }] });
  const split = faceInfo({ face: 165, faceCur: 'USD', from: 'auto', split: true, prices: [165, 90, 40].map(amount => ({ amount, currency: 'USD' })) }, money);
  assert.equal(split.why, 'the dearest');
  assert.deepEqual(split.labels.map(l => l.on), [true, false, false], 'the one in use marked');
  assert.equal(faceInfo({ face: 50, faceCur: 'EUR', from: 'stored', split: false, prices: [] }, money).why, 'stored with the scan');
  assert.equal(faceInfo({ face: null }, money), null);
  assert.equal(faceInfo(null, money), null);
});

test('scans page: "$80 x1.8 ($100)" — what each listing is listed at, and how its multiplier is made (owner, 2026-12-13)', () => {
  const money = (n, c) => `${c} ${Math.round(n * 100) / 100}`;
  const r = { id: 'l1', sprite: '77', section: 'VIP A', price: 80, currency: 'USD' };
  const S = { margin: { pct: 0.25, from: 'default', n: 0, at: null }, sections: { 77: { face: 50, faceCur: 'USD', from: 'auto', split: false } },
    listings: { l1: { mult: 1.8, score: 80, plus: false, range: null } } };
  const settings = { margin: 0.25, cut: 0.1 };
  assert.equal(listedText(r, S, money), '(USD 100)', 'shown $80 + 25% margin');
  assert.equal(listedText(Object.assign({}, r, { sold: true }), S, money), '', 'a sold listing: none');
  assert.equal(listedText(r, null, money), '', 'no score worked out: none');
  assert.deepEqual(multTitle(r, S, settings, {}, money).split('\n'), [
    'USD 80 shown + 25% margin = USD 100 listed',
    "less viagogo's 10% cut = USD 90 to the seller",
    '÷ face USD 50 = x1.8',
    'Score 80',
    'Margin 25% (default) · viagogo cut 10%'
  ]);
  const noFace = multTitle(Object.assign({}, r, { sprite: '99' }), S, settings, {}, money).split('\n');
  assert.equal(noFace[2], 'no face value: no multiplier');
});

test('scans page: a scan stored before × (1 + margin) gives its measured margin over as the new one', () => {
  const g = v.vgEvents.find(x => x.vgEventId === '161613530');
  const scan = structuredClone(newer);
  scan.rows = scan.rows.map(r => Object.assign({}, r, { mine: false }));
  const before = [{ at: scan.at - 1000, summary: { kind: scan.summary && scan.summary.kind, score: { v: 1, margin: { pct: 0.2, from: 'measured' } } } }];
  const kind = SK.market.kindOf({ signedIn: scan.rows.some(r => !r.anon), rows: scan.rows });
  before[0].summary.kind = kind;
  const e = scoreOf(scan, Object.assign(scoreCtx(), { scans: before.concat(g.scans.filter(x => x.at > scan.at)) }));
  assert.deepEqual(e.margin, { pct: 0.25, from: 'snapshot', n: 0, at: scan.at - 1000 }, '20% then is 25% now');
});

test('section names show short, the full name as the tooltip; two with one short name say which', () => {
  const nm = namesShown(['Section 104', 'Floor General Admission', 'General Admission', 'N101', 'Section 104']);
  assert.deepEqual(nm('Section 104'), { text: '104', title: 'Section 104' });
  assert.deepEqual(nm('N101'), { text: 'N101', title: '' }, 'a short name stands alone');
  assert.deepEqual(nm('Floor General Admission'), { text: 'GA (Floor General Admission)', title: 'Floor General Admission' });
  assert.deepEqual(nm('General Admission'), { text: 'GA (General Admission)', title: 'General Admission' });
  assert.deepEqual(nm('Block A'), { text: 'A', title: 'Block A' }, 'a name not in the list: on its own');
  assert.deepEqual(namesShown(['Floor General Admission'])('Floor General Admission'), { text: 'GA', title: 'Floor General Admission' }, 'alone, no clash');
  assert.deepEqual(nm(''), { text: '', title: '' });
});
