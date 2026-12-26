/* PDF tools (src/lib/pdftools.js): merge pages of several PDFs, split one
 * into several, and the page numbers as typed. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { pageCount, makePdfs, parseRanges, everyN, pageOfEach, byName, baseName } from '../src/lib/pdftools.js';
import { pageTexts } from '../src/lib/ticketpdf.js';

const kit = async () => ({ pdfjs, PDFDocument });

/* a PDF whose pages say what they are: "A1", "A2"… */
async function pdf(tag, n) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= n; i++) doc.addPage([200, 280]).drawText(`${tag}${i}`, { x: 20, y: 240, size: 14, font });
  return doc.save();
}
const textsOf = async bytes => pageTexts(bytes, kit);

test('a posttick lot: three two-page PDFs, page 1 of each merged into one PDF of three', async () => {
  const sources = [await pdf('A', 2), await pdf('B', 2), await pdf('C', 2)];
  const files = await Promise.all(sources.map(async d => ({ n: await pageCount(d, kit) })));
  assert.deepEqual(files.map(x => x.n), [2, 2, 2]);
  const picks = pageOfEach(files, '1');
  assert.deepEqual(picks, [{ f: 0, p: 0 }, { f: 1, p: 0 }, { f: 2, p: 0 }]);
  const [one] = await makePdfs(sources, [picks], kit);
  assert.deepEqual(await textsOf(one), ['A1', 'B1', 'C1']);
  assert.deepEqual(pageOfEach(files, 'last').map(x => x.p), [1, 1, 1]);
  assert.deepEqual(pageOfEach([{ n: 1 }, { n: 3 }], '3'), [{ f: 1, p: 2 }], 'a file with no such page is left out');
});

test('a ten-page PDF split as typed, every page, and every 3', async () => {
  const src = [await pdf('P', 10)];
  const pages = Array.from({ length: 10 }, (_, p) => ({ f: 0, p }));
  const typed = parseRanges('1-2, 3, 4-10', 10).map(g => g.map(i => pages[i]));
  const out = await makePdfs(src, typed, kit);
  assert.deepEqual(await Promise.all(out.map(textsOf)), [['P1', 'P2'], ['P3'], ['P4', 'P5', 'P6', 'P7', 'P8', 'P9', 'P10']]);
  assert.equal((await makePdfs(src, everyN(pages, 1), kit)).length, 10);
  const threes = await makePdfs(src, everyN(pages, 3), kit);
  assert.deepEqual(await Promise.all(threes.map(async b => (await textsOf(b)).length)), [3, 3, 3, 1]);
  const joined = await makePdfs(src, [parseRanges('1+3+5', 10)[0].map(i => pages[i])], kit);
  assert.deepEqual(await textsOf(joined[0]), ['P1', 'P3', 'P5']);
});

test('pages of several files in one group keep the order given', async () => {
  const src = [await pdf('A', 2), await pdf('B', 1)];
  const [b] = await makePdfs(src, [[{ f: 1, p: 0 }, { f: 0, p: 1 }, { f: 0, p: 0 }]], kit);
  assert.deepEqual(await textsOf(b), ['B1', 'A2', 'A1']);
});

test('page numbers as typed: runs, joins, to the end, and mistakes in words', () => {
  assert.deepEqual(parseRanges('1-2, 3, 4-6', 6), [[0, 1], [2], [3, 4, 5]]);
  assert.deepEqual(parseRanges('1+3; 2+4', 4), [[0, 2], [1, 3]]);
  assert.deepEqual(parseRanges('5-', 7), [[4, 5, 6]], 'a dash with no end goes to the last page');
  assert.deepEqual(parseRanges('-2', 7), [[0, 1]]);
  assert.deepEqual(parseRanges(' 2 – 3 ', 7), [[1, 2]], 'an en dash and spaces too');
  assert.throws(() => parseRanges('', 5), /Type the pages/);
  assert.throws(() => parseRanges('1-9', 5), /no page 9/);
  assert.throws(() => parseRanges('0', 5), /no page 0/);
  assert.throws(() => parseRanges('4-2', 5), /backwards/);
  assert.throws(() => parseRanges('a', 5), /not pages/);
  assert.throws(() => parseRanges('1++2', 5), /not pages/);
});

test('every N, names in reading order, safe file names', () => {
  assert.deepEqual(everyN([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(everyN([1, 2], 0), [[1], [2]], 'never fewer than one a file');
  assert.deepEqual(['ticket-10.pdf', 'Ticket-2.pdf', 'ticket-1.pdf'].sort(byName), ['ticket-1.pdf', 'Ticket-2.pdf', 'ticket-10.pdf']);
  assert.equal(baseName('Max Amini: row 5.PDF'), 'Max Amini- row 5');
  assert.equal(baseName(''), 'pages');
});

test('a file that is not a PDF says so', async () => {
  await assert.rejects(pageCount(new Uint8Array([1, 2, 3]), kit), /not a PDF/);
});
