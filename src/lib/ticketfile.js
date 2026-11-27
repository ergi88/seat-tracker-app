/* A ticket's PDF on the phone: open it, save it, or share it on (WhatsApp,
 * mail, AirDrop). The links are short-lived and the file is fetched only
 * when asked for; lib/actions.js is what reaches the bucket. */
import { ticketFileUrl, ticketFile } from './actions.js';

/* the tab opens on the tap itself, or the phone blocks it as a pop-up */
export async function viewTicket(id) {
  const w = window.open('', '_blank');
  try {
    const { url } = await ticketFileUrl(id);
    if (w) w.location.href = url; else location.href = url;
  } catch (e) {
    if (w) w.close();
    throw e;
  }
}

function save(url, name) {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
}

export async function downloadTicket(id) {
  const { url, name } = await ticketFileUrl(id, { download: true });
  save(url, name);
}

/* Fetching the file can take longer than the phone keeps the tap for, and
 * sharing needs that tap: the file is kept, and a second tap shares it.
 * -> 'shared' | 'again' (tap once more) | 'saved' (no sharing here: downloaded) | 'cancelled' */
const ready = new Map();
export async function shareTicket(id) {
  let file = ready.get(id);
  if (!file) {
    file = await ticketFile(id);
    ready.set(id, file);
    setTimeout(() => ready.delete(id), 120000);
  }
  if (!(navigator.canShare && navigator.canShare({ files: [file] }))) {
    const url = URL.createObjectURL(file);
    save(url, file.name);
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return 'saved';
  }
  try {
    await navigator.share({ files: [file], title: file.name });
    ready.delete(id);
    return 'shared';
  } catch (e) {
    if (e && e.name === 'AbortError') return 'cancelled';
    if (e && e.name === 'NotAllowedError') return 'again';
    throw e;
  }
}

/* a page not saved yet (New Lot), from its bytes */
export function viewBytes(bytes) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/* a chosen file -> its bytes */
export const bytesOf = async file => new Uint8Array(await file.arrayBuffer());
