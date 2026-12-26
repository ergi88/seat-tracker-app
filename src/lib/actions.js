/* ------------------------------------------------------------------
 * Everything the app writes, with the extension's own rules
 * (bg/events.js, background.js saveSettingsFor, bg/alerts.js teamMessage).
 *
 * What the app never writes: scans, leases, event_health, catalog, devices,
 * and request_state rows. The one touch on request_state is the
 * extension's own "reset the baseline" (a DELETE) after you change what a
 * request needs, so your own edit never alerts you. Tickets, the listings
 * they are on and their PDFs (Storage, the "tickets" bucket only) are
 * written here and nowhere else, and so are deposits and the sales they
 * paid. tests/boundary.test.js holds this file to that.
 *
 * Shared tickets (teammates who bought together): the buyer shares or stops
 * sharing through the database's save_share / drop_share; a teammate changes
 * the buyer's shared tickets only through the share_* functions (which sold
 * them, Done on anyone's listing, sold elsewhere), never straight. When a
 * shared ticket sells here, every member's phone hears at once: the app
 * claims that alert in handled_commands ("once:<them>:sharedsold:..."), the
 * very claim a PC makes, so no PC sends it again. That claim is the one
 * write the app makes to handled_commands.
 *
 * Selling for someone else (2026-12-05, SK.whose): whose a lot, a ticket,
 * a listing or a sale of yours is (forUser / forName) is written here and
 * nowhere else (setWhose), on your own rows only; the money passed on only
 * through the database's save_handover / drop_handover. The team messages
 * they send name the event, never an amount or a price.
 *
 * Events and venues (2026-12-04): New event, Edit event (both kinds) and
 * the venues are written here and nowhere else, checked first as the
 * database checks them (core/events.js). An event is deleted only through
 * the database's delete_event, which refuses while anyone on the team has
 * something on it.
 *
 * Features per event (2026-12-05, core/features.js): your own checklist
 * row per event (event_features) is written here and nowhere else, and never
 * deleted (it goes with its event). Its two fixes write what the extension's
 * do: an event's own sweep setting, and the team's last-sales scan list.
 * ------------------------------------------------------------------ */
import { SK } from './sk.js';
import { supa, must } from './supa.js';
import { store } from './store.svelte.js';
import { toNote } from './shapes.js';
import { noteError, KINDS } from './notes.js';
import { APP_VERSION } from './version.js';
import { toRequest, toListing, toSale, toTeamPrice, toAccount, toPurchase, toSectorPrice, toTicket, toTicketLink, toDeposit, toDepositSale, toReservation, toShare, toEvent, toVenue, toHandover, toHandoverItem, toTransfer, toFeatureRow, toSectionName, prune, sectionsWithStands, putMinProfit } from './shapes.js';
import { settingsFor, eventUrlOf, autoSpentOf, ticketsX } from './model.js';
import { assignedOf, byPage, stillCounted, expectLocked } from './lots.js';
import { autoSellPlan, expiredFiles, orphanFiles, preTicksOf, blankTickets, isReceived } from './tickets.js';
import { transferable, offerOn, strayFiles, inUseKept } from './transfers.js';

const U = SK.util;
const REQUEST_FIELDS = ['sec', 'qty', 'cats', 'client', 'listing', 'warn', 'opts', 'together', 'done', 'bought', 'buyPrice', 'buyCurrency'];
/* bought too: switching it either way starts the alerts afresh, so no old reminder carries over */
const CRITERIA = ['sec', 'qty', 'cats', 'warn', 'opts', 'together', 'done', 'bought'];

const me = () => {
  if (!store.user) throw new Error('Sign in first.');
  return store.user.id;
};
const normalizeCats = v => (Array.isArray(v) ? v.map(String).filter(x => x && x !== 'null') : []);
const mySettings = () => settingsFor(store.mirror, me(), store.deviceSettings);

function isPlain(o) { return o && typeof o === 'object' && !Array.isArray(o); }
function deepMerge(base, changes) {
  const out = Object.assign({}, base);
  for (const [k, v] of Object.entries(changes || {})) out[k] = isPlain(v) && isPlain(out[k]) ? deepMerge(out[k], v) : v;
  return out;
}

function ownRequest(id) {
  const r = store.mirror && store.mirror.requests[id];
  if (!r) throw new Error('That request no longer exists.');
  if (r.userId !== me()) throw new Error('That request belongs to someone else.');
  return r;
}

/* ---------------- requests ------------------------------------------ */

export async function addRequest(fields) {
  const userId = me();
  const ev = store.mirror.events[fields.eventKey];
  if (!ev) throw new Error('Pick an event first.');
  if (!ev.site) throw new Error('This event has no ticket site to scan, so it takes no requests.');
  const hit = SK.resolveSector(ev.site, fields.sec, ev.sectors);
  if (hit.error) throw new Error(hit.error);
  const cfg = mySettings();
  const row = await must(supa.from('requests').insert([{
    id: U.newId('r'),
    user_id: userId,
    event_key: ev.key,
    sec: String(hit.sector.id),
    qty: U.clampInt(fields.qty, 1, 1, 9999),
    cats: normalizeCats(fields.cats),
    client: String(fields.client || '').trim(),
    listing: U.listingId(fields.listing),
    warn: U.clampInt(fields.warn, cfg.defaultWarn, 0, 9999),
    opts: U.clampInt(fields.opts, cfg.defaultOpts, 0, 9999),
    together: fields.together === undefined || fields.together === null ? cfg.together : !!fields.together,
    done: false
  }]).select().single());
  const req = toRequest(row);
  store.mutate(m => { m.requests[req.id] = req; });
  if (cfg.archivedEvents.includes(ev.key)) await setArchived(ev.key, false);
  /* the team's last scan of that sector gives a status straight away; the
   * shared one comes with the next scan any PC makes */
  store.fetchScans(ev.key, [req.sec]).catch(() => {});
  return req;
}

export async function updateRequest(id, changes) {
  const r = ownRequest(id);
  const clean = {};
  for (const k of REQUEST_FIELDS) {
    if (changes[k] === undefined) continue;
    const v = changes[k];
    if (k === 'sec') {
      const ev = store.mirror.events[r.eventKey];
      const hit = SK.resolveSector(ev.site, v, ev.sectors);
      if (hit.error) throw new Error(hit.error);
      clean.sec = String(hit.sector.id);
    } else if (k === 'qty') clean.qty = U.clampInt(v, r.qty, 1, 9999);
    else if (k === 'warn' || k === 'opts') clean[k] = U.clampInt(v, r[k], 0, 9999);
    else if (k === 'cats') clean.cats = normalizeCats(v);
    else if (k === 'client') clean.client = String(v || '').trim();
    else if (k === 'listing') clean.listing = U.listingId(v);
    else if (k === 'buyPrice') clean.buy_price = v === null || v === '' || !(Number(v) > 0) ? null : Math.round(Number(v) * 100) / 100;
    else if (k === 'buyCurrency') clean.buy_currency = SK.profit.CURRENCIES.includes(v) ? v : 'ALL';
    else clean[k] = !!v;
  }
  if (!Object.keys(clean).length) return r;
  const rebase = CRITERIA.some(k => k in clean && JSON.stringify(clean[k]) !== JSON.stringify(r[k]));

  /* show it now, put it back if the server says no */
  const before = store.mirror.requests[id];
  store.mutate(m => { m.requests[id] = Object.assign({}, before, toRequest(Object.assign(fromRequest(before), clean))); });
  try {
    const row = await must(supa.from('requests').update(clean).eq('id', id).select().maybeSingle());
    if (!row) throw new Error('That request no longer exists.');
    store.mutate(m => { m.requests[id] = toRequest(row); });
    if (rebase) {
      await must(supa.from('request_state').delete().eq('request_id', id));
      store.mutate(m => { delete m.state[id]; });
    }
    if ('sec' in clean || 'cats' in clean || 'qty' in clean) store.fetchScans(r.eventKey, [clean.sec || r.sec]).catch(() => {});
    return toRequest(row);
  } catch (e) {
    store.mutate(m => { m.requests[id] = before; });
    throw e;
  }
}

/* a request back into row form, so an optimistic change goes through toRequest */
function fromRequest(r) {
  return {
    id: r.id, user_id: r.userId, event_key: r.eventKey, num: r.num, sec: r.sec, qty: r.qty, cats: r.cats,
    client: r.client, listing: r.listing, warn: r.warn, opts: r.opts, together: r.together, done: r.done, bought: r.bought,
    created_at: r.createdAt ? new Date(r.createdAt).toISOString() : null, buy_price: r.buyPrice, buy_currency: r.buyCurrency
  };
}

/* The number is retired for good, so a delete cannot be undone on the
 * server. It waits out the undo window here first, and only then goes. */
export function deleteRequestWithUndo(id, label) {
  ownRequest(id);
  store.hidden = Object.assign({}, store.hidden, { [id]: true });
  let undone = false;
  const unhide = () => { const h = Object.assign({}, store.hidden); delete h[id]; store.hidden = h; };
  store.toast(`Deleted ${label}`, {
    action: { label: 'Undo', run: () => { undone = true; unhide(); } }
  });
  setTimeout(async () => {
    if (undone) return;
    try {
      await must(supa.from('requests').delete().eq('id', id));
      store.mutate(m => { delete m.requests[id]; delete m.state[id]; });
    } catch (e) {
      store.toast(`Could not delete: ${e.message}`, { tone: 'bad' });
    }
    unhide();
  }, 5200);
}

/* Inbox alerts, yours only. Hidden at once, deleted for good once the undo
 * window is over, so they are gone on your other phones too. `all` also
 * takes the older ones the app does not keep (it holds the newest 100):
 * everything up to the newest id given. */
export function deleteAlertsWithUndo(ids, label, all = false) {
  const userId = me();
  ids = ids.map(Number).filter(Boolean);
  if (!ids.length) return;
  const set = (on) => {
    const h = Object.assign({}, store.hiddenAlerts);
    for (const id of ids) { if (on) h[id] = true; else delete h[id]; }
    store.hiddenAlerts = h;
  };
  set(true);
  let undone = false;
  store.toast(label, { action: { label: 'Undo', run: () => { undone = true; set(false); } } });
  setTimeout(async () => {
    if (undone) return;
    try {
      const top = Math.max(...ids);
      const q = supa.from('alerts').delete().eq('user_id', userId);
      await must(all ? q.lte('id', top) : q.in('id', ids));
      const gone = new Set(ids);
      store.mutate(m => { m.alerts = (m.alerts || []).filter(a => (all ? a.id > top : !gone.has(a.id))); });
    } catch (e) {
      store.toast(`Could not delete: ${e.message}`, { tone: 'bad' });
    }
    set(false);
  }, 5200);
}

export const setDone = (id, done) => updateRequest(id, { done });
export const setBought = (id, bought) => updateRequest(id, { bought });

export async function bumpQty(id, delta) {
  const r = ownRequest(id);
  const qty = Number(r.qty) + delta;
  if (qty < 1) return r;
  return updateRequest(id, { qty });
}

/* ---------------- settings ------------------------------------------ */

export async function saveSettings(changes) {
  const userId = me();
  const parts = SK.settings.splitChanges(changes);
  if (Object.keys(parts.device).length) store.saveDeviceSettings(deepMerge(store.deviceSettings, parts.device));
  if (Object.keys(parts.team).length) {
    /* a vgScore stored before × (1 + margin) is brought over first (core settings) */
    const data = deepMerge(SK.settings.teamUpgraded(store.mirror.team || {}), SK.settings.patchUpgraded(parts.team));
    const row = await must(supa.from('team_settings').update({ data }).eq('id', 1).select().maybeSingle());
    store.mutate(m => { m.team = (row && row.data) || data; });
  }
  if (Object.keys(parts.user).length) {
    const now = SK.settings.userPart((store.mirror.profiles[userId] || {}).settings || {});
    await patchProfile({ settings: deepMerge(now, parts.user) });
  }
}

async function patchProfile(body) {
  const userId = me();
  const row = await must(supa.from('profiles').update(body).eq('user_id', userId).select().maybeSingle());
  if (!row) throw new Error('Profile not found.');
  store.mutate(m => {
    m.profiles[userId] = { displayName: row.display_name || '', settings: row.settings || {}, snoozeUntil: row.snooze_until ? Date.parse(row.snooze_until) : 0 };
  });
}

export const setDisplayName = name => patchProfile({ display_name: String(name || '').trim() });

/* mute every alert for N minutes; 0 = unmute */
export function setSnooze(minutes) {
  const until = minutes > 0 ? Date.now() + minutes * 60000 : 0;
  return patchProfile({ snooze_until: until ? new Date(until).toISOString() : null });
}

/* archiving hides an event for you only */
export async function setArchived(key, archived) {
  const list = new Set(mySettings().archivedEvents);
  if (archived) list.add(key); else list.delete(key);
  await saveSettings({ archivedEvents: [...list] });
}

/* pinning keeps an event at the top of your Now list, for you only */
export async function setPinned(key, pinned) {
  const list = new Set(mySettings().pinnedEvents);
  if (pinned) list.add(key); else list.delete(key);
  await saveSettings({ pinnedEvents: [...list] });
}

/* ---------------- listings ------------------------------------------ */

/* Is it one of the team's prices? As schema.sql's team_prices view says:
 * viagogo's, or a StubHub listing a PC read on StubHub's My listings page
 * (docs/plans/stubhub.md phase 4, F8). One typed here is not: nobody reads
 * it again. */
const teamPriceOf = row => row.market !== 'stubhub' || !['', 'app'].includes(String(row.seen_by || ''));

export async function setListingBuy(id, price, currency) {
  const l = store.mirror.listings[String(id)];
  if (!l) throw new Error('That listing is not saved yet: read your viagogo listings page on a PC first.');
  if (l.userId !== me()) throw new Error('That listing belongs to someone else.');
  const n = Number(price);
  const body = {
    buy_price: Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null,
    buy_currency: SK.profit.CURRENCIES.includes(currency) ? currency : 'ALL'
  };
  const row = await must(supa.from('listings').update(body).eq('listing_id', l.id).select().maybeSingle());
  if (row) store.mutate(m => { m.listings[row.listing_id] = toListing(row); if (teamPriceOf(row)) m.teamPrices[row.listing_id] = toTeamPrice(row); });
}

/* ---------------- minimum profit ------------------------------------ */

/* Your minimum profit per ticket, in lek, on a request or a listing (the
 * extension's docs/plans/min-profit.md; its bg/events.js setMinProfit does
 * the same). Yours alone (min_profits, RLS). On a request with your listing
 * linked it is saved on both, as the buy price is; null or '' clears it and
 * x1.3 of the cost counts again. Locked once the whole listing is sold or
 * the event is over (M6). kind 'request' | 'listing'. */
export async function setMinProfit(kind, id, lek) {
  const m = store.mirror;
  const uid = me();
  const k = kind === 'listing' ? 'listing' : 'request';
  const key = String(id || '');
  const n = lek === null || lek === undefined || lek === '' ? null : Number(lek);
  if (n !== null && !(Number.isFinite(n) && n >= 0)) throw new Error('The minimum profit is lek per ticket: 0 or more.');
  let r = null, l = null;
  if (k === 'request') {
    r = ownRequest(key);
    const linked = r.listing ? m.listings[String(r.listing)] : null;
    l = linked && linked.userId === uid ? linked : null;
  } else {
    l = m.listings[key] || null;
    if (!l) throw new Error('That listing is not saved yet: read your viagogo listings page on a PC first.');
    if (l.userId !== uid) throw new Error('That listing belongs to someone else.');
    r = Object.values(m.requests).find(x => x.userId === uid && x.listing === l.id) || null;
  }
  const ev = m.events[r ? r.eventKey : (l && l.eventKey)] || null;
  const soldTickets = l ? Object.values(m.sales || {}).filter(s => s.userId === uid && s.listingId === l.id).reduce((t, s) => t + (Number(s.tickets) || 0), 0) : 0;
  const lock = SK.profit.minLocked({
    status: l ? l.status : '', left: l ? l.tickets : null, soldTickets,
    over: SK.stages.eventOver(ev, l ? l.when : '', Date.now())
  });
  if (lock.locked) throw new Error(lock.why === 'over' ? 'The event is over: the minimum profit is kept as it was.' : 'The whole listing is sold: the minimum profit is kept as it was.');
  const rows = [];
  if (l) rows.push({ kind: 'listing', ref: String(l.id) });
  if (r) rows.push({ kind: 'request', ref: String(r.id) });
  for (const x of rows) {
    if (n === null) {
      await must(supa.from('min_profits').delete().eq('kind', x.kind).eq('ref', x.ref));
      store.mutate(mm => { const all = mm.minProfits || {}; if (all[x.kind]) delete all[x.kind][x.ref]; });
    } else {
      const row = await must(supa.from('min_profits').upsert([{ kind: x.kind, ref: x.ref, lek: Math.round(n * 100) / 100 }], { onConflict: 'user_id,kind,ref' }).select().maybeSingle());
      store.mutate(mm => putMinProfit(mm, row || { kind: x.kind, ref: x.ref, lek: n }));
    }
  }
  return n === null ? null : Math.round(n * 100) / 100;
}

/* Your saved copy of one listing, gone: hidden at once, deleted once the
 * undo window is over. viagogo is not touched, so a listing still there
 * (active, pending, deactivated, expired) is saved again by the next read of
 * your listings page on a PC; a sold one stays gone. unlink: the request
 * that carries its ID, which then counts as not listed. */
export function deleteListingWithUndo(id, label, opts = {}) {
  const l = store.mirror.listings[String(id)];
  if (!l) throw new Error('That listing is no longer saved.');
  if (l.userId !== me()) throw new Error('That listing belongs to someone else.');
  const set = on => {
    const h = Object.assign({}, store.hiddenListings);
    if (on) h[l.id] = true; else delete h[l.id];
    store.hiddenListings = h;
  };
  set(true);
  let undone = false;
  store.toast(`Deleted ${label}`, { action: { label: 'Undo', run: () => { undone = true; set(false); } } });
  setTimeout(async () => {
    if (undone) return;
    try {
      if (opts.unlink) await updateRequest(opts.unlink, { listing: '' });
      await must(supa.from('listings').delete().eq('listing_id', l.id).eq('user_id', l.userId));
      store.mutate(m => { delete m.listings[l.id]; delete m.teamPrices[l.id]; });
    } catch (e) {
      store.toast(`Could not delete: ${e.message}`, { tone: 'bad' });
    }
    set(false);
  }, 5200);
}

/* What you changed on viagogo from your phone, saved before a PC reads it:
 * price (a ticket), tickets and status. viagogo stays the truth: the next
 * read of your listings page on a PC writes its own numbers over these.
 * The change goes into the listing's history as a PC read would put it,
 * and "You'll get" is scaled to the new price and tickets until viagogo
 * says the exact amount. -> { before, after } */
export async function editListing(id, fields) {
  const l = store.mirror.listings[String(id)];
  if (!l) throw new Error('That listing is not saved yet: read your viagogo listings page on a PC first.');
  if (l.userId !== me()) throw new Error('That listing belongs to someone else.');
  /* a StubHub listing is typed by hand and may have no price */
  const stubhub = l.market === 'stubhub';
  const price = Number(fields.price);
  if (!(price > 0) && !stubhub) throw new Error('Type a price above 0.');
  const tickets = U.clampInt(fields.tickets, l.tickets ?? 1, 0, 9999);
  const status = String(fields.status || l.status || '').trim();
  const next = { price: price > 0 ? Math.round(price * 100) / 100 : null, tickets, status };
  if (next.price === l.price && next.tickets === l.tickets && next.status === l.status) return { before: l, after: l };

  /* the fee as a share of the price stays what it was */
  const sold = (l.price || 0) * (l.tickets || 0);
  const payout = l.payout !== null && sold > 0 ? Math.round(l.payout * (next.price * next.tickets) / sold * 100) / 100 : l.payout;
  const history = (Array.isArray(l.history) ? l.history.slice() : []).concat([{ at: Date.now(), price: next.price, tickets: next.tickets, status: next.status, by: 'app' }]).slice(-30);
  const body = { price: next.price, tickets: next.tickets, status: next.status, payout, history };
  const row = await must(supa.from('listings').update(body).eq('listing_id', l.id).eq('user_id', l.userId).select().maybeSingle());
  if (!row) throw new Error('That listing is no longer saved.');
  const after = toListing(row);
  store.mutate(m => { m.listings[row.listing_id] = after; if (teamPriceOf(row)) m.teamPrices[row.listing_id] = toTeamPrice(row); });
  return { before: l, after };
}

/* ---------------- StubHub, by hand ----------------------------------
 * A StubHub listing and its sales can be typed here. Since phase 4
 * (docs/plans/stubhub.md) a PC also reads them on StubHub's My listings and
 * My sales pages, with the same IDs: a read takes over the typed one (its
 * tickets stay linked; Paid set here stays). Typing stays as the fallback.
 * A listing is "sh:<StubHub's listing number>", a sale "sh:<order number>"
 * (schema.sql holds both to it). A ticket on a StubHub listing can be on a
 * viagogo one at the same time: that is the point, and why the double-sale
 * alarm (core/ticketalerts.js takeOff) watches it until one of them sells. */

const SH = 'sh:';
const shNumber = v => String(v ?? '').trim().replace(/^sh:/i, '').replace(/\s+/g, '');
const shOk = n => /^[A-Za-z0-9-]{3,40}$/.test(n);
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
function shErr(e) {
  const msg = String((e && e.message) || e);
  if (/market/i.test(msg) && /does not exist|schema cache|could not find|column/i.test(msg)) return new Error('Run schema.sql again in Supabase: this database does not know StubHub yet.');
  if (/_market_id|_market_check/.test(msg)) return new Error('That number does not fit a StubHub listing or sale.');
  if (/duplicate key|already exists/i.test(msg)) return new Error('That number is saved already.');
  return ticketErr(e);
}
function ownListing(id) {
  const l = store.mirror.listings[String(id)];
  if (!l) throw new Error('That listing is no longer saved.');
  if (l.userId !== me()) throw new Error('That listing belongs to someone else.');
  return l;
}
function ownStubhubSale(id) {
  const s = (store.mirror.sales || {})[String(id)];
  if (!s) throw new Error('That sale is no longer saved.');
  if (s.userId !== me()) throw new Error('That sale belongs to someone else.');
  if (s.market !== 'stubhub') throw new Error('Only a StubHub sale is changed here: viagogo\'s are read on a PC.');
  return s;
}
/* a StubHub listing's count or status, changed here (its history notes it) */
async function patchStubhubListing(l, next) {
  const body = {};
  if ('tickets' in next) body.tickets = Math.max(0, Math.round(Number(next.tickets) || 0));
  if ('status' in next) body.status = String(next.status || '').trim() || l.status;
  body.history = (Array.isArray(l.history) ? l.history : []).concat([{
    at: Date.now(), price: l.price, tickets: body.tickets ?? l.tickets, status: body.status ?? l.status, by: 'app'
  }]).slice(-30);
  const row = await must(supa.from('listings').update(body).eq('listing_id', l.id).eq('user_id', l.userId).select().maybeSingle()).catch(e => { throw shErr(e); });
  if (row) store.mutate(m => { m.listings[row.listing_id] = toListing(row); if (teamPriceOf(row)) m.teamPrices[row.listing_id] = toTeamPrice(row); });
  return row ? toListing(row) : null;
}

/* A StubHub listing of these tickets (a lot's, ticked): StubHub's listing
 * number, and its price a ticket when you know it. It lists as many as it
 * takes; the event, section and row come from the lot. -> the listing */
export async function addStubhubListing({ number, ticketIds, price, currency, eventKey = null, vgEventId = '', title = '', when = '', section = '', row = '', sectorId = null } = {}) {
  const userId = me();
  const n = shNumber(number);
  if (!shOk(n)) throw new Error('Type StubHub\'s listing number.');
  const id = SH + n;
  if (store.mirror.listings[id]) throw new Error(`StubHub listing ${n} is saved already: put the tickets on it instead.`);
  const ids = [...new Set((ticketIds || []).map(String))];
  if (!ids.length) throw new Error('Tick the tickets that are on it.');
  for (const tid of ids) { const t = ticketFor(tid); if (t.saleId) throw new Error(`${ticketLabel(t)} is sold already.`); }
  const p = Number(price);
  const at = p > 0 ? round2(p) : null;
  const saved = await must(supa.from('listings').insert([{
    listing_id: id, user_id: userId, market: 'stubhub', status: 'Active', tickets: ids.length,
    event_key: eventKey || null, sector_id: eventKey && sectorId ? String(sectorId) : null, vg_event_id: String(vgEventId || ''),
    title: SK.util.to24h(String(title || '').slice(0, 200)), event_when: SK.util.to24h(String(when || '').slice(0, 80)),
    section: String(section || '').trim().slice(0, 60), row_label: String(row || '').trim().slice(0, 20),
    price: at, currency: SK.profit.CURRENCIES.includes(currency) ? currency : 'USD',
    seen_by: 'app', history: [{ at: Date.now(), price: at, tickets: ids.length, status: 'Active', by: 'app' }]
  }]).select().single()).catch(e => { throw shErr(e); });
  store.mutate(m => { m.listings[saved.listing_id] = toListing(saved); });
  try { await linkTickets(saved.listing_id, ids); }
  catch (e) { throw new Error(`StubHub listing ${n} is saved, but its tickets are not on it yet: ${e.message}`); }
  return store.mirror.listings[saved.listing_id];
}

/* Sold on StubHub: a sale of these tickets of a StubHub listing, StubHub's
 * order number its ID. The tickets are sold (the double-sale alarm then asks
 * for them off viagogo), and the listing lists that many fewer (none left:
 * Sold). What it paid, in which currency, and the day are optional. -> the sale */
export async function soldOnStubhub(listingId, { order, ticketIds, amount, currency, soldOn } = {}) {
  const userId = me();
  const l = ownListing(listingId);
  if (l.market !== 'stubhub') throw new Error('That is not a StubHub listing.');
  const n = shNumber(order);
  if (!shOk(n)) throw new Error('Type StubHub\'s order number.');
  const id = SH + n;
  if ((store.mirror.sales || {})[id]) throw new Error(`Order ${n} is saved already.`);
  const ids = [...new Set((ticketIds || []).map(String))];
  if (!ids.length) throw new Error('Tick the tickets it sold.');
  const tix = ids.map(ticketFor);
  for (const t of tix) if (t.saleId) throw new Error(`${ticketLabel(t)} is sold already.`);
  const a = Number(amount);
  const rows = [...new Set(tix.map(t => t.row).filter(Boolean))];
  const row = await must(supa.from('sales').insert([{
    sale_id: id, user_id: userId, market: 'stubhub', listing_id: l.id, event_key: l.eventKey || null, sector_id: l.sectorId || null,
    vg_event_id: l.vgEventId || '', title: SK.util.to24h(l.title || ''), event_when: SK.util.to24h(l.when || ''), section: l.section || '',
    row_label: rows.length === 1 ? rows[0] : l.row || '', seats: tix.map(t => t.seat).filter(Boolean).join(', ').slice(0, 80),
    tickets: ids.length, amount: a > 0 ? round2(a) : null,
    currency: SK.profit.CURRENCIES.includes(currency) ? currency : l.currency || 'USD',
    sold_on: DAY_RE.test(String(soldOn || '')) ? soldOn : new Date().toISOString().slice(0, 10),
    status: '', seen_by: 'app'
  }]).select().single()).catch(e => { throw shErr(e); });
  store.mutate(m => { (m.sales = m.sales || {})[row.sale_id] = toSale(row); });
  await setTicketSale(ids, row.sale_id);
  const left = Math.max(0, (Number(l.tickets) || 0) - ids.length);
  await patchStubhubListing(l, { tickets: left, status: left ? l.status : 'Sold' });
  /* shared tickets: every teammate in on them hears at once */
  if (tix.some(t => t.shareId)) await pushSharedSold().catch(e => console.warn('[seat-tracker] shared sale push:', e.message));
  return store.mirror.sales[row.sale_id];
}

/* A StubHub sale, filled in or corrected: amount, currency, sold on; paid:
 * StubHub's money came ('Complete', as viagogo says it). A read of My sales
 * writes StubHub's amount and date over these, never Paid. */
export async function editStubhubSale(id, fields = {}) {
  const s = ownStubhubSale(id);
  const body = {};
  if ('amount' in fields) { const a = Number(fields.amount); body.amount = a > 0 ? round2(a) : null; }
  if ('currency' in fields && SK.profit.CURRENCIES.includes(fields.currency)) body.currency = fields.currency;
  if ('soldOn' in fields && DAY_RE.test(String(fields.soldOn || ''))) body.sold_on = fields.soldOn;
  if ('paid' in fields) body.status = fields.paid ? 'Complete' : '';
  if (!Object.keys(body).length) return s;
  const row = await must(supa.from('sales').update(body).eq('sale_id', s.id).eq('user_id', s.userId).select().maybeSingle()).catch(e => { throw shErr(e); });
  if (!row) throw new Error('That sale is no longer saved.');
  const next = toSale(row);
  store.mutate(m => { m.sales[next.id] = next; });
  return next;
}

/* A StubHub sale typed by mistake: gone. Its tickets are unsold again, and
 * back on its listing's count (a listing it sold out is active again). */
export async function deleteStubhubSale(id) {
  const s = ownStubhubSale(id);
  const l = s.listingId ? store.mirror.listings[s.listingId] : null;
  await must(supa.from('sales').delete().eq('sale_id', s.id).eq('user_id', s.userId)).catch(e => { throw shErr(e); });
  store.mutate(m => {
    delete m.sales[s.id];
    for (const t of Object.values(m.tickets || {})) if (t.saleId === s.id) m.tickets[t.id] = Object.assign({}, t, { saleId: null });
    if (m.depositSales) m.depositSales = m.depositSales.filter(k => k.saleId !== s.id);
  });
  if (l && l.userId === s.userId) {
    await patchStubhubListing(l, { tickets: (Number(l.tickets) || 0) + (Number(s.tickets) || 0), status: /^sold/i.test(l.status) ? 'Active' : l.status });
  }
}

/* A StubHub listing you took down on StubHub: it ends here too (Deactivated),
 * so nothing on it can sell twice any more. */
export async function endStubhubListing(id) {
  const l = ownListing(id);
  if (l.market !== 'stubhub') throw new Error('That is not a StubHub listing.');
  return patchStubhubListing(l, { status: 'Deactivated' });
}

/* The double-sale alarm's Done: these tickets are off that listing on its
 * market, so they come off it here too, and the alarm stops for them. A
 * teammate's listing of shared tickets too (you called them, it is down). */
export async function takenOff(listingId, ticketIds) {
  const ids = [...new Set((ticketIds || []).map(String))];
  if (!ids.length) return 0;
  for (const id of ids) ticketFor(id);
  return dropLinks(listingId, ids);
}

/* ---------------- shared tickets ------------------------------------
 * Teammates who bought together. The buyer ticks tickets of a lot of theirs
 * and shares them: each one's share is a number of them, the buyer first.
 * The cost is split by those numbers and sold tickets go round the members
 * in that order (lib/shares.js). Until one of them sells, the share can
 * change or be undone; then it stays as it is. Each member lists the shared
 * tickets on their own accounts; whoever sells first, all must hear at once. */

function shareErr(e) {
  const msg = String((e && e.message) || e);
  if (/(save_share|drop_share|share_sell|share_reserve|share_unlink|share_sold_elsewhere|share_drop_elsewhere)/.test(msg) && /does not exist|schema cache|could not find/i.test(msg)) {
    return new Error('Run schema.sql again in Supabase: this database does not know shared tickets yet.');
  }
  if (/share_locked/.test(msg)) return new Error('A shared ticket has sold: the share stays as it is now.');
  if (/share_qty/.test(msg)) return new Error('The shares must add up to the tickets shared, 1 or more each.');
  if (/share_members/.test(msg)) return new Error('Share with teammates only, each once, you first.');
  if (/share_other/.test(msg)) return new Error('A ticket you ticked is in another share already.');
  if (/share_sold/.test(msg)) return new Error('A ticket you ticked is sold already.');
  if (/ticket_not_shared/.test(msg)) return new Error('That ticket is not one shared with you.');
  if (/share_entry/.test(msg)) return new Error('Only who recorded that sale, or the buyer, can undo it.');
  if (/not_member/.test(msg)) return new Error('Only the team shares tickets.');
  return ticketErr(e);
}

/* Share these tickets of a lot of yours. members: [{ user, qty }] (you are
 * put first), adding up to the tickets ticked; shareId: the share to change
 * (none: a new one). -> the share's id */
export async function saveShare(purchaseId, { shareId = null, ticketIds, members } = {}) {
  const userId = me();
  const m = store.mirror;
  const p = (m.purchases || {})[purchaseId];
  if (!p || p.userId !== userId) throw new Error('Only the buyer shares a lot.');
  const ids = [...new Set((ticketIds || []).map(String))];
  for (const id of ids) {
    const t = (m.tickets || {})[id];
    if (!t || t.purchaseId !== purchaseId) throw new Error('A ticket you ticked is not of this lot.');
    if (t.saleId) throw new Error(`${ticketLabel(t)} is sold already: share tickets before they sell.`);
    if (t.shareId && t.shareId !== shareId) throw new Error(`${ticketLabel(t)} is in another share already.`);
  }
  const team = new Set((m.members || []).map(x => x.userId).concat(Object.keys(m.profiles || {})));
  const list = [];
  for (const x of members || []) {
    const user = String((x && x.user) || '');
    const qty = Math.round(Number(x && x.qty));
    if (!user || list.some(y => y.user === user)) continue;
    if (!team.has(user)) throw new Error('Share with teammates only.');
    if (!(qty >= 1)) throw new Error('Each one\'s share is 1 ticket or more.');
    list.push({ user, qty });
  }
  const own = list.find(y => y.user === userId);
  if (!own) throw new Error('Keep at least 1 ticket for yourself: you bought them.');
  const ordered = [own, ...list.filter(y => y.user !== userId)];
  if (ordered.length < 2) throw new Error('Pick a teammate to share with.');
  const sum = ordered.reduce((n, y) => n + y.qty, 0);
  if (sum !== ids.length) throw new Error(`The shares add up to ${sum}, and ${U.plural(ids.length, 'ticket')} ${ids.length === 1 ? 'is' : 'are'} ticked.`);
  const id = shareId || U.newId('g');
  await must(supa.rpc('save_share', { p_share: id, p_purchase: purchaseId, p_tickets: ids, p_members: ordered })).catch(e => { throw shareErr(e); });
  store.mutate(mm => {
    const before = (mm.shares || {})[id];
    (mm.shares = mm.shares || {})[id] = toShare({ id, user_id: userId, purchase_id: purchaseId, members: ordered, created_at: before ? new Date(before.createdAt).toISOString() : new Date().toISOString() });
    for (const t of Object.values(mm.tickets || {})) {
      if (t.shareId === id && !ids.includes(t.id)) mm.tickets[t.id] = Object.assign({}, t, { shareId: null });
      else if (ids.includes(t.id) && t.shareId !== id) mm.tickets[t.id] = Object.assign({}, t, { shareId: id });
    }
  });
  return id;
}

/* The buyer stops sharing (before any of it sold): the tickets are theirs
 * alone again, off the teammates' listings. */
export async function dropShare(shareId) {
  const sh = ((store.mirror && store.mirror.shares) || {})[shareId];
  if (!sh) throw new Error('That share is gone already.');
  if (sh.userId !== me()) throw new Error('Only the buyer stops sharing.');
  await must(supa.rpc('drop_share', { p_share: shareId })).catch(e => { throw shareErr(e); });
  store.mutate(mm => {
    const ids = Object.values(mm.tickets || {}).filter(t => t.shareId === shareId).map(t => t.id);
    delete mm.shares[shareId];
    for (const id of ids) mm.tickets[id] = Object.assign({}, mm.tickets[id], { shareId: null });
    mm.sharedLinks = (mm.sharedLinks || []).filter(k => !ids.includes(k.ticketId));
  });
}

/* Shared tickets of a teammate's lot sold outside viagogo (cash, a friend),
 * by you: the money is with you. Recorded on their lot, as they record
 * their own (the database's share_sold_elsewhere). -> the entry */
export async function sellSharedElsewhere(purchaseId, { ticketIds, price, currency, lek, on, where, seats } = {}) {
  const ids = [...new Set((ticketIds || []).map(String))];
  if (!ids.length) throw new Error('Tick the tickets that sold.');
  for (const id of ids) { const t = ticketFor(id); if (t.saleId) throw new Error(`${ticketLabel(t)} is sold already.`); }
  const n = Number(price), l = Number(lek);
  const text = (x, k) => String(x === null || x === undefined ? '' : x).trim().slice(0, k);
  const entry = {
    id: U.newId('o'), qty: ids.length, price: n > 0 ? round2(n) : null,
    currency: SK.profit.CURRENCIES.includes(currency) ? currency : 'ALL',
    ...(l > 0 ? { lek: round2(l), lekAuto: false } : {}),
    on: DATE.test(on || '') ? on : new Date().toISOString().slice(0, 10), where: text(where, 60), seats: text(seats, 80), tickets: ids
  };
  const saved = await must(supa.rpc('share_sold_elsewhere', { p_purchase: purchaseId, p_entry: entry })).catch(e => { throw shareErr(e); });
  store.mutate(mm => {
    const p = (mm.sharedLots || {})[purchaseId];
    if (p) mm.sharedLots[purchaseId] = Object.assign({}, p, { assigned: Object.assign({}, p.assigned, { other: (p.assigned.other || []).concat([saved]) }) });
  });
  await pushSharedSold().catch(e => console.warn('[seat-tracker] shared sale push:', e.message));
  return saved;
}

/* such a sale undone, by whoever recorded it (or the buyer) */
export async function unsellSharedElsewhere(purchaseId, entryId) {
  await must(supa.rpc('share_drop_elsewhere', { p_purchase: purchaseId, p_id: String(entryId) })).catch(e => { throw shareErr(e); });
  store.mutate(mm => {
    for (const k of ['purchases', 'sharedLots']) {
      const p = (mm[k] || {})[purchaseId];
      if (p) mm[k][purchaseId] = Object.assign({}, p, { assigned: Object.assign({}, p.assigned, { other: (p.assigned.other || []).filter(x => x.id !== String(entryId)) }) });
    }
  });
}

/* an alert claimed once, whoever finds it first (a PC claims the same):
 * true when this claim is the first */
async function claimOnce(uid, key) {
  const rows = await must(supa.from('handled_commands').upsert([{ id: 'once:' + uid + ':' + key, user_id: uid }], { onConflict: 'id', ignoreDuplicates: true }).select());
  return (rows || []).length > 0;
}

/* A SHARED TICKET SOLD, here: every member of its share hears at once, at
 * the top priority, through mute and quiet hours (it is locked, like the
 * double-sale alarm), one push per sale each, worded for them
 * (core/ticketalerts.js sharedSold), and a row in their alerts (their PCs
 * and Inbox). Each is claimed first, as a PC claims it, so it goes once
 * whoever gets there first. -> how many pushes went */
export async function pushSharedSold() {
  const m = store.mirror;
  if (!m || !store.user || store.demo) return 0;
  const T = SK.ticketAlerts;
  const def = SK.settings.notifyType('sharedSold') || { tags: ['rotating_light'] };
  const now = Date.now();
  let sent = 0;
  for (const a of T.sharedSold(ticketsX(m, me(), now))) {
    for (const uid of T.usersOf(a.share)) {
      try {
        if (!m.profiles[uid]) continue;
        const it = T.sharedSold(ticketsX(m, uid, now)).find(x => x.key === a.key) || a;
        if (!(await claimOnce(uid, a.key))) continue;
        const msg = T.message('sharedSold', [it]);
        await must(supa.from('alerts').insert([{
          user_id: uid, event_key: m.events[it.group] ? it.group : null, request_id: null, type: 'sharedSold',
          title: SK.util.to24h(msg.title), message: SK.util.to24h(msg.message), click: msg.click || null, data: { buttons: [] }, created_by: 'app'
        }])).catch(() => {});
        const cfg = settingsFor(m, uid, {});
        const push = await publish(cfg, { title: msg.title, message: msg.message, priority: 5, tags: def.tags, click: msg.click });
        if (push.ok) sent++;
      } catch (e) {
        console.warn('[seat-tracker] shared sale push:', e.message);
      }
    }
  }
  return sent;
}

/* ---------------- phone (ntfy) -------------------------------------- */

async function publish(cfg, msg) {
  if (!cfg.phoneTopic) return { ok: false, reason: 'no ntfy topic set' };
  const bodies = U.splitMessage(msg.message || '', U.NTFY_LIMIT);
  const titles = U.titleParts(msg.title, bodies.length);
  let ok = true, reason = '';
  for (let i = 0; i < bodies.length; i++) {
    const body = { topic: cfg.phoneTopic, title: titles[i], message: bodies[i], priority: msg.priority || 3 };
    if (msg.tags && msg.tags.length) body.tags = msg.tags;
    if (typeof msg.click === 'string' && /^https?:\/\//i.test(msg.click)) body.click = msg.click;
    try {
      const res = await fetch(cfg.ntfyServer + '/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!res.ok) { ok = false; reason = `ntfy HTTP ${res.status}`; }
    } catch (e) {
      ok = false; reason = String(e.message || e);
    }
    if (i < bodies.length - 1) await U.sleep(300);
  }
  return { ok, reason };
}

export async function testPhone() {
  const cfg = mySettings();
  if (!cfg.phoneTopic) throw new Error('Set your ntfy topic first.');
  const res = await publish(cfg, { title: 'Seat Tracker', message: 'Test from the Seat Tracker app. Phone alerts work.', priority: 3, tags: ['white_check_mark'] });
  if (!res.ok) throw new Error(`The test did not go out: ${res.reason}`);
}

/* A message to teammates: an alert row each (their PCs show it, and the
 * app's inbox lists it) and a push to their ntfy topic, following their
 * own switches, mute and quiet hours, as the extension does. */
export async function messageTeam({ text, to, eventKey, section }) {
  const fromId = me();
  const m = store.mirror;
  const from = (m.profiles[fromId] || {}).displayName || 'A teammate';
  const body = String(text || '').trim().slice(0, 500);
  if (!body) throw new Error('Nothing to send.');
  const everyone = m.members.length ? m.members.map(x => x.userId) : Object.keys(m.profiles);
  const targets = (to && to.length ? to : everyone).filter(uid => uid && uid !== fromId);
  if (!targets.length) throw new Error('There is nobody else on the team to tell.');
  const ev = eventKey ? m.events[eventKey] : null;
  /* as the extension words it: the event's own name, the section in the title, no ids */
  const where = ev ? SK.util.eventInfo(ev).name || ev.title || ev.key : '';
  const message = [where, body].filter(Boolean).join('\n');
  const def = SK.settings.notifyType('teamNote');
  const click = ev ? eventUrlOf(ev) : undefined;
  const sent = [];
  for (const userId of targets) {
    const profile = m.profiles[userId];
    const name = (profile || {}).displayName || 'someone';
    if (!profile) { sent.push({ name, skipped: 'no such user' }); continue; }
    if (profile.snoozeUntil > Date.now()) { sent.push({ name, skipped: 'muted' }); continue; }
    const cfg = settingsFor(m, userId, {});
    const route = cfg.notify.teamNote || {};
    /* the section by its short name, as the extension's push (sector-short-names.md) */
    const title = `${from} says${section ? ' · ' + (SK.layouts.display(String(section)).text || section) : ''}`;
    if (route.desktop) {
      await must(supa.from('alerts').insert([{
        user_id: userId, event_key: eventKey || null, request_id: null, type: 'teamNote',
        title, message, click: click || null, data: { buttons: [] }, created_by: 'app'
      }])).catch(() => {});
    }
    const quiet = cfg.quiet.enabled && U.inDailyWindow(new Date(), cfg.quiet.from, cfg.quiet.to);
    let push = { ok: false, reason: 'switched off' };
    if (route.phone && cfg.phoneTopic && !quiet) push = await publish(cfg, { title, message, priority: def.priority, tags: def.tags, click });
    else if (quiet) push = { ok: false, reason: 'quiet hours' };
    sent.push({ name, ok: push.ok, skipped: push.ok ? null : push.reason });
  }
  return sent;
}

/* ---------------- selling for someone else ---------------------------
 * (the extension's docs/plans/selling-for-others.md, SK.whose) A lot, a
 * ticket, a listing or a sale of yours can be a teammate's or someone's
 * outside the team: its money leaves your statistics, and a teammate's
 * part counts in theirs. The most specific mark wins: a ticket's, else its
 * lot's; a listing's or a sale's covers only what no lot is behind. The
 * database refuses a mark on a shared ticket or lot, for someone not on
 * the team, and any change once a handover covers its money (for_*). */

function whoseErr(e) {
  const msg = String((e && e.message) || e);
  if (/(for_user|for_name|save_handover|drop_handover|handover)/.test(msg) && /does not exist|schema cache|could not find/i.test(msg)) {
    return new Error('Run schema.sql again in Supabase: this database does not know selling for someone yet.');
  }
  if (/for_shared/.test(msg)) return new Error('A shared ticket or lot cannot be marked: the share splits it its own way.');
  if (/for_not_member/.test(msg)) return new Error('That teammate is not on the team any more.');
  if (/for_self/.test(msg)) return new Error('It is yours already.');
  if (/for_locked/.test(msg)) return new Error('Its money is in a handover: delete that handover first to change whose it is.');
  if (/for_one/.test(msg)) return new Error('A teammate or a name, not both.');
  if (/for_name/.test(msg)) return new Error(`A name is ${SK.whose.NAME_MAX} characters at most.`);
  if (/handover_twice/.test(msg)) return new Error('Some of that money is in another handover already.');
  if (/handover_amount/.test(msg)) return new Error('The amount and the fee are 0 or more.');
  if (/handover_to/.test(msg)) return new Error('Hand it over to a teammate, or to someone by name (not to the seller).');
  if (/handover_not_yours|handover_from/.test(msg)) return new Error('Only the seller, or the teammate it went to, records a handover.');
  if (/handover_item/.test(msg)) return new Error('A sale ticked is not money held for them.');
  if (/handover_id/.test(msg)) return new Error('That handover is gone.');
  if (/not_member/.test(msg)) return new Error('Only the team sells for each other.');
  return e instanceof Error ? e : new Error(msg);
}

/* a team message to the one it concerns: what and which event, never an
 * amount or a price (D7); a message that cannot go never undoes the change */
async function tellAbout(userId, text, eventKey) {
  if (!userId || userId === me()) return null;
  try { return await messageTeam({ text, to: [userId], eventKey: eventKey || null }); } catch (e) { return null; }
}

const WHOSE_KINDS = {
  lot: { table: 'purchases', idCol: 'id', field: 'purchases', to: toPurchase },
  ticket: { table: 'tickets', idCol: 'id', field: 'tickets', to: toTicket },
  listing: { table: 'listings', idCol: 'listing_id', field: 'listings', to: toListing },
  sale: { table: 'sales', idCol: 'sale_id', field: 'sales', to: toSale }
};

/* Mark rows of yours (kind: lot | ticket | listing | sale) as whose they
 * are. who: null (yours), { user } (a teammate), { name } (someone outside
 * the team); on a ticket, 'mine' says it is yours whatever its lot's mark.
 * tell: a teammate hears it (the event and how many tickets, no amounts).
 * -> how many rows were marked */
export async function setWhose({ kind, ids, who = null, tell = true } = {}) {
  const userId = me();
  const k = WHOSE_KINDS[kind];
  if (!k) throw new Error('Mark a lot, a ticket, a listing or a sale.');
  const m = store.mirror;
  const rows = [...new Set((ids || []).map(String))].map(id => (m[k.field] || {})[id]).filter(Boolean);
  if (!rows.length) throw new Error('Nothing to mark: it is gone.');
  if (rows.some(r => r.userId !== userId)) throw new Error('Only its owner says whose it is.');
  if (who === 'mine' && kind !== 'ticket') who = null;
  if (who && who !== 'mine' && who.user && String(who.user) === userId) who = kind === 'ticket' ? 'mine' : null;
  if (who && who !== 'mine' && who.user) {
    const team = new Set((m.members || []).map(x => x.userId).concat(Object.keys(m.profiles || {})));
    if (!team.has(String(who.user))) throw new Error('That teammate is not on the team any more.');
  }
  if (who && who !== 'mine' && !who.user && !SK.whose.cleanName(who.name)) throw new Error('Type the name of who it is for.');
  if (kind === 'ticket' && rows.some(t => t.shareId)) throw new Error('A shared ticket cannot be marked: the share splits it its own way.');
  if (kind === 'lot' && rows.some(p => Object.values(m.shares || {}).some(sh => sh.purchaseId === p.id))) {
    throw new Error('A shared lot cannot be marked: the share splits it its own way.');
  }
  const f = SK.whose.fieldsOf(who, userId);
  const saved = await must(supa.from(k.table).update({ for_user: f.forUser, for_name: f.forName })
    .in(k.idCol, rows.map(r => r.id)).eq('user_id', userId).select()).catch(e => { throw whoseErr(e); });
  store.mutate(mm => { for (const r of saved || []) (mm[k.field] = mm[k.field] || {})[r[k.idCol]] = k.to(r); });
  /* the teammate hears it: which event, how many tickets */
  if (tell && who && who !== 'mine' && who.user) {
    const lotOf = t => (m.purchases || {})[t.purchaseId] || {};
    const n = kind === 'lot' ? rows.reduce((x, p) => x + (Object.values(m.tickets || {}).filter(t => t.purchaseId === p.id).length || Number(p.qty) || 0), 0)
      : kind === 'ticket' ? rows.length : rows.reduce((x, r) => x + (Number(r.tickets) || 0), 0);
    const eventKey = kind === 'ticket' ? lotOf(rows[0]).eventKey : rows[0].eventKey;
    const what = kind === 'listing' ? 'listing' : kind === 'sale' ? 'sale' : 'tickets';
    await tellAbout(String(who.user), `I am selling ${n ? U.plural(n, 'ticket') : 'a ' + what} for you: ${n === 1 ? 'it shows' : 'they show'} in your app, held by me.`, eventKey);
  }
  return (saved || []).length;
}

/* Money passed on (2.5): to a teammate or someone by name (to: { user } |
 * { name }), the lek handed over, a fee you keep (bank or transfer costs),
 * the day, notes and the items it covers (refs: 's:<sale id>' or
 * 'o:<lot id>:<entry id>', with each one's lek). The seller records it, or
 * the teammate it went to ("Ana gave me the money": from = the seller).
 * id: the handover to change. -> its id */
export async function saveHandover({ id = null, from = null, to, givenOn, amountAll, feeAll = 0, notes = '', refs, lek = {} } = {}) {
  const userId = me();
  const toUser = to && to.user ? String(to.user) : null;
  const toName = toUser ? '' : SK.whose.cleanName(to && to.name);
  if (!toUser && !toName) throw new Error('Hand it over to a teammate, or type their name.');
  const seller = from ? String(from) : userId;
  if (seller !== userId && toUser !== userId) throw new Error('Only the seller, or the teammate it went to, records a handover.');
  const amount = Number(amountAll), fee = Number(feeAll || 0);
  if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(fee) || fee < 0) throw new Error('The amount and the fee are 0 or more.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(givenOn || ''))) throw new Error('Pick the day it was handed over.');
  const list = [...new Set((refs || []).map(String).filter(Boolean))];
  if (!list.length) throw new Error('Tick the sales it covers.');
  const hid = id || U.newId('h');
  const kept = Object.fromEntries(list.filter(r => Number.isFinite(Number(lek[r])) && lek[r] !== null && lek[r] !== '').map(r => [r, round2(Number(lek[r]))]));
  const fields = { from: seller, to_user: toUser, to_name: toName, given_on: givenOn, amount_all: round2(amount), fee_all: round2(fee),
    notes: String(notes || '').trim().slice(0, 200), lek: kept };
  await must(supa.rpc('save_handover', { p_id: hid, p_fields: fields, p_refs: list })).catch(e => { throw whoseErr(e); });
  const toKey = SK.whose.keyOf(toUser ? { user: toUser } : { name: toName });
  store.mutate(mm => {
    const before = (mm.handovers || {})[hid];
    (mm.handovers = mm.handovers || {})[hid] = toHandover({ id: hid, user_id: seller, to_user: toUser, to_name: toName, given_on: givenOn,
      amount_all: fields.amount_all, fee_all: fields.fee_all, notes: fields.notes, created_by: before ? before.createdBy : userId,
      created_at: before ? new Date(before.createdAt).toISOString() : new Date().toISOString() });
    mm.handoverItems = (mm.handoverItems || []).filter(i => i.handoverId !== hid)
      .concat(list.map(ref => toHandoverItem({ handover_id: hid, user_id: seller, ref, to_key: toKey, lek: ref in kept ? kept[ref] : null })));
  });
  /* the other side hears it: handed over, never how much */
  if (!id) await tellAbout(seller === userId ? toUser : seller, seller === userId ? 'I handed over the money of the tickets I sold for you: see Money in the app.'
    : 'I noted that you handed over the money of the tickets you sold for me.', null);
  return hid;
}

/* a handover deleted (by the seller or the teammate it went to): its items are owed again */
export async function dropHandover(id) {
  const h = ((store.mirror && store.mirror.handovers) || {})[id];
  if (!h) throw new Error('That handover is gone already.');
  const userId = me();
  if (h.userId !== userId && h.toUser !== userId) throw new Error('Only the seller, or the teammate it went to, deletes it.');
  await must(supa.rpc('drop_handover', { p_id: id })).catch(e => { throw whoseErr(e); });
  store.mutate(mm => {
    if (mm.handovers) delete mm.handovers[id];
    mm.handoverItems = (mm.handoverItems || []).filter(i => i.handoverId !== id);
  });
}

/* ---------------- transfer (selling for others, phase 2) -------------
 * A lot of yours, or some of its tickets, handed to a teammate for good
 * (lib/transfers.js). You offer it; they accept it with one of their own
 * buying accounts (the database moves the lot, or makes a new one for the
 * part: accept_transfer) or decline it; you can take it back while it
 * waits. Its PDFs follow: the new owner's app moves each into their own
 * folder (moveStrayPdfs). Written only through the database's
 * offer_transfer, cancel_transfer, decline_transfer and accept_transfer.
 * The messages name the event and how many tickets, never an amount (D7). */

function transferErr(e) {
  const msg = String((e && e.message) || e);
  if (/(offer_transfer|cancel_transfer|decline_transfer|accept_transfer|transfer_offers|transfers)/.test(msg) && /does not exist|schema cache|could not find/i.test(msg)) {
    return new Error('Run schema.sql again in Supabase: this database does not know transfers yet.');
  }
  if (/transfer_frozen/.test(msg)) return new Error('A frozen lot stays counted: it cannot be handed over.');
  if (/transfer_shared/.test(msg)) return new Error('A shared lot cannot be handed over: the share splits it its own way.');
  if (/transfer_busy/.test(msg)) return new Error('Some of those tickets are listed or sold now: hand over fewer.');
  if (/transfer_listed/.test(msg)) return new Error('A ticket picked is on a listing that is up: take it off first (or sell it for them instead).');
  if (/transfer_sold/.test(msg)) return new Error('A ticket picked is sold, reserved or shared now: only free tickets are handed over.');
  if (/transfer_tickets|transfer_qty/.test(msg)) return new Error('That lot has changed since: open it again.');
  if (/transfer_waiting/.test(msg)) return new Error('This lot has an offer waiting already: take that back first.');
  if (/transfer_to/.test(msg)) return new Error('Hand it to a teammate who is on the team.');
  if (/transfer_account/.test(msg)) return new Error('Pick one of your own buying accounts.');
  if (/transfer_serial/.test(msg)) {
    const no = /numbered (.+?) already/.exec(msg);
    return new Error(`You have a ticket numbered ${no ? no[1] : 'the same'} already: one of the two is wrong, so it was not taken.`);
  }
  if (/transfer_lot/.test(msg)) return new Error('The new lot could not be made: try again.');
  if (/transfer_not_yours/.test(msg)) return new Error('Only its owner hands a lot over.');
  if (/transfer_gone/.test(msg)) return new Error('That offer is gone: taken back, or the lot was deleted.');
  if (/not_member/.test(msg)) return new Error('Only the team hands tickets over.');
  return e instanceof Error ? e : new Error(msg);
}

/* the offers, fresh: yours and the ones to you (transfer_offers) */
async function refreshTransfers() {
  const rows = await must(supa.from('transfer_offers').select('*'));
  store.mutate(mm => { mm.transfers = Object.fromEntries((rows || []).map(r => [String(r.id), toTransfer(r)])); });
}

/* the event, as a message names it: the event the team knows, or the lot's own title */
const offerWhere = x => (!x.eventKey && x.eventTitle ? ` (${x.eventTitle})` : '');

/* Offer a lot of yours to a teammate (to: their user id): ticketIds, the
 * tickets it hands over (a lot of tickets); qty, how many (a lot with no
 * tickets). An offer already waiting on the lot is changed. -> its id */
export async function offerTransfer({ lotId, to, ticketIds = [], qty = null } = {}) {
  const userId = me();
  const m = store.mirror;
  const can = transferable(m, lotId, userId);
  if (!can.ok) throw new Error(can.why);
  const toUser = String(to || '');
  if (!toUser) throw new Error('Pick the teammate it goes to.');
  if (toUser === userId) throw new Error('It is yours already.');
  const team = new Set((m.members || []).map(x => x.userId));
  if (team.size && !team.has(toUser)) throw new Error('That teammate is not on the team any more.');
  let pick = [], n;
  if (can.counted) {
    n = Math.round(Number(qty));
    if (!(n >= 1 && n <= can.free)) throw new Error(`Hand over 1 to ${can.free} of its tickets: the rest are listed or sold.`);
  } else {
    const free = new Set(can.rows.filter(r => !r.busy).map(r => r.ticket.id));
    pick = [...new Set((ticketIds || []).map(String).filter(Boolean))];
    if (!pick.length) throw new Error('Tick the tickets it hands over.');
    if (pick.some(id => !free.has(id))) throw new Error('Only free tickets are handed over: not sold, reserved, shared or listed.');
    n = pick.length;
  }
  const before = offerOn(m, lotId);
  const id = before ? before.id : U.newId('x');
  await must(supa.rpc('offer_transfer', { p_id: id, p_purchase: lotId, p_to: toUser, p_tickets: pick, p_qty: can.counted ? n : null }))
    .catch(e => { throw transferErr(e); });
  await refreshTransfers().catch(() => {});
  /* they hear it once: a changed offer to the same teammate is no news */
  if (!before || before.toUser !== toUser) {
    await tellAbout(toUser, `I am handing you ${U.plural(n, 'ticket')}${offerWhere(can.lot)}: accept ${n === 1 ? 'it' : 'them'} in the app's Inbox, with one of your buying accounts.`, can.lot.eventKey);
  }
  return id;
}

/* your offer taken back while it waits (no message: it never reached them as anything but an offer) */
export async function cancelTransfer(id) {
  const o = ((store.mirror && store.mirror.transfers) || {})[id];
  if (!o) throw new Error('That offer is gone already.');
  if (o.userId !== me()) throw new Error('Only who made the offer takes it back.');
  await must(supa.rpc('cancel_transfer', { p_id: id })).catch(e => { throw transferErr(e); });
  store.mutate(mm => { if (mm.transfers) delete mm.transfers[id]; });
}

/* an offer to you declined: the lot stays theirs */
export async function declineTransfer(id) {
  const o = ((store.mirror && store.mirror.transfers) || {})[id];
  if (!o) throw new Error('That offer is gone already.');
  if (o.toUser !== me()) throw new Error('That offer is not to you.');
  await must(supa.rpc('decline_transfer', { p_id: id })).catch(e => { throw transferErr(e); });
  store.mutate(mm => { if (mm.transfers) delete mm.transfers[id]; });
  await tellAbout(o.userId, `I declined the ${U.plural(o.tickets, 'ticket')} you offered me${offerWhere(o)}: ${o.tickets === 1 ? 'it stays' : 'they stay'} yours.`, o.eventKey);
}

/* An offer to you accepted, with one of your buying accounts: the lot (or a
 * new one for the part) is yours, with its tickets, its share of the cost
 * and the order number; their notes stay with them. Its PDFs then move into
 * your folder. -> the lot's id */
export async function acceptTransfer(id, accountId) {
  const userId = me();
  const m = store.mirror;
  const o = (m.transfers || {})[id];
  if (!o) throw new Error('That offer is gone: taken back, or the lot was deleted.');
  if (o.toUser !== userId) throw new Error('That offer is not to you.');
  const acc = (m.accounts || {})[accountId];
  if (!acc || acc.userId !== userId) throw new Error('Pick one of your own buying accounts.');
  const lotId = await must(supa.rpc('accept_transfer', { p_id: id, p_account: accountId, p_new_lot: U.newId('p') }))
    .catch(e => { throw transferErr(e); });
  const [lot, tickets] = await Promise.all([
    must(supa.from('purchases').select('*').eq('id', lotId).single()),
    must(supa.from('tickets').select('*').eq('purchase_id', lotId))
  ]);
  store.mutate(mm => {
    if (mm.transfers) delete mm.transfers[id];
    (mm.purchases = mm.purchases || {})[lot.id] = toPurchase(lot);
    for (const r of tickets || []) (mm.tickets = mm.tickets || {})[r.id] = toTicket(r);
  });
  await moveStrayPdfs().catch(() => 0);
  await tellAbout(o.userId, `I accepted the ${U.plural(o.tickets, 'ticket')} you handed me${offerWhere(o)}: ${o.tickets === 1 ? 'it is' : 'they are'} mine now.`, o.eventKey);
  await store.syncNow().catch(() => {});
  return String(lotId);
}

/* ---------------- events and venues ----------------------------------
 * As the extension's bg/events.js. An event made with New event has no
 * ticket site: never scanned, never requested; lots, listings, sales and
 * the price list work on it like on any event. */

const E = SK.events;
/* the database's refusals (link_taken, slot_taken, bad_venue…) in words */
const said = e => {
  if (e && e.network) throw e;
  const err = new Error(E.readable(e && e.message));
  err.code = e && e.code;
  throw err;
};
const problems = res => new Error(res.errors.join(' '));
/* a database before event pictures (2026-12-23) has no image_url: said so */
const noImageColumn = e => /image_url/i.test((e && e.message) || '') && /column|schema cache|PGRST204/i.test(((e && e.message) || '') + ' ' + ((e && e.code) || ''));
const saidImage = e => {
  if (noImageColumn(e)) throw new Error('Event pictures need supabase/schema.sql run again in Supabase.');
  return said(e);
};
/* what the form sends, as SK.events.check takes it */
function eventFields(fields, site) {
  const f = Object.assign({}, fields || {}, { site: site || null });
  if (!Array.isArray(f.links)) f.links = E.formLinks(f);
  return f;
}
/* a saved event row into the mirror; -> the event with its venue and sections */
function putEvent(row) {
  const ev = toEvent(row);
  store.mutate(m => { m.events[ev.key] = ev; });
  return store.mirror.events[ev.key];
}

/* Passed / Undo passed (docs/plans/listing-score.md 7), as the extension's
 * bg/events.js setStagePin: the team's pin on a hand-made event, over what
 * the whole team sees of it (Listed or Under review); it stops counting once
 * that changes. Not on a tracked event. -> the event */
export async function setStagePin(eventKey, passed) {
  me();
  const m = store.mirror;
  const ev = (m.events || {})[eventKey];
  if (!ev) throw new Error('That event no longer exists.');
  const E = SK.events;
  const row = E.pinRow(ev, { listed: E.listedOf(ev, Object.values(m.teamPrices || {})) }, !!passed);
  const saved = await must(supa.from('events').update(row).eq('key', eventKey).select().maybeSingle()).catch(said);
  if (!saved) throw new Error('That event no longer exists.');
  return putEvent(saved);
}

/* Phase 2 (plan 2.7), as the extension's bg/events.js: before an event gets
 * a viagogo event it did not have, Save asks what already carries it
 * elsewhere (link_event_items, a dry run with the form's viagogo numbers).
 * Anything there and not confirmed: nothing is written, the answer is
 * { confirm: counts, text } and the form asks. Confirmed ("Link and save"):
 * written, then everything moved onto the event in one step, and synced.
 * opts.purchases: your own lots to move too (a group with only a typed
 * title). A database before phase 2 has no link_event_items: nothing is
 * asked and nothing moves. */
const noLinkFn = e => /link_event_items|PGRST202|Could not find the function/i.test((e && e.message) || '');
async function linkItems(key, apply, purchases, ids) {
  const args = { p_key: key, p_apply: !!apply, p_purchases: purchases || [] };
  if (ids) args.p_ids = ids;
  try {
    return await must(supa.rpc('link_event_items', args));
  } catch (e) {
    if (e && e.network) throw e;
    if (noLinkFn(e)) return null;
    return said(e);
  }
}
async function wouldMove(key, ids, purchases) {
  if (!ids.length && !purchases.length) return null;
  const counts = await linkItems(key, false, purchases, ids);
  return counts && counts.total > 0 ? counts : null;
}
async function moveOnto(key, purchases) {
  const moved = await linkItems(key, true, purchases);
  if (moved && moved.total > 0) await store.syncNow().catch(() => {});
  return moved;
}
const purchaseIds = opts => ((opts && opts.purchases) || []).map(String).filter(Boolean).slice(0, 500);

/* New event. fields as SK.events.formOf gives them; opts: { confirmed, purchases }.
 * -> { event, warnings, moved } | { confirm, text } */
export async function createEvent(fields, opts = {}) {
  const userId = me();
  await store.syncNow();     // checked against the newest; the database checks again
  const m = store.mirror;
  const f = eventFields(fields, null);
  const res = E.check(f, { events: m.events, venues: m.venues, now: Date.now() });
  if (res.errors.length) throw problems(res);
  const key = E.newKey();
  const purchases = purchaseIds(opts);
  if (!opts.confirmed) {
    const counts = await wouldMove(key, E.vgIdsOf({ links: res.links }), purchases);
    if (counts) return { confirm: counts, text: E.linkText(counts, { title: res.title }) };
  }
  const venue = (m.venues || {})[f.venueId] || null;
  const date = E.dateText({ startsOn: f.startsOn, startsTime: f.startsTime });
  const row = Object.assign({
    key, site: null, site_id: null, title: res.title, date, sectors: [], cats: {},
    extra: { info: U.splitEventTitle(res.title, { date, venue: venue ? venue.name : '' }) }, created_by: userId
  }, E.eventRow({
    venueId: f.venueId, kind: f.kind, details: res.details, titleAuto: !!f.titleAuto, startsOn: f.startsOn,
    startsTime: f.startsTime || '', status: res.status, links: res.links, ticketUrl: res.ticketUrl,
    faceCurrency: res.faceCurrency, notes: f.notes || '',
    /* sent only when there is one: a database before pictures still makes events */
    ...(res.imageUrl ? { imageUrl: res.imageUrl } : {})
  }));
  const saved = await must(supa.from('events').insert([row]).select().single()).catch(saidImage);
  const event = putEvent(saved);
  const moved = opts.confirmed ? await moveOnto(key, purchases) : null;
  return { event: moved && moved.total ? store.mirror.events[key] || event : event, warnings: res.warnings, moved };
}

/* Edit event (both kinds): a ticket-site event keeps the site's title, date
 * and sectors (viagogo guessing and the phone commands read them); the rest
 * is anyone's on the team to change. A viagogo link it did not have asks
 * first, as createEvent does. -> { event, warnings, moved } | { confirm, text } */
export async function updateEvent(key, fields, opts = {}) {
  me();
  await store.syncNow();
  const m = store.mirror;
  const ev = m.events[key];
  if (!ev) throw new Error('That event no longer exists.');
  const f = eventFields(fields, ev.site);
  const res = E.check(f, { events: m.events, venues: m.venues, key, now: Date.now() });
  if (res.errors.length) throw problems(res);
  const purchases = purchaseIds(opts);
  const ids = E.vgIdsOf({ links: res.links });
  const linking = E.newVgIds(E.vgIdsOf(ev), ids).length > 0 || purchases.length > 0;
  if (linking && !opts.confirmed) {
    const counts = await wouldMove(key, ids, purchases);
    if (counts) return { confirm: counts, text: E.linkText(counts, { num: ev.num, title: ev.site ? ev.title : res.title }) };
  }
  const changes = E.eventRow({
    venueId: f.venueId || null, kind: f.kind, details: res.details, startsOn: f.startsOn || '',
    startsTime: f.startsTime || '', status: res.status, links: res.links, ticketUrl: res.ticketUrl,
    faceCurrency: res.faceCurrency, notes: f.notes || '',
    /* the picture only when it changed (a form without one leaves it be) */
    ...(f.imageUrl !== undefined && res.imageUrl !== (ev.imageUrl || '') ? { imageUrl: res.imageUrl } : {})
  });
  if (!ev.site) {
    const venue = (m.venues || {})[f.venueId] || null;
    changes.title = res.title;
    changes.title_auto = !!f.titleAuto;
    changes.date = E.dateText({ startsOn: f.startsOn, startsTime: f.startsTime });
    changes.extra = Object.assign({}, ev.extra, { info: U.splitEventTitle(res.title, { date: changes.date, venue: venue ? venue.name : '' }) });
  }
  const saved = await must(supa.from('events').update(changes).eq('key', key).select().maybeSingle()).catch(saidImage);
  if (!saved) throw new Error('That event no longer exists.');
  const event = putEvent(saved);
  const moved = linking && opts.confirmed ? await moveOnto(key, purchases) : null;
  return { event: moved && moved.total ? store.mirror.events[key] || event : event, warnings: res.warnings, moved };
}

/* The event's picture alone (2026-12-23; the card's and the page's picture
 * button): any picture's web address, or '' for its type's art. Anyone on the
 * team sets it, on both kinds of event; checked as SK.events.imageCheck and
 * the database check it. One that does not load still saves (the sheet warns).
 * -> { event, warnings } */
export async function setEventImage(key, url) {
  me();
  const ev = (store.mirror.events || {})[key];
  if (!ev) throw new Error('That event no longer exists.');
  const res = E.imageCheck(url);
  if (res.errors.length) throw problems(res);
  const saved = await must(supa.from('events').update(E.eventRow({ imageUrl: res.imageUrl })).eq('key', key).select().maybeSingle()).catch(saidImage);
  if (!saved) throw new Error('That event no longer exists.');
  return { event: putEvent(saved), warnings: res.warnings };
}

/* Delete an event nobody on the team has an open request, a lot, a listing
 * or a sale on (schema.sql delete_event counts them all, teammates' too).
 * -> { deleted: true } | delete_event's { deleted: false, reason: 'in_use',
 *    counts, by } (SK.events.inUseText says it; offer Archive) */
export async function deleteEvent(key) {
  me();
  if (!store.mirror.events[key]) throw new Error('That event no longer exists.');
  const answer = (await must(supa.rpc('delete_event', { p_key: key })).catch(said)) || { deleted: true };
  if (answer.deleted === false && answer.reason === 'in_use') return answer;
  store.mutate(m => { delete m.events[key]; prune(m); });
  return { deleted: true };
}

/* A ticket site on a hand-made event (phase 3, plan 6.4 in the extension):
 * the hand-made event merged into a ticket-site event a PC has added (a
 * phone cannot load a ticket site), through schema.sql merge_into_site_event
 * alone. In one step everything on it moves there, everyone's; the site
 * event's key stays, and its #number is the one people know unless the site
 * event already has things of its own.
 * mergePreview: the dry run in words, nothing merged -> { text, num }
 * mergeEvents: -> { key, num, text } */
const noMergeFn = e => /merge_into_site_event|PGRST202|Could not find the function/i.test((e && e.message) || '');
async function mergeRpc(from, into, dry) {
  me();
  try {
    return await must(supa.rpc('merge_into_site_event', { p_from: from, p_into: into, p_dry: !!dry }));
  } catch (e) {
    if (e && e.network) throw e;
    if (noMergeFn(e)) throw new Error('The database cannot merge events yet: run the new supabase/schema.sql in Supabase first.');
    return said(e);
  }
}
export async function mergePreview(from, into) {
  await store.syncNow();
  const m = store.mirror;
  const a = m.events[from], b = m.events[into];
  if (!a || !b) throw new Error(E.mergeRefused({ reason: 'gone' }));
  if (a.site) throw new Error(E.mergeRefused({ reason: 'not_hand_made' }));
  if (!b.site) throw new Error(E.mergeRefused({ reason: 'no_site' }));
  const dry = await mergeRpc(from, into, true);
  if (!dry || dry.dry !== true) throw new Error(E.mergeRefused(dry));
  return { text: E.mergeText(dry, a, b), num: dry.num };
}
export async function mergeEvents(from, into) {
  const answer = await mergeRpc(from, into, false);
  if (!answer || answer.merged !== true) throw new Error(E.mergeRefused(answer));
  store.mutate(m => { delete m.events[from]; prune(m); });
  /* full: the moved lots, listings, sales and prices, and the site event as it is now */
  await store.syncNow({ full: true }).catch(() => {});
  return { key: answer.key, num: answer.num, text: E.mergedText(answer, store.mirror.events[answer.key] || { key: answer.key }) };
}

/* ---------------- features per event (core/features.js) ------------- */

/* Your Features on one event, as the extension's bg/events.js saveFeatures:
 * the boxes and numbers sent change, the rest stay. A box that can't run on
 * this event (no ticket site, no viagogo link) can't be newly ticked; one
 * already ticked can be unticked. Your own row only (RLS: own_rows).
 * features: { [box]: true|false } | null; numbers: { vgSalesMin, vgPricePct, priceWatchMin } | null
 * (priceWatchMin null: your Price watch setting, not a number of its own) */
export async function saveFeatures(eventKey, features, numbers) {
  const userId = me();
  const m = store.mirror;
  const ev = m.events[eventKey];
  if (!ev) throw new Error('That event no longer exists.');
  const F = SK.features;
  const was = F.rowOf(m.eventFeatures || {}, userId, ev.key) || F.normalize({ userId, eventKey: ev.key });
  const want = Object.assign({}, was.features);
  for (const k of F.KEYS) if (features && k in features) want[k] = !!features[k];
  const archived = mySettings().archivedEvents.includes(ev.key);
  for (const k of F.KEYS) {
    if (!want[k] || was.features[k]) continue;
    const st = F.stateOf(k, { ev, archived, team: m.team || {}, scanned: true, summaryDaily: true, now: Date.now() });
    if (st.state === 'cannot') throw new Error(`${F.featureOf(k).label} can't run on this event: it ${st.text}.`);
  }
  const nums = Object.assign({}, was.numbers);
  for (const k of Object.keys(F.NUMBERS)) {
    if (!numbers || !(k in numbers)) continue;
    const bad = F.numberError(k, numbers[k]);
    if (bad) throw new Error(`${k === 'vgSalesMin' ? 'Tickets' : k === 'priceWatchMin' ? 'Price watch every' : 'Percent'}: ${bad}.`);
    nums[k] = F.NUMBERS[k].dflt === null && (numbers[k] === null || numbers[k] === '') ? null : Number(numbers[k]);
  }
  const row = F.toRow(userId, ev.key, want, nums);
  const saved = await must(supa.from('event_features').upsert([row], { onConflict: 'user_id,event_key' }).select().maybeSingle()).catch(said);
  const x = toFeatureRow(saved || row);
  store.mutate(mm => { (mm.eventFeatures = mm.eventFeatures || {})[F.rowKey(userId, ev.key)] = x; });
  return x;
}

/* ---------------- Price watch (the extension's docs/plans/price-watch.md) --
 * The 9th Features box and its minutes, your settings, and Update price.
 * The app never writes price_comparisons or price_updates: a press asks
 * request_price_update, and your price watch PC does the rest. */

/* Price watch on or off for an event; every: its own minutes (10-30), or
 * null for your setting (undefined: left as it is) */
export async function setPriceWatch(eventKey, on, every) {
  return saveFeatures(eventKey, { priceWatch: !!on }, every === undefined ? null : { priceWatchMin: every === null || every === '' ? null : Number(every) });
}

/* Settings → Price watch: { device, everyMin, gap, maxDrop }, any of them.
 * The PC must be one of yours. */
export async function savePriceWatchSettings(changes) {
  const userId = me();
  const c = Object.assign({}, changes || {});
  if (c.device) {
    const d = (store.mirror.devices || []).find(x => x.id === c.device);
    if (!d || d.userId !== userId) throw new Error('Pick one of your own PCs.');
  }
  if (c.maxDrop !== undefined) c.maxDrop = Math.min(0.25, Math.max(0.01, Number(c.maxDrop) || 0.10));
  return saveSettings({ priceWatch: c });
}

/* Update price on a Competitor ahead (its alert's button, or the Event
 * page): asked through request_price_update as you, from the app. The
 * database refuses a press that is out of date, over your max drop, already
 * under way or past 6 an hour on your PC. -> the job's id */
export async function requestPriceUpdate(comparisonId) {
  me();
  const id = Number(comparisonId);
  if (!(id > 0)) throw new Error('That alert has no price to set.');
  if (store.demo) throw new Error('The demo changes no price.');
  const PW = SK.pricewatch;
  const jobId = await must(supa.rpc('request_price_update', { p_comparison: id, p_via: 'app' }))
    .catch(e => { throw new Error(`Nothing was changed: ${PW.reasonText(PW.reasonOf(e))}.`); });
  await store.syncNow().catch(() => {});
  return jobId;
}

/* ---------------- Sync listings (the extension's core/listingsync.js) --
 * The Inventory tab's Sync listings asks your Listings sync PC (else your
 * Price watch PC) to read all your viagogo listings now, through
 * request_listing_sync, as you, from the app. The app never writes
 * listing_syncs: the PC moves the job on and tells you when it starts and
 * how it ended. */

/* Settings → Sync listings: { device } ('' = your Price watch PC). The PC
 * must be one of yours. */
export async function saveListingSyncSettings(changes) {
  const userId = me();
  const device = String((changes && changes.device) || '').trim();
  if (device) {
    const d = (store.mirror.devices || []).find(x => x.id === device);
    if (!d || d.userId !== userId) throw new Error('Pick one of your own PCs.');
  }
  return saveSettings({ listingSync: { device } });
}

/* A Sync listings notice from the app itself, as the PC words it (Notify
 * with the kind's own switches; through mute and quiet hours): the Inbox
 * row when its desktop switch is on, and the push */
async function tellListingSync(uid, type, text) {
  const m = store.mirror;
  const cfg = settingsFor(m, uid, {});
  const route = cfg.notify[type] || {};
  const def = SK.settings.notifyType(type) || {};
  const click = 'https://my.viagogo.com/listings/';
  if (route.desktop) {
    await must(supa.from('alerts').insert([{
      user_id: uid, event_key: null, request_id: null, type, title: text.title, message: text.message, click,
      data: { buttons: [] }, created_by: 'app'
    }])).catch(() => {});
  }
  if (route.phone) await publish(cfg, { title: text.title, message: text.message, priority: def.priority, tags: def.tags, click });
}

/* Sync listings pressed -> the job's id. The database refuses a press with
 * no PC, one under way, within 2 minutes of the last run, or a PC not seen
 * for 2 minutes. That last one fails at once (it never waits for the PC),
 * so the app tells you itself, as the PC would have. */
export async function requestListingSync() {
  const uid = me();
  if (store.demo) throw new Error('The demo reads no listings from viagogo.');
  const LS = SK.listingSync;
  let id;
  try {
    id = Number(await must(supa.rpc('request_listing_sync', { p_via: 'app' })));
  } catch (e) {
    const reason = LS.reasonOf(e);
    if (reason === 'pc_offline') {
      const s = LS.stateOf({ cfg: settingsFor(store.mirror, uid, {}), devices: store.mirror.devices || [], jobs: {}, me: uid });
      await tellListingSync(uid, 'listSyncFailed', LS.failedText(s.pc ? s.pc.name : '', reason)).catch(() => {});
    }
    if (reason === 'other' && /listing_sync|schema cache|does not exist|404/i.test((e && e.message) || '')) {
      throw new Error('The database has no Sync listings yet: run supabase/schema.sql again in Supabase.');
    }
    throw new Error(`Nothing was synced: ${LS.reasonText(reason)}.`);
  }
  await store.syncNow().catch(() => {});
  return id;
}

/* Watch seats' "Sweep: Default": the event's own sweep setting goes, so the
 * team's applies (the extension's setEventSweepMin(key, null)) */
export async function sweepDefault(eventKey) {
  me();
  await store.syncNow();
  const ev = store.mirror.events[eventKey];
  if (!ev) throw new Error('That event no longer exists.');
  const extra = Object.assign({}, ev.extra || {});
  if (!('sweepMin' in extra)) return ev;
  delete extra.sweepMin;
  const saved = await must(supa.from('events').update({ extra }).eq('key', eventKey).select().maybeSingle()).catch(said);
  if (!saved) throw new Error('That event no longer exists.');
  return putEvent(saved);
}

/* Last sale's "Put it back": each of the event's viagogo events the team
 * left out of the last-sales scan goes back on it, as the extension's
 * LastSaleScan.setEvent(id, { on: true }): one the scan takes by itself
 * (the team lists on it) loses its "off"; any other is added by hand. */
export async function lastSalePutBack(eventKey) {
  me();
  await store.syncNow();
  const m = store.mirror;
  const ev = m.events[eventKey];
  if (!ev) throw new Error('That event no longer exists.');
  const F = SK.features;
  const out = new Set(F.leftOutOf(m.team));
  const ids = F.vgIds(ev).filter(id => out.has(id));
  if (!ids.length) return false;
  const list = Object.assign({}, SK.settings.normalize(m.team || {}).lastSaleEvents);
  const auto = new Set(SK.lastSales.scanPlan({
    listings: Object.values(m.listings || {}), teamPrices: Object.values(m.teamPrices || {}), watch: {}, events: m.events || {}
  }, Date.now()).on.map(t => String(t.vgEventId)));
  for (const id of ids) {
    const e = Object.assign({}, list[id]);
    if (auto.has(id)) delete e.mode; else e.mode = 'add';
    if (!e.mode && !e.every) delete list[id]; else list[id] = e;
  }
  const data = Object.assign({}, m.team || {}, { lastSaleEvents: list });
  const row = await must(supa.from('team_settings').update({ data }).eq('id', 1).select().maybeSingle());
  store.mutate(mm => { mm.team = (row && row.data) || data; });
  return true;
}

/* Get last sale now (the Sold tab), as the extension's drawer button: the
 * phone cannot ask viagogo, so this asks ask_last_sale for each of the
 * event's viagogo events, and a PC asks viagogo (bg/lastsalescan.js asks).
 * An event already being asked about gives that ask back. -> the asks' ids */
export async function askLastSale(eventKey) {
  me();
  if (store.demo) throw new Error('The demo asks viagogo nothing.');
  const ev = store.mirror.events[eventKey];
  if (!ev) throw new Error('That event no longer exists.');
  const ids = SK.features.vgIds(ev);
  if (!ids.length) throw new Error('This event has no viagogo link to ask about.');
  const out = [];
  for (const id of ids) {
    out.push(Number(await must(supa.rpc('ask_last_sale', { p_vg_event_id: String(id), p_event_key: eventKey })).catch(e => {
      if (/ls_limit/.test((e && e.message) || '')) throw new Error('The team asked 30 times this hour already: try again later.');
      return said(e);
    })));
  }
  await store.syncNow().catch(() => {});
  return out;
}

/* New venue / Edit venue: fields left out stay as they are; sections from
 * sectionsText (the editor's lines) or a list. Each section's stand (the
 * extension's docs/plans/listing-scans.md D6, D22): f.stands, folded code ->
 * stand, when the form sends it; else a section keeps the stand it had (by
 * its code), so editing the lines never drops one. -> { venue, warnings } */
export async function saveVenue(fields) {
  me();
  await store.syncNow();
  const m = store.mirror;
  const f = Object.assign({}, fields || {});
  const was = f.id ? (m.venues || {})[f.id] : null;
  if (f.id && !was) throw new Error('That venue no longer exists.');
  if (!f.tz) f.tz = was ? was.tz : E.DEFAULT_TZ;
  const res = E.venueCheck(f, m.venues);
  if (res.errors.length) throw problems(res);
  const withSections = f.sections !== undefined || typeof f.sectionsText === 'string';
  const row = E.venueRow(Object.assign({}, f, {
    name: res.name, city: res.city, country: res.country, tz: res.tz, sections: withSections ? sectionsWithStands(res.sections, f.stands, was) : undefined
  }));
  const saved = was
    ? await must(supa.from('venues').update(row).eq('id', was.id).select().maybeSingle()).catch(said)
    : await must(supa.from('venues').insert([Object.assign({ id: U.newId('v') }, row)]).select().single()).catch(said);
  if (!saved) throw new Error('That venue no longer exists.');
  const venue = toVenue(saved);
  store.mutate(mm => { (mm.venues = mm.venues || {})[venue.id] = venue; });
  return { venue, warnings: res.warnings };
}

/* A venue's platform layouts, for its form's Fill from viagogo / StubHub
 * (the extension's docs/plans/listing-scans.md D31): read only, the newest
 * 20; a PC stores them (put_layout) when it opens one of its events.
 * -> [SK.layouts.fromRow] */
export async function venueLayouts(venueId) {
  if (!venueId) return [];
  const rows = store.demo
    ? (store.demo.demoLayouts ? store.demo.demoLayouts() : []).filter(r => r.venue_id === venueId)
    : await must(supa.from('platform_layouts').select('*').eq('venue_id', String(venueId)).order('updated_at', { ascending: false }).limit(20));
  return (rows || []).map(SK.layouts.fromRow);
}

/* Shorten names (the extension's docs/plans/sector-short-names.md S9): a
 * venue's section codes the short-name rule changes ("Section 101" ->
 * "101", "Floor General Admission" -> GA), with everything on them (lots,
 * tickets, listings, sales, prices, requests of its hand-made events),
 * through schema.sql rename_venue_sections alone. dry: the preview, nothing
 * changed -> { dry, sig, pairs: [{ from, to, merge }], counts }. Else the
 * change that preview showed (sig): when the venue changed since, nothing
 * is changed and the new preview comes back with stale: true; else it is
 * done, and a full sync brings what moved. */
const noShortenFn = e => /rename_venue_sections|PGRST202|Could not find the function/i.test((e && e.message) || '');
export async function shortenVenue(venueId, dry, sig) {
  me();
  if (!venueId || !((store.mirror && store.mirror.venues) || {})[venueId]) throw new Error('That venue no longer exists.');
  let answer;
  try {
    answer = await must(supa.rpc('rename_venue_sections', { p_venue_id: String(venueId), p_dry: dry !== false, p_sig: sig || null }));
  } catch (e) {
    if (e && e.network) throw e;
    if (noShortenFn(e)) throw new Error('The database cannot shorten names yet: run the new supabase/schema.sql in Supabase first.');
    return said(e);
  }
  if (dry === false && answer && !answer.stale && (answer.pairs || []).length) await store.syncNow({ full: true }).catch(() => {});
  return answer;
}

/* only while no event is at it (the database refuses too) */
export async function deleteVenue(id) {
  me();
  await store.syncNow();
  const m = store.mirror;
  const v = (m.venues || {})[id];
  if (!v) throw new Error('That venue no longer exists.');
  const at = Object.values(m.events).filter(e => e.venueId === id).sort((a, b) => (a.num || 0) - (b.num || 0));
  if (at.length) {
    const names = at.slice(0, 5).map(e => `#${e.num} ${e.title || e.key}`).join(', ') + (at.length > 5 ? ` +${at.length - 5}` : '');
    throw new Error(`${U.plural(at.length, 'event')} ${at.length === 1 ? 'is' : 'are'} at ${v.name}: ${names}. Move ${at.length === 1 ? 'it' : 'them'} to another venue first.`);
  }
  await must(supa.from('venues').delete().eq('id', id)).catch(said);
  store.mutate(mm => { if (mm.venues) delete mm.venues[id]; });
  return { deleted: true };
}

/* ---------------- section names ----------------------------------------
 * The team's list per venue (the extension's docs/plans/stubhub.md phase 1,
 * core/names.js): what each viagogo (later StubHub) name is on the map. It
 * is written through the database's functions alone (map_section_name,
 * drop_section_name, add_section_names), each of which reads again every
 * saved listing, sale and last sale the name covers, everyone's; the next
 * sync brings those here. As the extension's bg/names.js. */
const NM = () => SK.names;
const putName = row => {
  const x = toSectionName(row);
  if (x.id) store.mutate(mm => { (mm.sectionNames = mm.sectionNames || {})[x.id] = x; });
  return x;
};
const eventIn = key => {
  const ev = store.mirror.events[key];
  if (!ev) throw new Error('That event no longer exists.');
  return ev;
};

/* Map one name on an event: codes (one sector, or a tribune's), how
 * 'picked' | 'off' (Not a section) | 'auto' (codes [] = not mapped again).
 * opts.only: the event's own name, not its venue's. -> { row, rematched } */
export async function mapName(eventKey, label, codes, how = 'picked', opts = {}) {
  me();
  const ev = eventIn(eventKey);
  const market = opts.market || 'viagogo';
  const name = String(label || '').trim();
  if (!NM().keyOf(name)) throw new Error('That name has no letters or digits.');
  const kind = ['picked', 'off', 'auto'].includes(how) ? how : 'picked';
  /* each code as the event writes it; one it does not have is refused */
  const list = [];
  for (const c of kind === 'off' ? [] : (codes || [])) {
    const s = (ev.sectors || []).find(x => U.normKey(x.code) === U.normKey(c));
    if (!s) throw new Error(`${c} is not a sector of this event.`);
    if (!list.includes(s.code)) list.push(s.code);
  }
  if (kind === 'picked' && !list.length) throw new Error('Pick at least one sector, or mark it Not a section.');
  if (list.length > NM().MAX_CODES) throw new Error(`A name covers ${NM().MAX_CODES} sectors at most.`);
  const scope = opts.only || !ev.venueId ? { venueId: null, eventKey: ev.key } : NM().scopeOf(ev);
  const r = await must(supa.rpc('map_section_name', {
    p_venue: scope.venueId, p_event: scope.eventKey, p_market: market, p_label: name, p_codes: list, p_how: kind
  })).catch(said);
  const row = r && r.row ? putName(r.row) : null;
  await store.syncNow().catch(() => {});      // the listings, sales and last sales read again
  return { row, rematched: (r && r.rematched) || null };
}

/* Accept: a name's suggestion (the Sections check's), as a picked name */
export const acceptName = (eventKey, x) => mapName(eventKey, x.label, x.suggestion ? x.suggestion.codes : [], 'picked', { market: x.market });

/* Delete a name from the list (a later scan that sees it brings it back, not mapped) */
export async function deleteName(id) {
  me();
  if (!(store.mirror.sectionNames || {})[String(id)]) throw new Error('That name is no longer in the list.');
  const r = await must(supa.rpc('drop_section_name', { p_id: Number(id) })).catch(said);
  store.mutate(mm => { if (mm.sectionNames) delete mm.sectionNames[String(id)]; });
  await store.syncNow().catch(() => {});
  return r || { deleted: false };
}

/* D9: a hand-made event at a venue with no sections takes its names as the
 * venue's sections (asked first, on the page); then each name not mapped
 * that is now one of them is filled (and what it covers read again).
 * sections: [{ code, name }] (SK.names.sectionsFromNames). -> { sections, filled } */
export async function useAsVenueSections(eventKey, sections) {
  me();
  const ev = eventIn(eventKey);
  if (ev.site) throw new Error('This event takes its sectors from its ticket site.');
  const venue = ev.venueId && (store.mirror.venues || {})[ev.venueId];
  if (!venue) throw new Error('Give the event its venue first.');
  if ((venue.sections || []).length) throw new Error(`${venue.name} has its sections already.`);
  const list = (sections || []).map(s => ({ code: String(s.code || '').trim(), name: String(s.name || '').trim() })).filter(s => s.code);
  if (!list.length) throw new Error('No names to use yet: the extension adds them when it stores a viagogo scan.');
  await saveVenue({ id: venue.id, name: venue.name, city: venue.city, country: venue.country, tz: venue.tz, kind: venue.kind, sections: list });
  const fresh = eventIn(eventKey);
  const rows = Object.values(NM().listFor(fresh, undefined, 'viagogo'))
    .filter(r => r.how === 'auto' && !r.codes.length)
    .map(r => ({ r, hit: NM().match(r.label, fresh.sectors, fresh.site) }))
    .filter(x => x.hit.how === 'matched')
    .map(x => ({ label: x.r.label, codes: x.hit.codes }));
  const scope = NM().scopeOf(fresh);
  const r = rows.length
    ? await must(supa.rpc('add_section_names', { p_venue: scope.venueId, p_event: scope.eventKey, p_market: 'viagogo', p_names: rows })).catch(said)
    : null;
  await store.syncNow().catch(() => {});
  return { sections: list.length, filled: (r && Number(r.filled)) || 0 };
}

/* ---------------- scheduled listing scans -----------------------------
 * The extension's docs/plans/listing-scans.md: PCs scan each event's
 * viagogo and StubHub pages in a background tab on a schedule. The app
 * sets what an event's scans read and how often (in the event's extra, as
 * the extension's bg/events.js setEventListScan), and reads which pages
 * the schedule may open (vg_scan_enrolled: a page someone scanned by hand
 * once, D35); it never writes those, nor the layouts. */

/* change: { scope: all | listed | stands | picked, codes, every: minutes
 * (0 off, null the team's) }, the parts to change; a pick keeps only codes
 * the event has. -> the setting as stored (SK.listScan.settingOf) */
export async function setEventListScan(eventKey, change) {
  me();
  await store.syncNow();
  const ev = store.mirror.events[eventKey];
  if (!ev) throw new Error('That event no longer exists.');
  const LS = SK.listScan;
  const had = LS.settingOf(ev);
  const c = change || {};
  const next = {
    scope: c.scope !== undefined ? c.scope : had.scope,
    codes: c.codes !== undefined ? c.codes : had.codes,
    every: c.every !== undefined ? c.every : had.every
  };
  if (c.every !== undefined && c.every !== null && !LS.EVERY_CHOICES.includes(Number(c.every))) throw new Error('That interval is not one of the choices.');
  if (!LS.SCOPES.includes(next.scope)) throw new Error('Pick what the scans read.');
  const sectors = ev.sectors || [];
  if (sectors.length && Array.isArray(next.codes)) {
    next.codes = next.codes.map(x => (sectors.find(s => U.normKey(s.code) === U.normKey(x)) || {}).code).filter(Boolean);
  }
  if (next.scope === 'picked' && !(next.codes || []).length) throw new Error('Pick at least one sector.');
  const value = LS.settingValue(next);
  const extra = Object.assign({}, ev.extra || {});
  if (value === null) delete extra.listScan; else extra.listScan = value;
  const saved = await must(supa.from('events').update({ extra }).eq('key', eventKey).select().maybeSingle()).catch(said);
  if (!saved) throw new Error('That event no longer exists.');
  putEvent(saved);
  return LS.settingOf({ extra });
}

/* The PC that runs an event's scheduled listing scans (the extension's
 * docs/plans/scan-devices.md P3, P5, T8; as its bg/events.js
 * setEventScanDevice): one for the team, any team PC seen in the last 30
 * days (or the one picked now); '' none, the team's PCs scan it. In the
 * event's extra (extra.device.listScan), the rest kept. The app reads the
 * PCs (devices) and never writes them. -> { device: the id stored } */
export async function setEventScanDevice(eventKey, deviceId) {
  me();
  await store.syncNow();
  const ev = store.mirror.events[eventKey];
  if (!ev) throw new Error('That event no longer exists.');
  const LS = SK.listScan;
  const id = String(deviceId || '').trim();
  if (id && !LS.pickable(store.mirror.devices || [], Date.now(), LS.deviceOf(ev)).some(d => d.id === id)) {
    throw new Error('That PC is not on the team list, or has not run Seat Tracker for 30 days.');
  }
  if (id === LS.deviceOf(ev)) return { device: id };
  const extra = LS.deviceValue(ev.extra, id);
  const saved = await must(supa.from('events').update({ extra }).eq('key', eventKey).select().maybeSingle()).catch(said);
  if (!saved) throw new Error('That event no longer exists.');
  putEvent(saved);
  return { device: LS.deviceOf({ extra }) };
}

/* The event's viagogo and StubHub pages and whether the schedule may open
 * each (someone scanned it by hand once, D35).
 * -> [{ market, id, enrolled, since }] */
export async function listScanPages(eventKey) {
  const ev = store.mirror && store.mirror.events[eventKey];
  if (!ev) return [];
  const pages = E.vgIdsOf(ev).map(id => ({ market: 'viagogo', id })).concat(E.shIdsOf(ev).map(id => ({ market: 'stubhub', id })));
  if (!pages.length) return [];
  const rows = store.demo
    ? (store.demo.demoEnrolled ? store.demo.demoEnrolled() : [])
    : await must(supa.from('vg_scan_enrolled').select('market,vg_event_id,since').in('vg_event_id', [...new Set(pages.map(p => p.id))]));
  return pages.map(p => {
    const hit = (rows || []).find(r => (r.market || 'viagogo') === p.market && String(r.vg_event_id) === p.id);
    return Object.assign({}, p, { enrolled: !!hit, since: hit ? Date.parse(hit.since) || 0 : 0 });
  });
}

/* ---------------- buy tracker ------------------------------------------
 * Your ticket-site accounts and what each bought: yours alone (the database
 * shows them to nobody else). Limits are team settings, as they are the
 * sites' rules: buyLimits per site, eventBuyLimits for one event. */

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function saveAccount(fields) {
  const userId = me();
  const email = String(fields.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Type a valid email.');
  const taken = Object.values(store.mirror.accounts || {}).find(a => a.userId === userId && a.email === email && a.id !== fields.id);
  if (taken) throw new Error(`${email} is already saved.`);
  const row = {
    email,
    first_name: String(fields.firstName || '').trim(),
    last_name: String(fields.lastName || '').trim(),
    birthday: DATE.test(fields.birthday || '') ? fields.birthday : null,
    notes: String(fields.notes || '').trim()
  };
  const saved = fields.id
    ? await must(supa.from('buy_accounts').update(row).eq('id', fields.id).select().maybeSingle())
    : await must(supa.from('buy_accounts').insert([Object.assign({ id: U.newId('a'), user_id: userId }, row)]).select().single());
  if (!saved) throw new Error('That account no longer exists.');
  const a = toAccount(saved);
  store.mutate(m => { (m.accounts = m.accounts || {})[a.id] = a; });
  return a;
}

/* its purchases go with it (the database cascades), their PDFs first */
export async function deleteAccount(id) {
  me();
  const lots = await must(supa.from('purchases').select('id').eq('account_id', id));
  await removeLotFiles((lots || []).map(r => r.id));
  await must(supa.from('buy_accounts').delete().eq('id', id));
  store.mutate(m => {
    delete (m.accounts || {})[id];
    dropLots(m, Object.entries(m.purchases || {}).filter(([, p]) => p.accountId === id).map(([pid]) => pid));
  });
}

/* A purchase linked to a request makes it Bought once its purchases cover
 * its tickets, and gives it what a ticket cost (its face value and its
 * share of the fees, SK.profit.eachOf) when it has no price typed. */
async function followRequest(requestId, purchase) {
  const r = requestId && store.mirror.requests[requestId];
  if (!r || r.userId !== me()) return;
  const got = Object.values(store.mirror.purchases || {}).filter(p => p.requestId === requestId).reduce((n, p) => n + p.qty, 0);
  const changes = {};
  if (got >= Number(r.qty) && !r.bought && !r.done) changes.bought = true;
  const each = purchase ? SK.profit.eachOf(purchase) : null;
  if (each > 0 && !(Number(r.buyPrice) > 0)) {
    changes.buyPrice = each;
    changes.buyCurrency = purchase.currency;
  }
  if (Object.keys(changes).length) await updateRequest(requestId, changes);
}

/* The event's price list: one sector's price, shared with the team. An empty
 * amount takes it off the list (the site's own price shows again). */
/* source: 'typed' (someone typed it: a lot's face value too, afterPurchase)
 * or 'learned' (from what a lot cost, fees in: only rows from before 2026-12-24) */
export async function setSectorPrice(eventKey, sectorId, amount, currency, source = 'typed') {
  me();
  const n = Math.round(Number(amount) * 100) / 100;
  const sid = String(sectorId);
  if (!(n > 0)) {
    await must(supa.from('sector_prices').delete().eq('event_key', eventKey).eq('sector_id', sid));
    store.mutate(m => { delete ((m.sectorPrices || {})[eventKey] || {})[sid]; });
    return null;
  }
  const row = await must(supa.from('sector_prices').upsert([{
    event_key: eventKey, sector_id: sid, amount: n,
    currency: SK.profit.CURRENCIES.includes(currency) ? currency : 'ALL', updated_by: me(),
    source: source === 'learned' ? 'learned' : 'typed'
  }]).select().single());
  const price = toSectorPrice(row);
  store.mutate(m => { ((m.sectorPrices = m.sectorPrices || {})[eventKey] = m.sectorPrices[eventKey] || {})[sid] = price; });
  return price;
}

/* the database before the inventory's columns: say what to do, not PostgREST's words */
const NO_EXPECT = 'Run schema.sql again in Supabase: this database cannot keep an expected payout yet.';
const needSchema = e => {
  if (/bought_from/i.test(String(e && e.message))) throw new Error('Run schema.sql again in Supabase: this database has no "Bought on" yet (2026-12-04).');
  if (/expect_(payout|at)/i.test(String(e && e.message))) throw new Error(NO_EXPECT);
  if (/assigned|vg_event_id|event_title|'section'|purchases_event_check|event_key.*null/i.test(String(e && e.message))) {
    throw new Error('Run schema.sql again in Supabase: this database has no inventory lots yet.');
  }
  throw e;
};

const FROZEN = 'This lot is frozen: it is from before tickets were kept one by one, so it stays as it is. You can only delete it.';
/* the database's refusals about tickets (supabase/schema.sql), in words */
function ticketErr(e) {
  const msg = String((e && e.message) || e);
  if (/tickets_serial|\(user_id, serial\)/i.test(msg)) return new Error('That ticket number is already saved, in another lot of yours.');
  if (/ticket_double_listed/.test(msg)) return new Error('A ticket is already on another active listing on that market: take it off there first.');
  if (/listing_over_count/.test(msg)) return new Error('That listing holds fewer tickets than that: pick fewer, or raise its tickets on viagogo first.');
  if (/lot_frozen/.test(msg)) return new Error(FROZEN);
  if (/ticket_not_yours|listing_not_yours|sale_not_yours|reservation_not_yours/.test(msg)) return new Error('That belongs to someone else.');
  if (/reservation/i.test(msg) && /does not exist|schema cache|could not find/i.test(msg)) return new Error('Run schema.sql again in Supabase: this database has no reservations yet.');
  if (/public\.(tickets|listing_tickets)|'(tickets|listing_tickets)'|Bucket not found/i.test(msg)) return new Error('Run schema.sql again in Supabase: this database has no tickets yet.');
  if (/status_pin|pinned_over/i.test(msg)) return new Error('Run schema.sql again in Supabase: this database cannot keep a status set by hand yet.');
  if (/\b(delivery|received_at)\b/i.test(msg)) return new Error('Run schema.sql again in Supabase: this database does not know how tickets come yet.');
  return e instanceof Error ? e : new Error(msg);
}
const noTickets = e => /public\.(tickets|listing_tickets)|'(tickets|listing_tickets)'/i.test(String(e && e.message));

/* ---------------- Spent: what a lot cost, in lek --------------------
 * purchases.spent_all is what the bank charged for the whole lot. Typed
 * (spent_auto false), it is never changed on its own. Auto, it is the lot
 * at the rate of the day it was bought, and is worked out again whenever
 * the lot changes. */
const round2 = n => Math.round(Number(n) * 100) / 100;
/* the Spent to save: typed when you typed one, else auto from the lot */
function spentOf(fields, p, tickets) {
  if (fields.spentAuto === false && Number(fields.spentAll) > 0) return { spent_all: round2(fields.spentAll), spent_auto: false };
  return { spent_all: autoSpentOf(store.mirror, p, tickets), spent_auto: true };
}
/* A database before Spent: an auto one is left out (it is worked out
 * anyway); a typed one cannot be kept, so it says what to do. The same for
 * a database before the fees (2026-12-24): none is left out, some cannot be. */
async function withoutSpent(row, run) {
  try { return await run(row); } catch (e) {
    const msg = String(e && e.message);
    if (/\bfees\b/i.test(msg) && 'fees' in row) {
      if (Number(row.fees) > 0) throw new Error('Run schema.sql again in Supabase: this database cannot keep a lot\'s fees yet.');
      const { fees, ...rest } = row;
      return withoutSpent(rest, run);
    }
    if (!/spent_(all|auto)/i.test(msg)) throw e;
    if (row.spent_auto === false) throw new Error('Run schema.sql again in Supabase: this database cannot keep what a lot cost in lek yet.');
    const { spent_all, spent_auto, ...rest } = row;
    return run(rest);
  }
}

/* The lot's face value and fees, from the sheet: fields.price (the face
 * value, a ticket) and fields.paid (what the order came to, all its
 * tickets; empty: no fees), both in its currency (SK.profit.lotMoney: a
 * total under the face values is refused). No paid: fields.fees as given
 * (savePurchase puts the lot's own there: a save that does not touch the
 * money keeps its fees). */
function moneyOf(fields, qty, currency) {
  if (fields.paid === undefined) {
    const price = Number(fields.price) > 0 ? round2(fields.price) : null;
    const fees = Number(fields.fees) > 0 ? round2(fields.fees) : 0;
    return { price, fees };
  }
  const m = SK.profit.lotMoney(fields.price, fields.paid, qty, currency);
  if (m.problem) throw new Error(m.problem);
  return { price: m.price, fees: m.fees };
}

/* where a lot's tickets went, cleaned: whole numbers above 0, no more than the lot */
function cleanAssigned(a, qty) {
  const clean = o => Object.fromEntries(Object.entries(o || {}).map(([k, q]) => [String(k), Math.round(Number(q))]).filter(([, q]) => q > 0));
  const text = (x, n) => String(x === null || x === undefined ? '' : x).trim().slice(0, n);
  const other = (Array.isArray(a && a.other) ? a.other : []).slice(0, 50).map(x => {
    const price = Number(x.price) > 0 ? Math.round(Number(x.price) * 100) / 100 : null;
    /* a lot of tickets says which of them went */
    const tickets = [...new Set((Array.isArray(x.tickets) ? x.tickets : []).map(String).filter(Boolean))].slice(0, 200);
    /* what it brought in lek, all its tickets: typed (lekAuto false) or at the rate of its day */
    const lek = Number(x.lek) > 0 ? round2(x.lek) : null;
    return {
      id: text(x.id, 40) || U.newId('o'), qty: tickets.length || U.clampInt(x.qty, 1, 1, 999), price,
      currency: SK.profit.CURRENCIES.includes(x.currency) ? x.currency : 'ALL',
      ...(lek ? { lek, lekAuto: x.lekAuto !== false } : {}),
      on: DATE.test(x.on || '') ? x.on : '', where: text(x.where, 60), seats: text(x.seats, 80),
      ...(tickets.length ? { tickets } : {}),
      /* who sold it (a teammate, shared tickets) and when it was recorded: kept as they are */
      ...(x.by ? { by: text(x.by, 40) } : {}), at: Number(x.at) > 0 ? Math.round(Number(x.at)) : Date.now()
    };
  });
  const out = {
    listings: clean(a && a.listings), sales: clean(a && a.sales),
    seats: text(a && a.seats, 80),
    notes: Object.fromEntries(Object.entries((a && a.notes) || {}).map(([k, t]) => [String(k), text(t, 80)]).filter(([, t]) => t).slice(0, 200)),
    other,
    /* a quick lot (lib/lots.js isQuick): kept a count by choice */
    ...(a && a.quick === true ? { quick: true } : {})
  };
  const placed = [...Object.values(out.listings), ...Object.values(out.sales), ...other.map(x => x.qty)].reduce((n, q) => n + q, 0);
  if (placed > qty) throw new Error(`${placed} tickets are put on listings and sales or sold elsewhere, but the lot has ${qty}.`);
  return out;
}

/* Bought on: what the sheet says; a new lot without it, the event's ticket
 * site, else the seller of your newest lot that names one */
function boughtFromOf(fields, ev, userId) {
  if (fields.boughtFrom !== undefined) return { bought_from: String(fields.boughtFrom || '').trim().slice(0, 60) };
  if (fields.id) return {};
  const mine = Object.values(store.mirror.purchases || {}).filter(p => p.userId === userId && p.boughtFrom)
    .sort((a, b) => String(b.boughtOn).localeCompare(String(a.boughtOn)));
  return { bought_from: E.sellerDefault(ev, mine.length ? mine[0].boughtFrom : '') };
}

const ticketsOfLot = id => Object.values((store.mirror && store.mirror.tickets) || {}).filter(t => t.purchaseId === id);

/* a lot's row, from the sheet's fields; tickets: its tickets (or PDF pages),
 * for an auto Spent */
function purchaseRow(fields, userId, tickets) {
  const account = (store.mirror.accounts || {})[fields.accountId];
  if (!account || account.userId !== userId) throw new Error('Pick an account.');
  const vgEventId = String(fields.vgEventId || '').replace(/\D/g, '');
  if (fields.eventKey && !store.mirror.events[fields.eventKey]) throw new Error('That event is no longer tracked.');
  if (!fields.eventKey && !vgEventId) throw new Error('Pick the event.');
  const qty = U.clampInt(fields.qty, 1, 1, 999);
  const currency = SK.profit.CURRENCIES.includes(fields.currency) ? fields.currency : 'ALL';
  const { price, fees } = moneyOf(fields, qty, currency);
  const boughtOn = DATE.test(fields.boughtOn || '') ? fields.boughtOn : new Date().toISOString().slice(0, 10);
  return Object.assign({
    account_id: account.id,
    event_key: fields.eventKey || null,
    vg_event_id: fields.eventKey ? '' : vgEventId,
    event_title: fields.eventKey ? '' : SK.util.to24h(String(fields.eventTitle || '').trim().slice(0, 200)),
    section: String(fields.section || '').trim().slice(0, 40),
    request_id: (fields.eventKey && fields.requestId) || null,
    sector_id: fields.eventKey && fields.sectorId ? String(fields.sectorId) : null,
    qty,
    price,
    fees,
    currency,
    bought_on: boughtOn,
    order_ref: String(fields.orderRef || '').trim(),
    notes: String(fields.notes || '').trim(),
    assigned: cleanAssigned(fields.assigned, qty)
  }, boughtFromOf(fields, fields.eventKey ? store.mirror.events[fields.eventKey] : null, userId), spentOf(fields, { price, fees, currency, qty, boughtOn }, tickets),
  expectRowOf(fields));
}

/* after a lot is saved: an empty price list takes its face value (as typed:
 * it is one, 2026-12-24), its request follows it */
async function afterPurchase(p, before) {
  if (p.eventKey && p.sectorId && p.price > 0 && !((store.mirror.sectorPrices || {})[p.eventKey] || {})[p.sectorId]) {
    const ev = store.mirror.events[p.eventKey];
    const sec = ev && (ev.sectors || []).find(s => String(s.id) === p.sectorId);
    const summary = ((store.mirror.scanMeta[p.eventKey] || {})[p.sectorId] || {}).summary;
    if (sec && !SK.profit.buyPriceOf({ site: ev.site, event: ev, sector: sec, summary })) {
      await setSectorPrice(p.eventKey, p.sectorId, p.price, p.currency, 'typed').catch(() => {});
    }
  }
  await followRequest(p.requestId, p);
  if (before && before.requestId && before.requestId !== p.requestId) await followRequest(before.requestId, null);
}

/* A lot: a purchase for a tracked event (eventKey) or for a viagogo event
 * nobody tracks (vgEventId + eventTitle + a typed section). A frozen lot is
 * never changed; a lot of tickets holds as many as it has, on listings and
 * sales through its tickets, not through counts. */
export async function savePurchase(fields) {
  const userId = me();
  const before = fields.id ? (store.mirror.purchases || {})[fields.id] : null;
  if (fields.id && !before) throw new Error('That lot no longer exists.');
  if (before && before.frozen) throw new Error(FROZEN);
  const own = before ? ticketsOfLot(before.id) : [];
  if (own.length) {
    const a = Object.assign({}, fields.assigned, { listings: {}, sales: {} });
    fields = Object.assign({}, fields, { qty: own.length, assigned: a });
  }
  /* a save without the money boxes keeps the lot's fees */
  if (before && fields.paid === undefined && fields.fees === undefined) fields = Object.assign({}, fields, { fees: before.fees });
  const row = purchaseRow(fields, userId, own);
  const id = fields.id || U.newId('p');
  const saved = await withoutSpent(row, r => (fields.id
    ? must(supa.from('purchases').update(r).eq('id', fields.id).select().maybeSingle())
    : must(supa.from('purchases').insert([Object.assign({ id, user_id: userId }, r)]).select().single()))).catch(needSchema);
  if (!saved) throw new Error('That lot no longer exists.');
  const p = toPurchase(saved);
  store.mutate(m => { (m.purchases = m.purchases || {})[p.id] = p; });
  await followFace(p, own);
  await afterPurchase(p, before);
  /* shared tickets sold elsewhere: every teammate in on them hears at once */
  if (own.some(t => t.shareId) && p.assigned.other.length) await pushSharedSold().catch(e => console.warn('[seat-tracker] shared sale push:', e.message));
  return p;
}

/* One face value for a lot: its tickets take the lot's (they keep it to
 * show; what they cost is the lot's, SK.profit.eachOf) */
async function followFace(p, own) {
  const off = (own || []).filter(t => (Number(t.price) || null) !== (p.price || null) || t.currency !== p.currency);
  if (!off.length) return;
  const rows = await must(supa.from('tickets').update({ price: p.price, currency: p.currency }).in('id', off.map(t => t.id)).select()).catch(() => null);
  if (rows) store.mutate(m => { for (const r of rows) (m.tickets = m.tickets || {})[r.id] = toTicket(r); });
}

/* A lot's Spent alone: what the bank charged (typed), or back to auto
 * (spentAuto true). A frozen lot takes this too: it is the one thing of it
 * that may be corrected. */
export async function saveLotSpent(id, { spentAll, spentAuto }) {
  const p = (store.mirror.purchases || {})[id];
  if (!p || p.userId !== me()) throw new Error('That lot no longer exists.');
  const body = spentOf({ spentAll, spentAuto }, p, ticketsOfLot(p.id));
  const saved = await must(supa.from('purchases').update(body).eq('id', p.id).select().maybeSingle()).catch(e => {
    if (/spent_(all|auto)/i.test(String(e && e.message))) throw new Error('Run schema.sql again in Supabase: this database cannot keep what a lot cost in lek yet.');
    throw e;
  });
  if (!saved) throw new Error('That lot no longer exists.');
  const next = toPurchase(saved);
  store.mutate(m => { m.purchases[next.id] = next; });
  return next;
}

/* Expected payout (the extension's docs/plans/lot-review.md): what you
 * expect the whole lot to pay out, in its currency. A new lot takes it with
 * the rest of its row (an edit of the lot never touches it: saveLotExpect
 * does); empty or 0 is none. */
function expectRowOf(fields) {
  if (fields.id || fields.expectPayout === undefined || fields.expectPayout === null || fields.expectPayout === '') return {};
  const n = Number(fields.expectPayout);
  if (!Number.isFinite(n) || n < 0) throw new Error('The expected payout is a number, 0 or more.');
  return n > 0 ? { expect_payout: round2(n) } : {};
}

/* A lot's expected payout alone: yours, until a ticket of it is sold (LR4:
 * the review stays honest); null clears it. */
export async function saveLotExpect(id, amount) {
  const p = (store.mirror.purchases || {})[id];
  if (!p || p.userId !== me()) throw new Error('That lot no longer exists.');
  const lot = store.view && store.view.inventory ? store.view.inventory.lotById[id] : null;
  if (expectLocked(lot)) throw new Error('A ticket of this lot is sold: its expected payout is locked, so its review stays honest.');
  const n = amount === null || amount === undefined || amount === '' ? null : Number(amount);
  if (n !== null && (!Number.isFinite(n) || n < 0)) throw new Error('The expected payout is a number, 0 or more.');
  const body = { expect_payout: n ? round2(n) : null };
  const saved = await must(supa.from('purchases').update(body).eq('id', p.id).select().maybeSingle()).catch(e => {
    if (/expect_(payout|at)/i.test(String(e && e.message))) throw new Error(NO_EXPECT);
    throw e;
  });
  if (!saved) throw new Error('That lot no longer exists.');
  const next = toPurchase(saved);
  store.mutate(m => { m.purchases[next.id] = next; });
  return next;
}

/* a lot's auto Spent worked out again after its tickets changed (a typed one stays) */
async function refreshSpent(purchaseId) {
  const p = (store.mirror.purchases || {})[purchaseId];
  if (!p || p.spentAuto === false) return;
  const next = autoSpentOf(store.mirror, p, ticketsOfLot(p.id));
  if (next === p.spentAll) return;
  const saved = await must(supa.from('purchases').update({ spent_all: next }).eq('id', p.id).select().maybeSingle()).catch(() => null);
  if (saved) store.mutate(m => { m.purchases[saved.id] = toPurchase(saved); });
}

/* the PDFs of some lots, gone from the bucket (before the lots go: the
 * database cascades the rows, never the files) */
async function removeLotFiles(purchaseIds) {
  if (!purchaseIds.length) return;
  const rows = await must(supa.from('tickets').select('id,file_path').in('purchase_id', purchaseIds)).catch(e => { if (noTickets(e)) return []; throw e; });
  const paths = (rows || []).map(r => r.file_path).filter(Boolean);
  if (paths.length) await must(supa.storage.from('tickets').remove(paths)).catch(e => { throw new Error(`The lot's PDFs could not be deleted, so the lot stays: ${e.message}`); });
}

/* the mirror without some lots, their tickets and those tickets' links */
function dropLots(m, ids) {
  const gone = new Set(ids);
  for (const id of gone) delete (m.purchases || {})[id];
  const tix = new Set();
  for (const [tid, t] of Object.entries(m.tickets || {})) if (gone.has(t.purchaseId)) { tix.add(tid); delete m.tickets[tid]; }
  if (m.ticketLinks) m.ticketLinks = m.ticketLinks.filter(k => !tix.has(k.ticketId));
}

export async function deletePurchase(id) {
  me();
  await removeLotFiles([id]);
  await must(supa.from('purchases').delete().eq('id', id));
  store.mutate(m => dropLots(m, [id]));
}

/* ---------------- tickets ------------------------------------------
 * One per page of a ticket PDF, each with its own file in the private
 * "tickets" bucket (<your id>/<ticket id>.pdf): yours alone. A lot bought
 * without its PDF has its tickets from the start, with no file: each waits
 * for its page (delivery 'pdf') or for you to say it came (a mobile
 * transfer). Listings link to the tickets they hold, a sale marks the ones
 * it took. The database refuses a ticket on two active listings of one
 * market, or more unsold tickets on a listing than it lists (schema.sql);
 * these check first, to say so in words. */

const ticketPath = (userId, id) => `${userId}/${id}.pdf`;
const isActive = l => ['active', 'pending'].includes(SK.viagogo.listingStatus(l && l.status));
const ticketLabel = t => [t.row ? `row ${t.row}` : '', t.seat ? `seat ${t.seat}` : '', t.serial ? `(${t.serial})` : ''].filter(Boolean).join(' ') || 'that ticket';
const cleanSerial = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 40);
const pdfBlob = bytes => new Blob([bytes], { type: 'application/pdf' });

function ownTicket(id) {
  const t = ((store.mirror && store.mirror.tickets) || {})[id];
  if (!t) throw new Error('That ticket no longer exists.');
  if (t.userId !== me()) throw new Error('That ticket belongs to someone else.');
  return t;
}

/* A ticket you may list, sell, take off or open: yours, or one a teammate
 * shares with you (theirs changes only through the share_* functions) */
function ticketFor(id) {
  const m = store.mirror || {};
  const own = (m.tickets || {})[id];
  if (own) { if (own.userId !== me()) throw new Error('That ticket belongs to someone else.'); return own; }
  const t = (m.sharedTickets || {})[id];
  if (!t) throw new Error('That ticket no longer exists.');
  return t;
}
const isMine = t => t.userId === me();
/* a ticket row back into the mirror: yours, or a teammate's shared one */
function putTicket(mm, row) {
  const t = toTicket(row);
  if (t.userId === me()) mm.tickets[t.id] = t;
  else (mm.sharedTickets = mm.sharedTickets || {})[t.id] = t;
}

/* Tickets off a listing: your own listing (your links), or a teammate's
 * listing of shared tickets (the double-sale alarm's Done, by anyone in the
 * share: the database's share_unlink). -> how many */
async function dropLinks(listingId, ids) {
  const lid = String(listingId);
  if ((store.mirror.listings || {})[lid]) await must(supa.from('listing_tickets').delete().eq('listing_id', lid).in('ticket_id', ids));
  else await must(supa.rpc('share_unlink', { p_listing: lid, p_ids: ids })).catch(e => { throw shareErr(e); });
  store.mutate(m => {
    const keep = k => !(k.listingId === lid && ids.includes(k.ticketId));
    m.ticketLinks = (m.ticketLinks || []).filter(keep);
    m.sharedLinks = (m.sharedLinks || []).filter(keep);
  });
  return ids.length;
}

/* one page -> a ticket row (no file yet) */
function ticketRow(p, x, i, userId, saleId) {
  const n = Number(x.price);
  const at = x.eventAt ? Date.parse(x.eventAt) : NaN;
  return {
    id: U.newId('t'), user_id: userId, purchase_id: p.id, page: Number(x.page) || i + 1,
    sector_text: String(x.sectorText || '').trim().slice(0, 60),
    sector_id: p.eventKey && (x.sectorId || p.sectorId) ? String(x.sectorId || p.sectorId) : null,
    row_label: String(x.row || '').trim().slice(0, 20), seat: String(x.seat || '').trim().slice(0, 20),
    serial: cleanSerial(x.serial),
    price: n > 0 ? Math.round(n * 100) / 100 : null,
    currency: SK.profit.CURRENCIES.includes(x.currency) ? x.currency : 'ALL',
    event_at: Number.isFinite(at) ? new Date(at).toISOString() : null,
    sale_id: saleId || null,
    /* 'pdf' is the column's default: a database without it still takes a PDF ticket */
    ...(x.delivery === 'mobile' ? { delivery: 'mobile' } : {})
  };
}

/* A ticket's file is in: where it is, and that the ticket came. A database
 * without received_at yet still takes the file (it counts as come by it). */
async function fileIn(id, body) {
  const full = Object.assign({ received_at: new Date().toISOString() }, body);
  return must(supa.from('tickets').update(full).eq('id', id).select().single()).catch(e => {
    if (!/received_at|delivery/i.test(String(e && e.message))) throw e;
    const { received_at, delivery, ...rest } = full;
    return must(supa.from('tickets').update(rest).eq('id', id).select().single());
  });
}

/* no number twice, in the PDF or among your saved tickets */
function checkSerials(list, userId, except) {
  const serials = list.map(x => cleanSerial(x.serial)).filter(Boolean);
  const dup = serials.find((s, i) => serials.indexOf(s) !== i);
  if (dup) throw new Error(`Ticket ${dup} is on two of the pages.`);
  const mine = Object.values(store.mirror.tickets || {}).filter(t => t.userId === userId && !(except && except.has(t.id)));
  const taken = serials.find(s => mine.some(t => t.serial === s));
  if (taken) throw new Error(`Ticket ${taken} is already saved, in another lot of yours.`);
}

/* Save the pages of a lot as its tickets: the rows, then each file, then
 * where each file is. Anything failing on the way takes it all back. */
async function addTickets(p, list, saleIds) {
  const userId = me();
  const rows = list.map((x, i) => ticketRow(p, x, i, userId, saleIds && saleIds[i]));
  await must(supa.from('tickets').insert(rows));
  const uploaded = [];
  try {
    for (let i = 0; i < rows.length; i++) {
      const path = ticketPath(userId, rows[i].id);
      await must(supa.storage.from('tickets').upload(path, pdfBlob(list[i].bytes), { contentType: 'application/pdf', upsert: true }));
      uploaded.push(path);
    }
    const done = await Promise.all(rows.map(r => fileIn(r.id, { file_path: ticketPath(userId, r.id) })));
    const out = done.map(toTicket);
    store.mutate(m => { for (const t of out) (m.tickets = m.tickets || {})[t.id] = t; });
    return out;
  } catch (e) {
    if (uploaded.length) await supa.storage.from('tickets').remove(uploaded).catch(() => {});
    await must(supa.from('tickets').delete().in('id', rows.map(r => r.id))).catch(() => {});
    throw e;
  }
}

/* New Lot from a PDF: the lot (one ticket a page; its price the tickets'
 * average), then its tickets and their files. pages: [{ bytes, page,
 * sectorText, sectorId, row, seat, serial, price, currency, eventAt }] */
export async function createTicketLot(fields, pages) {
  const userId = me();
  const list = (pages || []).filter(x => x && x.bytes && x.bytes.length);
  if (!list.length) throw new Error('No tickets to save: keep at least one page.');
  checkSerials(list, userId);
  /* the face value typed on the sheet, else the pages' prices' average */
  const priced = list.filter(x => Number(x.price) > 0);
  const curs = [...new Set(priced.map(x => (SK.profit.CURRENCIES.includes(x.currency) ? x.currency : 'ALL')))];
  const typed = Number(fields.price) > 0;
  const price = typed ? fields.price
    : priced.length && curs.length === 1 ? Math.round(priced.reduce((n, x) => n + Number(x.price), 0) / priced.length * 100) / 100 : null;
  const currency = typed || curs.length !== 1 ? fields.currency : curs[0];
  const row = purchaseRow(Object.assign({}, fields, { qty: list.length, price, currency, assigned: {} }), userId, list.map(() => ({})));
  const id = U.newId('p');
  const saved = await withoutSpent(row, r => must(supa.from('purchases').insert([Object.assign({ id, user_id: userId }, r)]).select().single())).catch(needSchema);
  const p = toPurchase(saved);
  store.mutate(m => { (m.purchases = m.purchases || {})[p.id] = p; });
  try {
    await addTickets(p, list, null);
  } catch (e) {
    await must(supa.from('purchases').delete().eq('id', p.id)).catch(() => {});
    store.mutate(m => dropLots(m, [p.id]));
    throw ticketErr(e);
  }
  await afterPurchase(p, null);
  return p;
}

/* tickets with no file yet (a lot whose PDF has not come), in list order */
async function insertTickets(p, list, saleIds) {
  const userId = me();
  const rows = list.map((x, i) => ticketRow(p, x, i, userId, saleIds && saleIds[i]));
  const saved = await must(supa.from('tickets').insert(rows).select());
  const byId = Object.fromEntries((saved || []).map(r => [r.id, toTicket(r)]));
  const out = rows.map(r => byId[r.id]).filter(Boolean);
  store.mutate(m => { for (const t of out) (m.tickets = m.tickets || {})[t.id] = t; });
  return out;
}

/* a counted lot of yours, that can get its tickets */
function countedLot(purchaseId) {
  const p = (store.mirror.purchases || {})[purchaseId];
  if (!p || p.userId !== me()) throw new Error('That lot no longer exists.');
  if (p.frozen) throw new Error(FROZEN);
  if (ticketsOfLot(p.id).length) throw new Error('This lot has its tickets already.');
  return p;
}

/* A counted lot gets its PDF: its tickets, placed where the lot said its
 * tickets went (ticks: one per page, as confirmed in the sheet:
 * { kind: 'sale'|'listing'|'other'|'free', saleId, listingId, otherId }).
 * The lot then holds one ticket a page, and its counts are cleared. */
export async function uploadIntoLot(purchaseId, pages, ticks) {
  const p = countedLot(purchaseId);
  const list = (pages || []).filter(x => x && x.bytes && x.bytes.length);
  if (!list.length) throw new Error('No tickets to save: keep at least one page.');
  checkSerials(list, me());
  await placeIntoLot(p, list, ticks, true);
}

/* A counted lot gets its tickets before its PDF: one per ticket it counts,
 * placed where it said they went (sold first, then sold elsewhere, then
 * listed, as uploading its PDF would), each waiting for its PDF (delivery
 * 'pdf') or its mobile transfer. Row and seat come from its Seats note when
 * it names exactly that many. -> the tickets */
export async function makeTickets(purchaseId, { delivery = 'pdf' } = {}) {
  const p = countedLot(purchaseId);
  const inv = store.view && store.view.inventory;
  const lot = inv ? inv.lotById[p.id] : null;
  if (!lot) throw new Error('That lot is not counted yet: try again in a moment.');
  const n = Number(p.qty) || 0;
  if (n < 1) throw new Error('That lot has no tickets to make.');
  const list = blankTickets(n, assignedOf(p).seats).map((s, i) => ({
    page: i + 1, row: s.row, seat: s.seat, price: p.price, currency: p.currency, sectorId: p.sectorId, delivery
  }));
  return placeIntoLot(p, list, preTicksOf(lot, n), false);
}

/* every lot still counted (not frozen, its event not over): its tickets.
 * -> how many lots */
export async function makeAllTickets(opts) {
  const inv = store.view && store.view.inventory;
  if (!inv) return 0;
  const ids = stillCounted(inv).map(l => l.id);
  let n = 0;
  for (const id of ids) {
    try { await makeTickets(id, opts); n++; }
    catch (e) { throw new Error(`${n ? `${n} of ${ids.length} lots made their tickets; then: ` : ''}${e.message}`); }
  }
  return n;
}

/* a counted lot's tickets in: with their files (a PDF) or none yet, placed
 * as ticked, then the lot's counts cleared. Anything failing takes them back. */
async function placeIntoLot(p, list, ticks, files) {
  const userId = me();
  const m = store.mirror;
  const tick = list.map((_, i) => (ticks && ticks[i]) || { kind: 'free' });
  const mySale = id => id && (m.sales || {})[id] && m.sales[id].userId === userId;
  const myListing = id => id && m.listings[id] && m.listings[id].userId === userId;
  /* the tickets come in sold already, so the links below never count them as listed */
  const saleIds = tick.map(k => (k.kind === 'sale' && mySale(k.saleId) ? k.saleId : null));
  const out = await (files ? addTickets(p, list, saleIds) : insertTickets(p, list, saleIds)).catch(e => { throw ticketErr(e); });
  try {
    const links = [];
    tick.forEach((k, i) => { if ((k.kind === 'listing' || k.kind === 'sale') && myListing(k.listingId)) links.push({ listing_id: k.listingId, ticket_id: out[i].id, user_id: userId }); });
    if (links.length) {
      const rows = await must(supa.from('listing_tickets').insert(links).select());
      store.mutate(mm => { mm.ticketLinks = (mm.ticketLinks || []).concat((rows || []).map(toTicketLink)); });
    }
    const a = assignedOf(p);
    const other = a.other.map(x => Object.assign({}, x, { tickets: tick.map((k, i) => (k.kind === 'other' && k.otherId === x.id ? out[i].id : null)).filter(Boolean) }))
      .filter(x => x.tickets.length);
    const assigned = cleanAssigned({ listings: {}, sales: {}, seats: a.seats, notes: a.notes, other }, list.length);
    const saved = await must(supa.from('purchases').update({ qty: list.length, assigned }).eq('id', p.id).select().single());
    store.mutate(mm => { mm.purchases[p.id] = toPurchase(saved); });
    /* an auto Spent now goes by the tickets' own prices */
    await refreshSpent(p.id);
  } catch (e) {
    await supa.storage.from('tickets').remove(out.map(t => t.filePath).filter(Boolean)).catch(() => {});
    await must(supa.from('tickets').delete().in('id', out.map(t => t.id))).catch(() => {});
    const ids = new Set(out.map(t => t.id));
    store.mutate(mm => {
      for (const id of ids) delete (mm.tickets || {})[id];
      mm.ticketLinks = (mm.ticketLinks || []).filter(k => !ids.has(k.ticketId));
    });
    throw ticketErr(e);
  }
  await followRequest(p.requestId, null);
  return out;
}

/* A lot that has its tickets gets their PDF, all of it or some: each page
 * goes on the ticket it was matched to (targets[i]: a ticket of the lot; a
 * ticket's PDF that is there already is replaced), filling in what the page
 * says (an empty box leaves the ticket's as it is); a page with no target
 * (null) is a ticket more for the lot. pages: as New Lot reads them.
 * -> how many pages were saved */
export async function fillFromPdf(purchaseId, pages, targets) {
  const userId = me();
  const m = store.mirror;
  const p = (m.purchases || {})[purchaseId];
  if (!p || p.userId !== userId) throw new Error('That lot no longer exists.');
  if (p.frozen) throw new Error(FROZEN);
  const own = ticketsOfLot(p.id).sort(byPage);
  if (!own.length) throw new Error('This lot has no tickets yet: upload its PDF as it is.');
  const list = (pages || []).map((x, i) => ({ x, to: (targets && targets[i]) || null })).filter(y => y.x && y.x.bytes && y.x.bytes.length);
  if (!list.length) throw new Error('No tickets to save: keep at least one page.');
  const ids = list.map(y => y.to).filter(Boolean);
  if (new Set(ids).size !== ids.length) throw new Error('Two pages are on the same ticket: give each its own.');
  if (ids.some(id => !own.some(t => t.id === id))) throw new Error('A page is on a ticket of another lot.');
  checkSerials(list.map(y => y.x), userId, new Set(ids));
  let n = 0;
  try {
    for (const { x, to } of list.filter(y => y.to)) {
      const t = m.tickets[to];
      const path = t.filePath || ticketPath(userId, t.id);
      await must(supa.storage.from('tickets').upload(path, pdfBlob(x.bytes), { contentType: 'application/pdf', upsert: true }));
      const body = { file_path: path, file_gone_at: null, delivery: 'pdf' };
      const txt = (v, k) => { const s = String(v || '').trim(); return s ? s.slice(0, k) : null; };
      if (txt(x.sectorText, 60)) body.sector_text = txt(x.sectorText, 60);
      if (txt(x.row, 20)) body.row_label = txt(x.row, 20);
      if (txt(x.seat, 20)) body.seat = txt(x.seat, 20);
      if (cleanSerial(x.serial)) body.serial = cleanSerial(x.serial);
      if (Number(x.price) > 0) { body.price = Math.round(Number(x.price) * 100) / 100; body.currency = SK.profit.CURRENCIES.includes(x.currency) ? x.currency : t.currency; }
      const at = x.eventAt ? Date.parse(x.eventAt) : NaN;
      if (Number.isFinite(at)) body.event_at = new Date(at).toISOString();
      const row = await fileIn(t.id, body);
      store.mutate(mm => { mm.tickets[row.id] = toTicket(row); });
      n++;
    }
    const fresh = list.filter(y => !y.to).map((y, k) => Object.assign({}, y.x, { page: own.length + k + 1 }));
    if (fresh.length) {
      const out = await addTickets(p, fresh, null);
      const saved = await must(supa.from('purchases').update({ qty: own.length + out.length }).eq('id', p.id).select().single());
      store.mutate(mm => { mm.purchases[p.id] = toPurchase(saved); });
      n += out.length;
    }
  } catch (e) {
    const err = ticketErr(e);
    throw n ? new Error(`${U.plural(n, 'page')} saved; then: ${err.message}`) : err;
  } finally {
    /* the tickets' own prices may have changed an auto Spent */
    await refreshSpent(p.id).catch(() => {});
  }
  return n;
}

/* How tickets come: as a PDF (received once it is attached) or by mobile
 * transfer (received once you say so). A ticket turned to PDF that has no
 * file has not come yet. */
export async function setTicketDelivery(ids, delivery) {
  if (!['pdf', 'mobile'].includes(delivery)) throw new Error('A ticket comes as a PDF or by mobile transfer.');
  const list = [...new Set((ids || []).map(String))].map(ownTicket).filter(t => t.delivery !== delivery);
  for (const t of list) {
    const body = { delivery };
    if (delivery === 'pdf' && !t.filePath && !t.fileGoneAt) body.received_at = null;
    const row = await must(supa.from('tickets').update(body).eq('id', t.id).select().maybeSingle()).catch(e => { throw ticketErr(e); });
    if (row) store.mutate(m => { m.tickets[row.id] = toTicket(row); });
  }
  return list.length;
}

/* mobile-transfer tickets that came (on) or, after all, did not. -> how many */
export async function setReceived(ids, on) {
  const list = [...new Set((ids || []).map(String))].map(ownTicket).filter(t => t.delivery === 'mobile');
  if (!list.length) throw new Error('A PDF ticket comes with its PDF: add it to the ticket.');
  const rows = await must(supa.from('tickets').update({ received_at: on ? new Date().toISOString() : null }).in('id', list.map(t => t.id)).select())
    .catch(e => { throw ticketErr(e); });
  store.mutate(m => { for (const r of rows || []) m.tickets[r.id] = toTicket(r); });
  return (rows || []).length;
}

/* A lot of tickets bought with more or fewer than it has: tickets more
 * (no file yet, as the lot's others come), or fewer: ones with nothing to
 * lose, the last first (no PDF, not come, on no listing, not sold). */
export async function setLotSize(purchaseId, n) {
  const p = (store.mirror.purchases || {})[purchaseId];
  if (!p || p.userId !== me()) throw new Error('That lot no longer exists.');
  if (p.frozen) throw new Error(FROZEN);
  const own = ticketsOfLot(p.id).sort(byPage);
  const want = Math.round(Number(n));
  if (!own.length || !(want >= 1) || want === own.length) return 0;
  if (want > own.length) {
    const last = own[own.length - 1];
    const list = Array.from({ length: want - own.length }, (_, k) => ({
      page: own.length + k + 1, price: p.price, currency: p.currency, sectorId: p.sectorId, sectorText: last.sectorText, row: '', seat: '', delivery: last.delivery
    }));
    await insertTickets(p, list, null).catch(e => { throw ticketErr(e); });
  } else {
    const linked = new Set((store.mirror.ticketLinks || []).map(k => k.ticketId));
    const sold = new Set(assignedOf(p).other.flatMap(x => x.tickets));
    const spare = own.slice().reverse().filter(t => !t.filePath && !t.fileGoneAt && !isReceived(t) && !t.saleId && !linked.has(t.id) && !sold.has(t.id));
    const drop = own.length - want;
    if (spare.length < drop) throw new Error(`Only ${U.plural(spare.length, 'ticket')} of this lot can go: the others have their PDF, came, are on a listing or sold.`);
    const gone = spare.slice(0, drop).map(t => t.id);
    await must(supa.from('tickets').delete().in('id', gone));
    store.mutate(m => { for (const id of gone) delete m.tickets[id]; });
  }
  const saved = await must(supa.from('purchases').update({ qty: want }).eq('id', p.id).select().single());
  store.mutate(m => { m.purchases[p.id] = toPurchase(saved); });
  await refreshSpent(p.id);
  return Math.abs(want - own.length);
}

/* Put tickets on a listing (of this event). Refused, as the database would:
 * a ticket on another active listing of the same market, or more unsold
 * tickets than the listing lists. */
export async function linkTickets(listingId, ticketIds) {
  const userId = me();
  const m = store.mirror;
  const l = m.listings[String(listingId)];
  if (!l) throw new Error('That listing is not saved yet: read your viagogo listings on a PC first.');
  if (l.userId !== userId) throw new Error('That listing belongs to someone else.');
  /* your links, and a teammate's of shared tickets (the double listing
   * check is per person: shared tickets are on each one's listings at once) */
  const links = (m.ticketLinks || []).concat(m.sharedLinks || []);
  const ids = [...new Set((ticketIds || []).map(String))].filter(id => !links.some(k => k.listingId === l.id && k.ticketId === id));
  if (!ids.length) return 0;
  for (const id of ids) ticketFor(id);
  const tk = id => (m.tickets || {})[id] || (m.sharedTickets || {})[id];
  if (isActive(l)) {
    const market = l.market || 'viagogo';
    for (const id of ids) {
      const other = links.find(k => k.ticketId === id && k.listingId !== l.id && m.listings[k.listingId]
        && (m.listings[k.listingId].market || 'viagogo') === market && isActive(m.listings[k.listingId]));
      if (other) throw new Error(`${ticketLabel(tk(id))} is already on listing #${String(other.listingId).slice(-5)}: take it off there first.`);
    }
    if (l.tickets !== null && l.tickets !== undefined) {
      const held = links.filter(k => k.listingId === l.id && tk(k.ticketId) && !tk(k.ticketId).saleId).length;
      const adding = ids.filter(id => !tk(id).saleId).length;
      if (held + adding > l.tickets) {
        throw new Error(`That listing holds ${l.tickets} and has ${held} of your tickets on it: pick ${Math.max(0, l.tickets - held)} at most.`);
      }
    }
  }
  const rows = await must(supa.from('listing_tickets').insert(ids.map(id => ({ listing_id: l.id, ticket_id: id, user_id: userId }))).select())
    .catch(e => { throw ticketErr(e); });
  store.mutate(mm => { mm.ticketLinks = (mm.ticketLinks || []).concat((rows || []).map(toTicketLink)); });
  return (rows || []).length;
}

export async function unlinkTicket(listingId, ticketId) {
  ticketFor(String(ticketId));
  await dropLinks(listingId, [String(ticketId)]);
}

/* Which tickets a sale took (null: not sold). A sale of yours, or a
 * teammate's of shared tickets; a teammate's shared ticket is marked
 * through the database's share_sell. */
export async function setTicketSale(ticketIds, saleId) {
  const userId = me();
  const m = store.mirror;
  const ids = [...new Set((ticketIds || []).map(String))];
  if (!ids.length) return 0;
  const tix = ids.map(ticketFor);
  if (saleId) {
    const s = (m.sales || {})[saleId] || (m.sharedSales || {})[saleId];
    if (!s) throw new Error('That sale is not saved yet: scan My Sales on a PC first.');
    if (s.userId !== userId && tix.some(t => !t.shareId)) throw new Error('That sale is a teammate\'s: it takes only tickets you share with them.');
    const all = Object.values(m.tickets || {}).concat(Object.values(m.sharedTickets || {}));
    const already = all.filter(t => t.saleId === saleId && !ids.includes(t.id)).length;
    if (Number(s.tickets) > 0 && already + ids.length > Number(s.tickets)) {
      throw new Error(`That sale took ${s.tickets}${already ? `, and ${already} ${already === 1 ? 'is' : 'are'} picked already` : ''}.`);
    }
  }
  const mine = tix.filter(isMine).map(t => t.id), theirs = tix.filter(t => !isMine(t)).map(t => t.id);
  const rows = [];
  if (mine.length) rows.push(...((await must(supa.from('tickets').update({ sale_id: saleId || null }).in('id', mine).select()).catch(e => { throw ticketErr(e); })) || []));
  if (theirs.length) rows.push(...((await must(supa.rpc('share_sell', { p_ids: theirs, p_sale: saleId || null })).catch(e => { throw shareErr(e); })) || []));
  store.mutate(mm => { for (const r of rows) putTicket(mm, r); });
  return rows.length;
}

/* a ticket's own details, as printed (or as corrected) */
export async function updateTicket(id, fields) {
  const t = ownTicket(id);
  const body = {};
  if ('sectorText' in fields) body.sector_text = String(fields.sectorText || '').trim().slice(0, 60);
  if ('row' in fields) body.row_label = String(fields.row || '').trim().slice(0, 20);
  if ('seat' in fields) body.seat = String(fields.seat || '').trim().slice(0, 20);
  if ('serial' in fields) {
    body.serial = cleanSerial(fields.serial);
    checkSerials([{ serial: body.serial }], t.userId, new Set([t.id]));
  }
  if ('price' in fields) { const n = Number(fields.price); body.price = n > 0 ? Math.round(n * 100) / 100 : null; }
  if ('currency' in fields) body.currency = SK.profit.CURRENCIES.includes(fields.currency) ? fields.currency : 'ALL';
  if (!Object.keys(body).length) return t;
  const row = await must(supa.from('tickets').update(body).eq('id', t.id).select().maybeSingle()).catch(e => { throw ticketErr(e); });
  if (!row) throw new Error('That ticket no longer exists.');
  const next = toTicket(row);
  store.mutate(m => { m.tickets[next.id] = next; });
  if ('price' in body || 'currency' in body) await refreshSpent(next.purchaseId);
  return next;
}

/* A status set by hand (core/stages.js), over the one worked out now
 * (`over`): it holds until the facts change. Null, or the worked-out one
 * itself, clears it. */
export async function setTicketPin(id, status, over) {
  const t = ownTicket(id);
  const K = SK.stages.KEYS;
  if (status && !K.includes(status)) throw new Error('That is not a status.');
  const pin = status && status !== over ? status : null;
  if (pin && !K.includes(over)) throw new Error('Its status is not worked out yet: try again in a moment.');
  const body = pin ? { status_pin: pin, pinned_over: over } : { status_pin: null, pinned_over: null };
  const row = await must(supa.from('tickets').update(body).eq('id', t.id).select().maybeSingle()).catch(e => { throw ticketErr(e); });
  if (!row) throw new Error('That ticket no longer exists.');
  const next = toTicket(row);
  store.mutate(m => { m.tickets[next.id] = next; });
  return next;
}

/* ---------------- reservations ---------------------------------------
 * viagogo: "Please reserve these tickets while we run our final checks on
 * the buyer". Marked by hand on a listing of yours: how many of its tickets,
 * their seats when known, and which tickets when you pick them (else the
 * listing's unsold ones stand for it, in page order: lib/lots.js). Confirm
 * (viagogo said yes) makes them sold; the database joins it to its sale once
 * that is read (schema.sql confirm_reservation, and a trigger on new sales).
 * When more than one sale could be it, you say which (joinReservation).
 * Cancel deletes it: no trace, the tickets are listed again. */

function ownReservation(id) {
  const r = ((store.mirror && store.mirror.reservations) || {})[String(id)];
  if (!r) throw new Error('That reservation is gone.');
  if (r.userId !== me()) throw new Error('That reservation belongs to someone else.');
  return r;
}

export async function reserveTickets(listingId, { tickets, seats = '', ticketIds = [] } = {}) {
  const userId = me();
  const l = store.mirror.listings[String(listingId)];
  if (!l) throw new Error('That listing is not saved yet: read your viagogo listings on a PC first.');
  if (l.userId !== userId) throw new Error('That listing belongs to someone else.');
  const n = Math.round(Number(tickets));
  if (!(n >= 1 && n <= 99)) throw new Error('How many tickets did the buyer take?');
  if ((ticketIds || []).length > n) throw new Error(`Pick ${n} at most.`);
  const row = await must(supa.from('reservations').insert([{ id: U.newId('r'), user_id: userId, listing_id: l.id, tickets: n, seats: String(seats || '').trim().slice(0, 80) }])
    .select().single()).catch(e => { throw ticketErr(e); });
  const r = toReservation(row);
  store.mutate(m => { (m.reservations = m.reservations || {})[r.id] = r; });
  if ((ticketIds || []).length) await pickReserved(r.id, ticketIds);
  return r;
}

/* which tickets a reservation holds: these (none: the listing's unsold ones stand for it) */
export async function pickReserved(id, ticketIds) {
  const r = ownReservation(id);
  const ids = [...new Set((ticketIds || []).map(String))];
  if (ids.length > r.tickets) throw new Error(`It holds ${r.tickets}: pick ${r.tickets} at most.`);
  for (const tid of ids) {
    const t = ticketFor(tid);
    if (t.saleId) throw new Error(`${ticketLabel(t)} is sold already.`);
  }
  const all = Object.values(store.mirror.tickets || {}).concat(Object.values(store.mirror.sharedTickets || {}));
  const drop = all.filter(t => t.reservationId === r.id && !ids.includes(t.id));
  const put = (rows) => store.mutate(m => { for (const x of rows || []) putTicket(m, x); });
  /* yours straight; a teammate's shared ticket through share_reserve */
  const mark = async (list, to) => {
    const mine = list.filter(isMine).map(t => t.id), theirs = list.filter(t => !isMine(t)).map(t => t.id);
    if (mine.length) put(await must(supa.from('tickets').update({ reservation_id: to }).in('id', mine).select()).catch(e => { throw ticketErr(e); }));
    if (theirs.length) put(await must(supa.rpc('share_reserve', { p_ids: theirs, p_reservation: to })).catch(e => { throw shareErr(e); }));
  };
  if (drop.length) await mark(drop, null);
  if (ids.length) await mark(ids.map(ticketFor), r.id);
  return ids.length;
}

/* the reservation and its tickets as the database has them now: joined to
 * its sale, it is gone and its tickets are that sale's */
async function refreshReservation(r, joined) {
  if (joined) {
    const ids = Object.values(store.mirror.tickets || {}).filter(t => t.reservationId === r.id).map(t => t.id);
    const rows = ids.length ? await must(supa.from('tickets').select('*').in('id', ids)) : [];
    store.mutate(m => { delete (m.reservations || {})[r.id]; for (const x of rows || []) m.tickets[x.id] = toTicket(x); });
    return;
  }
  const row = await must(supa.from('reservations').select('*').eq('id', r.id).maybeSingle());
  store.mutate(m => { if (row) (m.reservations = m.reservations || {})[r.id] = toReservation(row); else delete (m.reservations || {})[r.id]; });
}

/* viagogo said yes: sold from now. -> the sale it joined, or null (it waits for its sale) */
export async function confirmReservation(id) {
  const r = ownReservation(id);
  const sale = await must(supa.rpc('confirm_reservation', { p_id: r.id })).catch(e => { throw ticketErr(e); });
  await refreshReservation(r, sale);
  /* viagogo said yes to shared tickets: every teammate in on them hears at once */
  if (Object.keys(store.mirror.shares || {}).length) await pushSharedSold().catch(e => console.warn('[seat-tracker] shared sale push:', e.message));
  return sale || null;
}

/* the sale a confirmed reservation became, when more than one could be */
export async function joinReservation(id, saleId) {
  const r = ownReservation(id);
  const s = (store.mirror.sales || {})[saleId];
  if (!s || s.userId !== me()) throw new Error('That sale is not saved yet: scan My Sales on a PC first.');
  await must(supa.rpc('join_reservation', { p_id: r.id, p_sale: s.id })).catch(e => { throw ticketErr(e); });
  await refreshReservation(r, s.id);
  return s.id;
}

/* the sale fell through: no trace, its tickets are listed again */
export async function cancelReservation(id) {
  const r = ownReservation(id);
  await must(supa.from('reservations').delete().eq('id', r.id)).catch(e => { throw ticketErr(e); });
  store.mutate(m => {
    delete (m.reservations || {})[r.id];
    for (const t of Object.values(m.tickets || {})) if (t.reservationId === r.id) m.tickets[t.id] = Object.assign({}, t, { reservationId: null });
  });
}

/* a PDF for one ticket (one page): its first, or a new one over the old */
export async function replaceTicketPdf(id, bytes) {
  const t = ownTicket(id);
  if (!bytes || !bytes.length) throw new Error('That file is empty.');
  const path = t.filePath || ticketPath(t.userId, t.id);
  await must(supa.storage.from('tickets').upload(path, pdfBlob(bytes), { contentType: 'application/pdf', upsert: true })).catch(e => { throw ticketErr(e); });
  /* its PDF is in: the ticket has come */
  const row = await fileIn(t.id, { file_path: path, file_gone_at: null });
  if (row) store.mutate(m => { m.tickets[row.id] = toTicket(row); });
}

/* one ticket out of its lot (its file too); the lot holds one fewer. An
 * auto Spent drops by that ticket's share; a typed one (the bank's charge) stays. */
export async function deleteTicket(id) {
  const t = ownTicket(id);
  const p = (store.mirror.purchases || {})[t.purchaseId];
  const rest = ticketsOfLot(t.purchaseId).filter(x => x.id !== t.id);
  if (!rest.length) throw new Error('It is the lot\'s only ticket: delete the lot instead.');
  if (t.filePath) await must(supa.storage.from('tickets').remove([t.filePath]));
  await must(supa.from('tickets').delete().eq('id', t.id));
  store.mutate(m => { delete m.tickets[t.id]; m.ticketLinks = (m.ticketLinks || []).filter(k => k.ticketId !== t.id); });
  if (p) {
    const a = assignedOf(p);
    /* a sale outside viagogo that took it now took one fewer */
    a.other = a.other.map(x => (x.tickets.includes(t.id) ? Object.assign({}, x, { tickets: x.tickets.filter(k => k !== t.id), qty: x.tickets.length - 1 }) : x))
      .filter(x => Number(x.qty) > 0);
    const saved = await must(supa.from('purchases').update({ qty: rest.length, assigned: cleanAssigned(a, rest.length) }).eq('id', p.id).select().maybeSingle());
    if (saved) store.mutate(m => { m.purchases[saved.id] = toPurchase(saved); });
    await refreshSpent(p.id);
  }
}

/* ---------------- deposits -----------------------------------------
 * A payout that reached the bank, in both currencies (amount in the
 * currency viagogo paid out in, amount_all the lek the bank credited), and
 * the viagogo sales it paid: one currency per deposit, a sale in one
 * deposit at most. The rate is the bank's own: the database works it out. */

/* the database's refusals about deposits (supabase/schema.sql), in words */
function depositErr(e) {
  const msg = String((e && e.message) || e);
  if (/deposit_currency/.test(msg)) return new Error('A deposit is in one currency: every sale in it was paid in that currency.');
  if (/deposit_sales_one|duplicate key/i.test(msg)) return new Error('A sale you ticked is in another deposit already.');
  if (/deposit_not_yours|sale_not_yours/.test(msg)) return new Error('That belongs to someone else.');
  if (/public\.deposit|'deposit/i.test(msg)) return new Error('Run schema.sql again in Supabase: this database has no deposits yet.');
  return e instanceof Error ? e : new Error(msg);
}

/* fields = { id?, receivedOn, currency, amount, amountAll, allAuto, bank, notes, saleIds } */
export async function saveDeposit(fields) {
  const userId = me();
  const m = store.mirror;
  const before = fields.id ? (m.deposits || {})[fields.id] : null;
  if (fields.id && (!before || before.userId !== userId)) throw new Error('That deposit no longer exists.');
  const currency = fields.currency !== 'ALL' && SK.profit.CURRENCIES.includes(fields.currency) ? fields.currency : null;
  if (!currency) throw new Error('Pick the currency viagogo paid out in.');
  const ids = [...new Set((fields.saleIds || []).map(String))];
  for (const sid of ids) {
    const s = (m.sales || {})[sid];
    if (!s || s.userId !== userId) throw new Error('That sale is not saved yet: scan My Sales on a PC first.');
    if ((s.currency || 'USD') !== currency) throw new Error(`Sale #${sid.slice(-5)} was paid in ${s.currency}: a deposit is in one currency.`);
    if ((m.depositSales || []).some(k => k.saleId === sid && k.depositId !== fields.id)) throw new Error(`Sale #${sid.slice(-5)} is in another deposit already.`);
  }
  const amount = round2(fields.amount);
  const amountAll = round2(fields.amountAll);
  if (!(amount > 0)) throw new Error(`Type the ${currency} that came.`);
  if (!(amountAll > 0)) throw new Error('Type the lek the bank credited.');
  const text = (x, n) => String(x === null || x === undefined ? '' : x).trim().slice(0, n);
  const row = {
    received_on: DATE.test(fields.receivedOn || '') ? fields.receivedOn : new Date().toISOString().slice(0, 10),
    currency, amount, amount_all: amountAll, all_auto: fields.allAuto === true,
    bank: text(fields.bank, 60), notes: text(fields.notes, 200)
  };
  /* the sales it no longer pays go first: the deposit may change currency */
  const had = (m.depositSales || []).filter(k => k.depositId === fields.id).map(k => k.saleId);
  const drop = had.filter(sid => !ids.includes(sid));
  if (before && drop.length) await must(supa.from('deposit_sales').delete().eq('deposit_id', before.id).in('sale_id', drop)).catch(e => { throw depositErr(e); });
  const saved = await (before
    ? must(supa.from('deposits').update(row).eq('id', before.id).select().maybeSingle())
    : must(supa.from('deposits').insert([Object.assign({ id: U.newId('d'), user_id: userId }, row)]).select().single())).catch(e => { throw depositErr(e); });
  if (!saved) throw new Error('That deposit no longer exists.');
  const d = toDeposit(saved);
  const add = ids.filter(sid => !had.includes(sid));
  let rows = [];
  if (add.length) {
    rows = await must(supa.from('deposit_sales').insert(add.map(sid => ({ deposit_id: d.id, sale_id: sid, user_id: userId }))).select()).catch(async e => {
      /* a new deposit whose sales were refused is not kept */
      if (!before) await must(supa.from('deposits').delete().eq('id', d.id)).catch(() => {});
      throw depositErr(e);
    });
  }
  store.mutate(mm => {
    (mm.deposits = mm.deposits || {})[d.id] = d;
    mm.depositSales = (mm.depositSales || []).filter(k => !(k.depositId === d.id && drop.includes(k.saleId))).concat((rows || []).map(toDepositSale));
  });
  return d;
}

/* A deposit gone (its sales go back to waiting for the bank): hidden at
 * once, deleted once the undo time is up. The sales themselves stay. */
export function deleteDepositWithUndo(id, label) {
  const d = (store.mirror.deposits || {})[id];
  if (!d) throw new Error('That deposit no longer exists.');
  if (d.userId !== me()) throw new Error('That deposit belongs to someone else.');
  const set = on => {
    const h = Object.assign({}, store.hiddenDeposits);
    if (on) h[d.id] = true; else delete h[d.id];
    store.hiddenDeposits = h;
  };
  set(true);
  let undone = false;
  store.toast(`Deleted ${label}`, { action: { label: 'Undo', run: () => { undone = true; set(false); } } });
  setTimeout(async () => {
    if (undone) return;
    try {
      await must(supa.from('deposits').delete().eq('id', d.id));
      store.mutate(m => { delete (m.deposits || {})[d.id]; m.depositSales = (m.depositSales || []).filter(k => k.depositId !== d.id); });
    } catch (e) {
      store.toast(`Could not delete: ${depositErr(e).message}`, { tone: 'bad' });
    }
    set(false);
  }, 5200);
}

/* a short-lived link to a ticket's PDF (download: saved as a file, not opened);
 * a teammate's shared ticket too (the members read its PDF, schema.sql) */
export async function ticketFileUrl(id, opts = {}) {
  const t = ticketFor(id);
  if (!t.filePath) throw new Error('This ticket\'s PDF was deleted after the event.');
  const name = `ticket-${(t.serial || t.seat || t.id).replace(/[^A-Za-z0-9]+/g, '-')}.pdf`;
  const out = await must(supa.storage.from('tickets').createSignedUrl(t.filePath, 120, opts.download ? { download: name } : undefined));
  return { url: out.signedUrl, name };
}

/* the PDF itself, for sharing it on (a shared ticket's too) */
export async function ticketFile(id) {
  const t = ticketFor(id);
  if (!t.filePath) throw new Error('This ticket\'s PDF was deleted after the event.');
  const blob = await must(supa.storage.from('tickets').download(t.filePath));
  const name = `ticket-${(t.serial || t.seat || t.id).replace(/[^A-Za-z0-9]+/g, '-')}.pdf`;
  return new File([blob], name, { type: 'application/pdf' });
}

/* Several tickets' PDFs at once (a lot saved as one file), in the order
 * given, a few at a time; a ticket with no PDF is left out and counted.
 * One that fails to come stops it all, so no file is ever short a ticket.
 * -> { files: [{ id, bytes }], none: [ticket id] } */
export async function ticketPdfs(ids) {
  const tix = ids.map(id => ticketFor(id));
  const none = tix.filter(t => !t.filePath).map(t => t.id);
  const want = tix.filter(t => t.filePath);
  const files = new Array(want.length);
  let next = 0;
  const worker = async () => {
    while (next < want.length) {
      const i = next++;
      const t = want[i];
      const blob = await must(supa.storage.from('tickets').download(t.filePath))
        .catch(e => { throw new Error(`The PDF of ${ticketLabel(t)} could not be fetched: ${e.message}`); });
      files[i] = { id: t.id, bytes: new Uint8Array(await blob.arrayBuffer()) };
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, want.length) }, worker));
  return { files, none };
}

/* ---------------- after each sync ------------------------------------
 * Your own data only, and safe to run again: a sale whose Seats name its
 * tickets marks them, and so does a reservation; a confirmed reservation
 * that only one sale can be joins it (as the database would); a status set
 * by hand whose facts have changed since is cleared; the PDFs of tickets
 * handed to you move into your folder; PDFs 7 days past their event go (the ticket stays, with "PDF
 * deleted after the event"); once a day, files no ticket points at any
 * more go too (a lot deleted with its event on a PC, say; never one a
 * ticket you handed over still points at, until its new owner moves it). */

const SWEEP_KEY = 'st:pdf-sweep';
let tidying = null;

export function afterSync() {
  if (tidying || !store.user || store.demo || !store.mirror || !store.mirror.fingerprints || store.mirror.fingerprints.tickets === undefined) return tidying;
  tidying = (async () => {
    for (const [what, run] of [['match sales', autoSell], ['match reservations', autoReserve], ['join reservations', autoJoin], ['stale pins', clearStalePins], ['moved PDFs', moveStrayPdfs], ['old PDFs', dropOldPdfs], ['orphan PDFs', sweepPdfs]]) {
      try { await run(); } catch (e) { console.warn('[seat-tracker] ' + what + ':', e.message); }
    }
  })().finally(() => { tidying = null; });
  return tidying;
}

async function autoSell() {
  const v = store.view;
  if (!v || !v.inventory) return 0;
  let n = 0;
  /* your own sales: a teammate's (shared tickets) their own phone or PC matches */
  const userId = me();
  for (const x of autoSellPlan(v.inventory.toPick.filter(p => p.sale.userId === userId))) n += await setTicketSale(x.ticketIds, x.saleId).catch(() => 0);
  return n;
}

/* a reservation whose seats name exactly its tickets on the listing, none picked yet: those */
async function autoReserve() {
  const v = store.view;
  if (!v || !v.inventory || !v.inventory.reservations) return 0;
  const userId = me();
  const picks = v.inventory.reservations.filter(x => x.r.userId === userId && x.r.seats && !x.picked.length)
    .map(x => ({ sale: { id: x.r.id, seats: x.r.seats, tickets: x.r.tickets, row: '' }, matched: 0, candidates: x.candidates }));
  let n = 0;
  for (const p of autoSellPlan(picks)) n += await pickReserved(p.saleId, p.ticketIds).catch(() => 0);
  return n;
}

/* a confirmed reservation that only one sale can be, and the only confirmed
 * one of its size on its listing: joined (the database checks again) */
async function autoJoin() {
  const v = store.view;
  if (!v || !v.inventory || !v.inventory.reservations) return 0;
  /* yours: a teammate's reservation (on their listing of shared tickets) is theirs to join */
  const userId = me();
  const all = v.inventory.reservations.filter(y => y.r.userId === userId);
  let n = 0;
  for (const x of all.filter(y => y.r.confirmedAt && y.sales.length === 1)) {
    const same = all.filter(y => y.r.confirmedAt && y.r.listingId === x.r.listingId && y.r.tickets === x.r.tickets);
    if (same.length !== 1) continue;
    if (await confirmReservation(x.r.id).catch(() => null)) n++;
  }
  return n;
}

/* pins the facts moved away from (they already no longer count): cleared,
 * so one never comes back if the facts happen to return */
async function clearStalePins() {
  const userId = me();
  const v = store.view;
  if (!v || !v.inventory) return 0;
  const ids = Object.values(v.inventory.ticketById).filter(e => e.status && e.status.stalePin && e.ticket.userId === userId).map(e => e.ticket.id);
  if (!ids.length) return 0;
  const rows = await must(supa.from('tickets').update({ status_pin: null, pinned_over: null }).in('id', ids).select());
  store.mutate(m => { for (const r of rows || []) m.tickets[r.id] = toTicket(r); });
  return ids.length;
}

/* Tickets handed to you (acceptTransfer) whose PDF is still in the folder
 * of who handed them over: each one moved into yours (download, upload,
 * point the ticket at it, delete the old one; the database lets whoever
 * holds the ticket now read and delete its file: holds_file). One that
 * fails stays where it is, still readable, and moves next time; an old copy
 * left behind goes with its first owner's sweep. -> how many moved */
async function moveStrayPdfs() {
  const userId = me();
  let n = 0;
  for (const t of strayFiles(Object.values(store.mirror.tickets || {}), userId)) {
    try {
      const blob = await must(supa.storage.from('tickets').download(t.filePath));
      const path = ticketPath(userId, t.id);
      await must(supa.storage.from('tickets').upload(path, blob, { contentType: 'application/pdf', upsert: true }));
      const row = await must(supa.from('tickets').update({ file_path: path }).eq('id', t.id).eq('user_id', userId).select().single());
      store.mutate(m => { m.tickets[row.id] = toTicket(row); });
      await supa.storage.from('tickets').remove([t.filePath]).catch(() => null);
      n++;
    } catch (e) { console.warn('[seat-tracker] moving a PDF:', e.message); }
  }
  return n;
}

async function dropOldPdfs(now = Date.now()) {
  const userId = me();
  const v = store.view;
  if (!v || !v.inventory) return 0;
  const inv = v.inventory;
  const timeOf = t => { const lot = inv.lotById[t.purchaseId]; const g = lot && inv.byKey[lot.key]; return g ? g.time : null; };
  const due = expiredFiles({ tickets: Object.values(store.mirror.tickets || {}).filter(t => t.userId === userId), eventTimeOf: timeOf, now });
  if (!due.length) return 0;
  await must(supa.storage.from('tickets').remove(due.map(t => t.filePath)));
  const rows = await must(supa.from('tickets').update({ file_path: null, file_gone_at: new Date(now).toISOString() }).in('id', due.map(t => t.id)).select());
  store.mutate(m => { for (const r of rows || []) m.tickets[r.id] = toTicket(r); });
  return due.length;
}

async function sweepPdfs(now = Date.now()) {
  const userId = me();
  const key = SWEEP_KEY + ':' + userId;
  let last = 0;
  try { last = Number(localStorage.getItem(key)) || 0; } catch (e) { /* private mode */ }
  if (now - last < 24 * 60 * 60 * 1000) return 0;
  /* only with every ticket of yours in hand: the count the server gave */
  const mine = Object.values(store.mirror.tickets || {}).filter(t => t.userId === userId);
  const count = Number(String(store.mirror.fingerprints.tickets || '').split('|').pop());
  if (!Number.isFinite(count) || count !== mine.length) return 0;
  const files = await must(supa.storage.from('tickets').list(userId, { limit: 1000 }));
  let gone = orphanFiles({ files, tickets: mine, now });
  if (gone.length) {
    /* a ticket you handed over keeps its file here until its new owner's app
     * moves it: the database says which still have a ticket (a database
     * without file_in_use yet has no transfers either) */
    const used = await must(supa.rpc('file_in_use', { p_names: gone.map(f => `${userId}/${f.name}`) }))
      .catch(e => (/file_in_use|PGRST202|Could not find the function/i.test(String(e && e.message)) ? [] : null));
    if (used === null) return 0;
    gone = inUseKept(gone, used, userId);
  }
  if (gone.length) await must(supa.storage.from('tickets').remove(gone.map(f => `${userId}/${f.name}`)));
  try { localStorage.setItem(key, String(now)); } catch (e) { /* private mode */ }
  return gone.length;
}

/* the site's default (null clears it), or one event's own limit (null = back to the site's) */
export const setSiteBuyLimit = (site, n) => saveSettings({ buyLimits: { [site]: Number(n) > 0 ? Number(n) : 0 } });
export const setEventBuyLimit = (eventKey, n) => saveSettings({ eventBuyLimits: { [eventKey]: Number(n) > 0 ? Number(n) : 0 } });

/* ---------------- Notes (the extension's docs/plans/whats-new-and-notes.md §6) ----------------
 * Personal notes are their writer's alone; bug, issue and idea notes are the
 * team's. The database (supabase/schema.sql check_note and its rules) decides
 * who may change what; these only say it in plain words. */

const noteSaid = e => {
  if (e && e.network) throw e;
  throw new Error(noteError(e && e.message));
};
const putNote = row => { const x = toNote(row); store.mutate(m => { (m.notes = m.notes || {})[x.id] = x; }); return x; };

/* fields: { kind, text, assignee, page } */
export async function addNote(fields) {
  const userId = me();
  const kind = KINDS.includes(fields && fields.kind) ? fields.kind : 'bug';
  const text = String((fields && fields.text) || '').trim();
  if (!text) throw new Error('Write something first.');
  const assignee = kind === 'personal' ? null : (fields.assignee || null);
  const row = await must(supa.from('notes').insert([{
    user_id: userId, kind, body: text.slice(0, 4000), assignee, page: String(fields.page || '').slice(0, 300) || null, app_version: APP_VERSION
  }]).select().single()).catch(noteSaid);
  return putNote(row);
}

/* the writer only: { kind, text } */
export async function editNote(id, fields) {
  me();
  const patch = {};
  if (fields && KINDS.includes(fields.kind)) patch.kind = fields.kind;
  if (fields && fields.text !== undefined) {
    const text = String(fields.text || '').trim();
    if (!text) throw new Error('Write something first.');
    patch.body = text.slice(0, 4000);
  }
  if (patch.kind === 'personal') patch.assignee = null;
  const row = await must(supa.from('notes').update(patch).eq('id', id).select().maybeSingle()).catch(noteSaid);
  if (!row) throw new Error('That note is gone, or only the person who wrote it can change it.');
  return putNote(row);
}

export async function deleteNote(id) {
  me();
  const rows = await must(supa.from('notes').delete().eq('id', id).select('id')).catch(noteSaid);
  if (!rows || !rows.length) throw new Error('Only the person who wrote it can delete it.');
  store.mutate(m => { delete (m.notes || {})[id]; });
}

/* anyone, on a shared note: userId or null (nobody) */
export async function assignNote(id, userId) {
  me();
  const row = await must(supa.from('notes').update({ assignee: userId || null }).eq('id', id).select().maybeSingle()).catch(noteSaid);
  if (!row) throw new Error('That note is gone.');
  return putNote(row);
}

/* anyone, on a shared note: done (fixed in 'extension 7.18.0' / 'app 1.0.0' / null) or open again */
export async function setNoteDone(id, done, fixedIn) {
  me();
  const patch = done ? { status: 'done', fixed_in: fixedIn || null } : { status: 'open', fixed_in: null };
  const row = await must(supa.from('notes').update(patch).eq('id', id).select().maybeSingle()).catch(noteSaid);
  if (!row) throw new Error('That note is gone.');
  return putNote(row);
}

