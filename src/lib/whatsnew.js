/* "App updated to …" once per version (the extension's docs/plans/
 * whats-new-and-notes.md §5): the version last shown on this phone, in
 * localStorage. A first use records it silently. */
import { SK } from './sk.js';
import { APP_VERSION } from './version.js';

export const SEEN_KEY = 'st.seenVersion';
const read = () => { try { return localStorage.getItem(SEEN_KEY); } catch (e) { return null; } };
const write = v => { try { localStorage.setItem(SEEN_KEY, v); } catch (e) { /* private mode */ } };

/* -> true when the "updated" toast should show now (and records it as shown) */
export function updatedNow(version = APP_VERSION) {
  const seen = read();
  if (!seen) { write(version); return false; }
  if (!SK.whatsnew.unseen(seen, version)) return false;
  write(version);
  return true;
}

export const markSeen = (version = APP_VERSION) => write(version);
