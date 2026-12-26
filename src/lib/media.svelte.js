/* ------------------------------------------------------------------
 * The window's size class, for what CSS alone can't decide (how a sheet
 * opens, whether the page makes room for it). The same breakpoints as
 * app.css: phone < 768 <= tablet < 1024 <= desktop; dock: >= 1280, where a
 * sheet sits beside the page instead of over it.
 * ------------------------------------------------------------------ */

/* fine: a mouse or a trackpad (not a touch screen), for what only a desktop gets */
const Q = { wide: '(min-width: 768px)', desktop: '(min-width: 1024px)', dock: '(min-width: 1280px)', fine: '(hover: hover) and (pointer: fine)' };

class Media {
  wide = $state(false);
  desktop = $state(false);
  dock = $state(false);
  fine = $state(false);
  constructor() {
    if (typeof matchMedia === 'undefined') return;
    for (const [k, q] of Object.entries(Q)) {
      const m = matchMedia(q);
      this[k] = m.matches;
      m.addEventListener('change', e => { this[k] = e.matches; });
    }
  }
}

export const media = new Media();

/* sheets that ask one thing: a dialog in the middle on wide screens, not a side panel */
export const DIALOGS = new Set(['mute', 'deleteRequest', 'deleteListing', 'message', 'account', 'merge', 'name', 'eventImage']);

/* how a sheet of this kind opens now: 'bottom' (phones), 'dialog', 'panel' (over the page) or 'dock' (beside it) */
export function sheetMode(kind) {
  if (!media.wide) return 'bottom';
  if (DIALOGS.has(kind)) return 'dialog';
  return media.dock ? 'dock' : 'panel';
}
