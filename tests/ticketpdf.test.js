/* Ticket PDFs: a page read as eBileta prints a ticket, the file name's order
 * number, and the event and sector picked for it. Everything here is made up
 * in the layout of a real eBileta PDF; no real ticket is ever kept in the repo. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { pageTexts, splitPages, mergePdfs, readPdfs, parseTicketPage, orderRefFromName, matchEvent, matchSector } from '../src/lib/ticketpdf.js';

const kit = async () => ({ pdfjs, PDFDocument });
const HOLDER = 'Testa Personi';
const page = n => [
  'UEFA NATIONS LEAGUE', 'Air Albania Stadium', 'Shqiperi - Andorra', 'Data: 14 nëntor 2026 Ora: 20.45',
  'Pozicioni', `Rreshti K Vendi ${n}`, HOLDER, 'LEK 3 000,00 + bank fee LEK 90,00',
  'Hyrja/Entrance', 'TRIBUNA W105', '1.11.26, 09:12#e paradites-INTERNET', `Serial: ALB 10000${n}`,
  'BILETA LEXOHET NGA TELEFONI JUAJ PERSONAL'
].join('\n');

test('a page reads as eBileta prints a ticket, and the holder\'s name is never kept', () => {
  const p = parseTicketPage(page(7));
  assert.deepEqual(p, {
    title: 'Shqiperi - Andorra', competition: 'UEFA NATIONS LEAGUE', venue: 'Air Albania Stadium', eventAt: '2026-11-14T20:45',
    sectorText: 'TRIBUNA W105', row: 'K', seat: '7', serial: 'ALB 100007', price: 3000, fee: 90, currency: 'ALL', boughtOn: '2026-11-01', ok: true
  });
  assert.doesNotMatch(JSON.stringify(p), /Testa|Personi/);
});

test('prices: the face value and the fee apart; thousands with a dot or a space, no fee, euro', () => {
  const p = parseTicketPage('LEK 2 500,00 + bank fee LEK 75,00');
  assert.deepEqual([p.price, p.fee], [2500, 75]);
  assert.deepEqual([parseTicketPage('LEK 2.500,00').price, parseTicketPage('LEK 2.500,00').fee], [2500, 0]);
  const eur = parseTicketPage('EUR 25,00 + bank fee EUR 1,50');
  assert.deepEqual([eur.price, eur.fee, eur.currency], [25, 1.5, 'EUR']);
  assert.equal(parseTicketPage('no price here').price, null);
});

test('every Albanian month; a date with no time; a page that is no ticket', () => {
  const months = ['janar', 'shkurt', 'mars', 'prill', 'maj', 'qershor', 'korrik', 'gusht', 'shtator', 'tetor', 'nëntor', 'dhjetor'];
  months.forEach((m, i) => assert.equal(parseTicketPage(`X - Y\nData: 3 ${m} 2027 Ora: 9.05`).eventAt, `2027-${String(i + 1).padStart(2, '0')}-03T09:05`));
  assert.equal(parseTicketPage('X - Y\nData: 03.12.2027').eventAt, '2027-12-03');
  assert.equal(parseTicketPage('X - Y\nData: 3 nomonth 2027').eventAt, '');
  const receipt = parseTicketPage('Faleminderit per blerjen\nTotali LEK 12 360,00');
  assert.equal(receipt.ok, false, 'no serial and no seat: not a ticket');
});

test('the order number comes from eBileta\'s file name', () => {
  assert.equal(orderRefFromName('tickets-xy12ab34cd.pdf'), 'XY12AB34CD');
  assert.equal(orderRefFromName('C:\\Downloads\\Tickets-xy12ab34.PDF'), 'XY12AB34');
  assert.equal(orderRefFromName('scan.pdf'), '');
});

test('the event: the same name on the same day, else none', () => {
  const at = (d, h = 20) => new Date(2026, 10, d, h, 45).getTime();
  const events = [
    { key: 'ebileta:1', title: 'Shqiperi - Andorra', info: { name: 'Shqiperi - Andorra' }, time: at(14) },
    { key: 'ebileta:2', title: 'Shqiperi - Andorra U21', info: { name: 'Shqiperi - Andorra U21' }, time: at(10) },
    { key: 'ebileta:3', title: 'Kosova - Suedi', info: { name: 'Kosova - Suedi' }, time: at(14) }
  ];
  const p = parseTicketPage(page(1));
  assert.equal(matchEvent(p, events).key, 'ebileta:1');
  assert.equal(matchEvent(Object.assign({}, p, { eventAt: '' }), events), null, 'two events by that name, no date: unsure');
  assert.equal(matchEvent(Object.assign({}, p, { eventAt: '2026-11-20T20:45' }), events), null, 'not on that day');
  assert.equal(matchEvent(Object.assign({}, p, { title: '' }), events), null);
  assert.equal(matchEvent(p, [{ key: 'e', title: 'SHQIPËRI – ANDORRA', info: {}, time: null }]).key, 'e', 'folded, and an event with no date of its own');
});

test('the sector: its code as a word of what is printed, else its whole name', () => {
  const sectors = [{ id: '1', code: 'W105', name: 'Tribuna Perendimore 105' }, { id: '2', code: 'W106', name: 'W106' }, { id: '3', code: 'E1', name: 'Lindje' }];
  assert.equal(matchSector('TRIBUNA W105', sectors).id, '1');
  assert.equal(matchSector('Lindje', sectors).id, '3');
  assert.equal(matchSector('TRIBUNA W107', sectors), null);
  assert.equal(matchSector('', sectors), null);
  assert.equal(matchSector('W105 W106', sectors), null, 'two codes: unsure');
});

test('a PDF of three tickets: three files, each read back as its own ticket', async () => {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const n of [1, 2, 3]) {
    const pg = doc.addPage([300, 460]);
    page(n).split('\n').forEach((line, i) => pg.drawText(line, { x: 16, y: 440 - i * 16, size: 8, font }));
  }
  const bytes = await doc.save();
  const texts = await pageTexts(bytes, kit);
  assert.equal(texts.length, 3);
  assert.deepEqual(texts.map(t => parseTicketPage(t).serial), ['ALB 100001', 'ALB 100002', 'ALB 100003']);
  assert.equal(parseTicketPage(texts[0]).eventAt, '2026-11-14T20:45', 'ë survives the round trip');
  const files = await splitPages(bytes, kit);
  assert.equal(files.length, 3);
  const second = await pageTexts(files[1], kit);
  assert.equal(second.length, 1);
  assert.equal(parseTicketPage(second[0]).seat, '2');
  assert.ok(bytes.length > 0, 'the bytes handed in are still there after reading');
});

test('one PDF per ticket: the files read as one list of pages, numbered on, in name order', async () => {
  const one = async (...ns) => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    for (const n of ns) {
      const pg = doc.addPage([300, 460]);
      page(n).split('\n').forEach((line, i) => pg.drawText(line, { x: 16, y: 440 - i * 16, size: 8, font }));
    }
    return doc.save();
  };
  const list = [
    { name: 'ticket-10.pdf', data: await one(4) },
    { name: 'ticket-2.pdf', data: await one(2, 3) },
    { name: 'broken.pdf', data: new Uint8Array([1, 2, 3]) },
    { name: 'Ticket-1.pdf', data: await one(1) }
  ];
  const r = await readPdfs(list, {}, kit);
  assert.deepEqual(r.pages.map(x => [x.page, x.file, x.filePage]), [
    [1, 'Ticket-1.pdf', 1], [2, 'ticket-2.pdf', 1], [3, 'ticket-2.pdf', 2], [4, 'ticket-10.pdf', 1]
  ], 'ticket-2 before ticket-10, whatever the case');
  assert.deepEqual(r.pages.map(x => parseTicketPage(x.text).serial), ['ALB 100001', 'ALB 100002', 'ALB 100003', 'ALB 100004']);
  assert.equal(parseTicketPage((await pageTexts(r.pages[2].bytes, kit))[0]).seat, '3', 'each page is its own file');
  assert.deepEqual(r.read.map(x => x.name), ['Ticket-1.pdf', 'ticket-2.pdf', 'ticket-10.pdf']);
  assert.deepEqual(r.failed.map(x => x.name), ['broken.pdf'], 'a file that cannot be read is named, and the rest still are');
  assert.ok(r.failed[0].why);

  const more = await readPdfs([{ name: 'ticket-11.pdf', data: await one(5) }], { from: 4 }, kit);
  assert.deepEqual(more.pages.map(x => x.page), [5], 'PDFs added later go on after the pages in');
  assert.deepEqual(await readPdfs([], {}, kit), { pages: [], read: [], failed: [] });
});

test('a lot saved as one PDF: every page of each file, in the order given', async () => {
  const one = async (...ns) => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    for (const n of ns) {
      const pg = doc.addPage([300, 460]);
      page(n).split('\n').forEach((line, i) => pg.drawText(line, { x: 16, y: 440 - i * 16, size: 8, font }));
    }
    return doc.save();
  };
  const files = [await one(3), await one(1, 2), await one(4)];
  const bytes = await mergePdfs(files, kit);
  const texts = await pageTexts(bytes, kit);
  assert.deepEqual(texts.map(t => parseTicketPage(t).serial), ['ALB 100003', 'ALB 100001', 'ALB 100002', 'ALB 100004'], 'the order given, not sorted');
  assert.equal((await pageTexts(await mergePdfs([files[0]], kit), kit)).length, 1, 'one ticket is one page');
  await assert.rejects(mergePdfs([files[0], new Uint8Array([1, 2, 3]), files[2]], kit), e => e.index === 1, 'an unreadable file stops it, by its place');
});
