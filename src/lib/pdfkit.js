/* The two PDF libraries, in one chunk that is loaded only when a ticket PDF
 * is opened (lib/ticketpdf.js imports this file with import()), and kept out
 * of the offline cache (vite.config.js). The legacy build of pdf.js, so older
 * phones read PDFs too; its worker is a file of its own (?url). */
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerSrc from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { PDFDocument } from 'pdf-lib';

pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

export { pdfjs, PDFDocument };
