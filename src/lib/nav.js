/* ------------------------------------------------------------------
 * The app's sections and their badges, for the bottom tab bar (phones)
 * and the sidebar (tablets and up), so both always count the same.
 *
 * Badges carry a severity: crit (the double-sale alarm), warn (what needs
 * you), info (alerts not seen yet, lots handed to you).
 * ------------------------------------------------------------------ */

export const TABS = [
  { name: 'now', label: 'Now', icon: 'now' },
  { name: 'events', label: 'Events', icon: 'events' },
  { name: 'inventory', label: 'Inventory', icon: 'ticket' },
  { name: 'money', label: 'Money', icon: 'money' },
  { name: 'inbox', label: 'Inbox', icon: 'inbox' }
];

/* the tab a route belongs to; the sidebar has Settings of its own (settings: true) */
export function activeTab(route, lastTab, settings = false) {
  if (['event', 'add', 'map', 'vg'].includes(route.name)) return 'events';
  if (route.name === 'tickets' || route.name === 'pdf') return 'inventory';
  if (['settings', 'accounts', 'venues', 'whatsnew'].includes(route.name)) return settings ? 'settings' : lastTab;
  return route.name;
}

/* { now, inventory, inbox }: { n, sev, label } or null */
export function badgesOf(store) {
  const v = store.view;
  if (!v) return {};
  const attention = v.attention.length;
  /* tickets the double-sale alarm has: sold, still on another active listing */
  const atRisk = v.vital ? v.vital.tickets : 0;
  /* alerts not seen yet, and lots a teammate hands you (waiting for Accept / Decline) */
  const offers = v.transfers ? v.transfers.in.length : 0;
  const seen = Number(store.deviceSettings.inboxSeen || 0);
  const unread = (v.alerts.length ? v.alerts.filter(a => a.id > seen).length : 0) + offers;
  const short = n => (n > 9 ? '9+' : String(n));
  return {
    now: attention ? { n: short(attention), sev: 'warn', label: `${attention} need${attention === 1 ? 's' : ''} attention` } : null,
    inventory: atRisk ? { n: short(atRisk), sev: 'crit', label: `${atRisk} at risk of selling twice` } : null,
    inbox: unread ? { n: short(unread), sev: 'info', label: `${unread} new` } : null
  };
}
