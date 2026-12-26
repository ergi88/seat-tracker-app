/* ------------------------------------------------------------------
 * Venue drawings (docs/plans/venue-maps.md in the extension, 2026-12-23).
 *
 * The drawings are data now, not code: the team's venue_maps rows, synced
 * into the mirror (m.maps, as stored) like the rest of the team's data, so
 * a new venue's map needs no deploy. Their source is the extension's
 * supabase/maps/<id>.json; the format and the pure parts (check, revive,
 * match) are SK.maps (core/maps.js, shared). Only Air Albania's drawing is
 * in this (public) repo, for ?demo and the tests (src/shared/maps/).
 *
 *   mapsOf(mirror)        the mirror's drawings as StadiumMap draws them; one
 *                         that fails SK.maps.check is left out, never drawn
 *   venueFor(event, maps) the drawing an event is in
 * ------------------------------------------------------------------ */
import { SK } from './sk.js';

export function mapsOf(mirror) {
  const rows = (mirror && mirror.maps) || {};
  return Object.values(rows).map(d => SK.maps.load(d)).filter(Boolean)
    .sort((a, b) => String(a.name || a.id).localeCompare(String(b.name || b.id)));
}

/* Once known on this device, an event keeps its venue, so sectors a site
 * drops later (eBileta takes sold-out ones off) can never take the map away. */
const KEEP = 'sk.venue.';
function remembered(key) {
  try { return key && typeof localStorage !== 'undefined' ? localStorage.getItem(KEEP + key) : null; } catch (e) { return null; }
}
function remember(key, id) {
  try { if (key && typeof localStorage !== 'undefined' && localStorage.getItem(KEEP + key) !== id) localStorage.setItem(KEEP + key, id); } catch (e) { /* private mode */ }
}

/* The team's venue naming its drawing (Settings → Venues, Drawn map)
 * decides, exactly; else the drawing is known from the event's sectors
 * (SK.maps.match), among the drawings of the event's site. */
export function venueFor(event, maps) {
  if (!event) return null;
  const all = maps || [];
  const mapId = event.venue && (event.venue.mapId || event.venue.map_id);
  const drawn = SK.maps.byId(all, mapId);
  if (drawn) return drawn;
  if (!event.sectors || !event.sectors.length) return null;
  const forSite = SK.maps.forSite(all, event.site);
  const found = SK.maps.match(event, forSite) || forSite.find(v => v.id === remembered(event.key)) || null;
  if (found) remember(event.key, found.id);
  return found;
}
