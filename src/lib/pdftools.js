/* ------------------------------------------------------------------
 * PDF tools (routes/PdfTools.svelte): any PDFs, nothing to do with a lot.
 * Pages picked from several files become one PDF (merge), or one file's
 * pages become several (split). Everything happens on the device: the
 * files are never sent anywhere.
 *
 * A page is { f, p }: the file's place in the list and the page's in it,
 * both from 0. A group is a list of pages, and every group is one PDF.
 *
 * The libraries come in through import() (lib/pdfkit.js), so the app does
 * not load them until a PDF is opened; the tests hand them in directly.
 * The rest is pure, except thumbs(), which draws on a canvas.
 * ------------------------------------------------------------------ */

const loadKit = () => import('./pdfkit.js');

/* -> how many pages a PDF has; a file that is not a PDF throws, in words */
export async function pageCount(data, kit = loadKit) {
  const { PDFDocument } = await kit();
  try {
    return (await PDFDocument.load(data, { ignoreEncryption: true })).getPageCount();
  } catch (e) {
    throw new Error('it is not a PDF that can be read');
  }
}

/* sources: [Uint8Array], groups: [[{ f, p }]] -> one PDF (Uint8Array) per group.
 * Each source is read once, however many groups take its pages. */
export async function makePdfs(sources, groups, kit = loadKit) {
  const { PDFDocument } = await kit();
  const loaded = new Map();
  const doc = async f => {
    if (!loaded.has(f)) loaded.set(f, PDFDocument.load(sources[f], { ignoreEncryption: true }));
    return loaded.get(f);
  };
  const out = [];
  for (const group of groups) {
    const pdf = await PDFDocument.create();
    for (const { f, p } of group) {
      const [page] = await pdf.copyPages(await doc(f), [p]);
      pdf.addPage(page);
    }
    out.push(await pdf.save());
  }
  return out;
}

/* Page numbers as typed, out of `total` (from 1): commas between files,
 * a dash for a run, a plus to join pages that are not next to each other.
 *   "1-2, 3, 4-10"  three files      "1+3, 2+4"  two files of two pages
 *   "5-"            page 5 to the end
 * -> [[index from 0]], one list per file; a mistake throws, in words */
export function parseRanges(text, total) {
  const parts = String(text || '').split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);
  if (!parts.length) throw new Error('Type the pages of each file, such as 1-2, 3, 4-10.');
  return parts.map(part => {
    const out = [];
    for (const bit of part.split('+').map(s => s.trim())) {
      const m = bit.match(/^(\d+)?\s*(?:([-–])\s*(\d+)?)?$/);
      if (!bit || !m || (!m[1] && !m[3])) throw new Error(`"${part}" is not pages: use numbers, such as 1-2 or 3.`);
      const from = m[1] ? Number(m[1]) : 1;
      const to = m[2] ? (m[3] ? Number(m[3]) : total) : from;
      for (const n of [from, to]) if (n < 1 || n > total) throw new Error(`There is no page ${n}: the pages go 1 to ${total}.`);
      if (to < from) throw new Error(`"${bit}" runs backwards: write the smaller page first.`);
      for (let n = from; n <= to; n++) out.push(n - 1);
    }
    return out;
  });
}

/* [a, b, c, d, e], 2 -> [[a, b], [c, d], [e]] */
export function everyN(list, n) {
  const k = Math.max(1, Math.floor(Number(n) || 1));
  const out = [];
  for (let i = 0; i < list.length; i += k) out.push(list.slice(i, i + k));
  return out;
}

/* files: [{ n: pages }] -> the pages of each file at `which` (from 1, or 'last') */
export function pageOfEach(files, which) {
  return files.flatMap((x, f) => {
    const p = which === 'last' ? x.n - 1 : Number(which) - 1;
    return p >= 0 && p < x.n ? [{ f, p }] : [];
  });
}

/* names in the order a person reads them: ticket-2 before ticket-10 */
export const byName = (a, b) => String(a || '').localeCompare(String(b || ''), undefined, { numeric: true, sensitivity: 'base' });

/* a file name with no extension and nothing a phone refuses in a name */
export function baseName(name) {
  return String(name || '').replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 60) || 'pages';
}

/* Small pictures of every page, drawn one after the other: onThumb(p, url)
 * as each is ready (an object URL: the caller revokes it). Stops early once
 * stop() says so (the file was removed). */
export async function thumbs(data, { width = 150, onThumb, stop = () => false } = {}, kit = loadKit) {
  const { pdfjs } = await kit();
  /* pdf.js hands the bytes to its worker and detaches them: a copy goes */
  const task = pdfjs.getDocument({ data: new Uint8Array(data).slice(), isEvalSupported: false, verbosity: 0 });
  const doc = await task.promise;
  try {
    const ratio = Math.min(2, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
    for (let i = 1; i <= doc.numPages && !stop(); i++) {
      const page = await doc.getPage(i);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: (width * ratio) / base.width });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
      const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', 0.8));
      page.cleanup();
      if (blob && !stop()) onThumb(i - 1, URL.createObjectURL(blob));
    }
  } finally {
    await task.destroy();
  }
}
