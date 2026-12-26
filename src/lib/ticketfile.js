/* A ticket's PDF on the phone: open it, save it, or share it on (WhatsApp,
 * mail, AirDrop). The links are short-lived and the file is fetched only
 * when asked for; lib/actions.js is what reaches the bucket. */
import { ticketFileUrl, ticketFile, ticketPdfs } from './actions.js';
import { mergePdfs } from './ticketpdf.js';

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

/* A whole lot's tickets as one PDF, one page after the next in the order
 * given, saved as a file (a phone puts it in its downloads, or asks where).
 * Tickets with no PDF (a mobile transfer, not come yet, deleted after the
 * event) are left out. -> { saved: how many tickets, none: how many left out } */
export async function downloadLotPdf(ids, title) {
  const { files, none } = await ticketPdfs(ids);
  if (!files.length) throw new Error('None of these tickets has its PDF.');
  let bytes;
  try { bytes = await mergePdfs(files.map(f => f.bytes)); }
  catch (e) { throw new Error(Number.isInteger(e.index) ? `The PDF of ticket ${e.index + 1} could not be read, so nothing was saved.` : e.message); }
  const slug = String(title || 'lot').normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'lot';
  saveBytes(bytes, `tickets-${slug}.pdf`);
  return { saved: files.length, none: none.length };
}

/* ---------------- any PDF made here (PDF tools, a lot as one file) ---------------- */

/* a PDF's bytes saved as a file (a phone puts it in its downloads, or asks where) */
export function saveBytes(bytes, name) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  save(url, name);
  /* a phone may take a while to start saving it */
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/* a PDF's bytes as a file to share */
export const pdfFile = (bytes, name) => new File([bytes], name, { type: 'application/pdf' });

/* whether this device can share these files (phones mostly; not every desktop) */
export const canShareFiles = files => !!(navigator.canShare && files.length && navigator.canShare({ files }));

/* the phone's share sheet (WhatsApp, mail, Save to Files…), on the tap itself
 * -> 'shared' | 'cancelled' | 'again' (the tap ran out: tap once more) */
export async function shareFiles(files, title) {
  try {
    await navigator.share({ files, title });
    return 'shared';
  } catch (e) {
    if (e && e.name === 'AbortError') return 'cancelled';
    if (e && e.name === 'NotAllowedError') return 'again';
    throw e;
  }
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
