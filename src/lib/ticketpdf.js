/* ------------------------------------------------------------------
 * Ticket PDFs: one page is one ticket.
 *
 * pageTexts() reads the text of every page (pdf.js), splitPages() cuts the
 * PDF into one file per page (pdf-lib), readPdfs() does both for several
 * PDFs as one list of pages, and parseTicketPage() reads one page's text as
 * eBileta's tickets (t-ticket) print it:
 *
 *   UEFA NATIONS LEAGUE                     competition
 *   Air Albania Stadium                     venue
 *   Shqiperi - Andorra                      title
 *   Data: 14 nëntor 2026 Ora: 20.45         when (Albanian month names)
 *   Pozicioni / Rreshti O Vendi 1           row, seat
 *   (the holder's name)                     never read into anything
 *   LEK 2 500,00 + bank fee LEK 75,00       price: the face value, 2 500 lek; fee: 75 lek, apart
 *   Hyrja/Entrance / TRIBUNA W105           sector as printed
 *   1.11.26, 09:12#e paradites-INTERNET     when it was bought
 *   Serial: ALB 100001                      the ticket's number
 *
 * matchEvent() and matchSector() pick the tracked event and sector it is
 * for; both give null when unsure, and everything stays editable.
 *
 * The libraries come in through import() (lib/pdfkit.js), so the app does
 * not load them until a PDF is opened; the tests hand them in directly.
 * Everything else here is pure.
 * ------------------------------------------------------------------ */

const loadKit = () => import('./pdfkit.js');

/* -> [text of page 1, text of page 2, …], one line per text item */
export async function pageTexts(data, kit = loadKit) {
  const { pdfjs } = await kit();
  /* pdf.js hands the bytes to its worker and detaches them: a copy goes */
  const task = pdfjs.getDocument({ data: new Uint8Array(data).slice(), isEvalSupported: false, disableFontFace: true, verbosity: 0 });
  const doc = await task.promise;
  try {
    const out = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      out.push(content.items.map(x => String(x.str || '').trim()).filter(Boolean).join('\n'));
    }
    return out;
  } finally {
    await task.destroy();
  }
}

/* -> one PDF (Uint8Array) per page, in page order */
export async function splitPages(data, kit = loadKit) {
  const { PDFDocument } = await kit();
  const src = await PDFDocument.load(data, { ignoreEncryption: true });
  const out = [];
  for (const i of src.getPageIndices()) {
    const doc = await PDFDocument.create();
    const [page] = await doc.copyPages(src, [i]);
    doc.addPage(page);
    out.push(await doc.save());
  }
  return out;
}

/* Several PDFs -> one (a lot's tickets, saved together): every page of each,
 * in the order given. A file that cannot be read stops it, by its place in
 * the list: a file with a ticket missing is worse than none.
 * list: [Uint8Array] -> Uint8Array */
export async function mergePdfs(list, kit = loadKit) {
  const { PDFDocument } = await kit();
  const out = await PDFDocument.create();
  for (let i = 0; i < list.length; i++) {
    let src;
    try { src = await PDFDocument.load(list[i], { ignoreEncryption: true }); }
    catch (e) { throw Object.assign(new Error(`PDF ${i + 1} could not be read`), { index: i }); }
    for (const page of await out.copyPages(src, src.getPageIndices())) out.addPage(page);
  }
  return out.save();
}

/* Several PDFs as one lot (a site that sends one PDF per ticket): every
 * page of every file, the files in name order (ticket-2 before ticket-10),
 * numbered on from one file to the next, after `from` pages already in.
 * A file that cannot be read is left out and named; the rest still are.
 * list: [{ name, data, … }] -> { pages: [{ bytes, text, page, file, filePage }],
 * read: the list's files that were read, failed: [{ name, why }] } */
export async function readPdfs(list, { from = 0 } = {}, kit = loadKit) {
  const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { numeric: true, sensitivity: 'base' });
  const pages = [], read = [], failed = [];
  for (const f of [...(list || [])].sort(byName)) {
    try {
      const [texts, files] = await Promise.all([pageTexts(f.data, kit), splitPages(f.data, kit)]);
      if (!files.length) throw new Error('it has no pages');
      files.forEach((bytes, i) => pages.push({ bytes, text: texts[i] || '', page: from + pages.length + 1, file: f.name, filePage: i + 1 }));
      read.push(f);
    } catch (e) {
      failed.push({ name: f.name, why: (e && e.message) || String(e) });
    }
  }
  return { pages, read, failed };
}

const MONTHS ={ janar: 1, shkurt: 2, mars: 3, prill: 4, maj: 5, qershor: 6, korrik: 7, gusht: 8, shtator: 9, tetor: 10, nentor: 11, dhjetor: 12 };
const CURRENCY = { LEK: 'ALL', ALL: 'ALL', EUR: 'EUR', '€': 'EUR' };
const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const words = s => fold(s).replace(/[^a-z0-9]+/g, ' ').trim();
const pad = n => String(n).padStart(2, '0');
/* "2 500,00" or "2.500,00" -> 2500 */
const amountOf = s => {
  const n = Number(String(s || '').replace(/[\s. ]/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};
const MONEY = '(LEK|ALL|EUR|€)\\s*(\\d[\\d .\\u00a0]*,\\d{2})';

/* one page's text -> { title, competition, venue, eventAt, sectorText, row, seat, serial, price, fee, currency, boughtOn, ok }
 * price: the face value printed; fee: the fee printed beside it (0: none), both in currency.
 * eventAt: "2026-10-06T20:45", local time as printed ("" when none); boughtOn: "2026-10-05".
 * ok: it reads as a ticket (a serial, or a row and a seat). */
export function parseTicketPage(text) {
  const lines = String(text || '').split(/\r?\n/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const out = { title: '', competition: '', venue: '', eventAt: '', sectorText: '', row: '', seat: '', serial: '', price: null, fee: 0, currency: '', boughtOn: '', ok: false };

  const di = lines.findIndex(l => /^data\s*:/i.test(l));
  if (di >= 0) {
    const m = /^data\s*:\s*(\d{1,2})[\s./-]+([^\s./-]+)[\s./-]+(\d{4})(?:.*?\bora\s*:?\s*(\d{1,2})[.:h](\d{2}))?/i.exec(lines[di]);
    const month = m ? (/^\d+$/.test(m[2]) ? Number(m[2]) : MONTHS[fold(m[2])]) : 0;
    if (m && month >= 1 && month <= 12 && Number(m[1]) >= 1 && Number(m[1]) <= 31) {
      out.eventAt = `${m[3]}-${pad(month)}-${pad(m[1])}` + (m[4] ? `T${pad(m[4])}:${m[5]}` : '');
    }
    /* above the date: the competition, the venue and the match, the match last */
    const head = lines.slice(0, di);
    let ti = -1;
    for (let i = head.length - 1; i >= 0; i--) if (/\s[-–]\s|\svs\.?\s/i.test(head[i])) { ti = i; break; }
    if (ti < 0) ti = head.length - 1;
    if (ti >= 0) out.title = head[ti];
    const rest = head.filter((_, i) => i !== ti);
    const vi = rest.findIndex(l => /stadium|stadiumi|arena|stadion|pallati|sheshi|fusha/i.test(l));
    if (vi >= 0) out.venue = rest[vi];
    const others = rest.filter((_, i) => i !== vi);
    out.competition = others[0] || '';
    if (vi < 0 && others[1]) out.venue = others[1];
  }

  const rs = /\brreshti\s+(\S+)\s+vendi\s+(\S+)/i.exec(lines.join('\n')) || /\brow\s+(\S+)\s+seat\s+(\S+)/i.exec(lines.join('\n'));
  if (rs) { out.row = rs[1]; out.seat = rs[2]; }

  const money = new RegExp(MONEY + '(?:\\s*\\+\\s*bank\\s*fee\\s*(?:LEK|ALL|EUR|€)?\\s*(\\d[\\d .\\u00a0]*,\\d{2}))?', 'i').exec(lines.join('\n'));
  if (money) {
    const face = amountOf(money[2]);
    const fee = money[3] ? amountOf(money[3]) : 0;
    if (face !== null) {
      out.price = Math.round(face * 100) / 100;
      out.fee = Math.round((fee || 0) * 100) / 100;
      out.currency = CURRENCY[money[1].toUpperCase()] || 'ALL';
    }
  }

  const se = lines.map(l => /^serial\s*:?\s*([A-Z0-9][A-Z0-9 /-]*[A-Z0-9])$/i.exec(l)).find(Boolean);
  if (se) out.serial = se[1].replace(/\s+/g, ' ');

  const hi = lines.findIndex(l => /^hyrja\b/i.test(l));
  if (hi >= 0 && lines[hi + 1] && !/^(serial|data|rreshti)\b/i.test(lines[hi + 1])) out.sectorText = lines[hi + 1];
  else {
    const s = lines.find(l => /^(tribuna|tribune|sektori|sektor|sector)\b/i.test(l));
    if (s) out.sectorText = s;
  }

  /* the sale's own stamp: "1.11.26, 09:12#e paradites-INTERNET" */
  const bo = lines.map(l => /^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4}),\s*\d{1,2}:\d{2}/.exec(l)).find(Boolean);
  if (bo && Number(bo[2]) >= 1 && Number(bo[2]) <= 12) out.boughtOn = `${bo[3].length === 2 ? '20' + bo[3] : bo[3]}-${pad(bo[2])}-${pad(bo[1])}`;

  out.ok = !!(out.serial || (out.row && out.seat));
  return out;
}

/* "tickets-xy12ab34cd.pdf" -> "XY12AB34CD": eBileta names the file after the order */
export function orderRefFromName(name) {
  const base = String(name || '').replace(/^.*[\\/]/, '').replace(/\.pdf$/i, '').trim();
  const m = /^(?:tickets?|bileta|biletat)[-_ ]+([a-z0-9]{6,20})$/i.exec(base);
  return m ? m[1].toUpperCase() : '';
}

const dayOf = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const close = (a, b) => !!a && !!b && a.length >= 5 && b.length >= 5 && (a === b || a.includes(b) || b.includes(a));

/* the tracked event a page is for: the same name (folded), on the same day
 * when both have one. events: [{ key, title, info: { name }, time }] -> one of them, or null */
export function matchEvent(parsed, events) {
  const t = words(parsed && parsed.title);
  if (!t) return null;
  const day = parsed.eventAt ? parsed.eventAt.slice(0, 10) : '';
  const hits = (events || []).filter(ev => {
    if (!close(t, words(ev.info && ev.info.name)) && !close(t, words(ev.title))) return false;
    return !day || ev.time === null || ev.time === undefined || dayOf(ev.time) === day;
  });
  return hits.length === 1 ? hits[0] : null;
}

/* the event's sector for "TRIBUNA E206": its code as a word of it, else its
 * whole name. sectors: [{ id, code, name }] -> one of them, or null */
export function matchSector(sectorText, sectors) {
  const t = words(sectorText);
  if (!t) return null;
  const toks = t.split(' ');
  const list = sectors || [];
  const byCode = list.filter(s => { const c = words(s.code); return !!c && (c === t || (!c.includes(' ') && toks.includes(c))); });
  if (byCode.length === 1) return byCode[0];
  if (byCode.length > 1) return null;
  const byName = list.filter(s => words(s.name) === t);
  return byName.length === 1 ? byName[0] : null;
}
