import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';

// Point the worker at the static copy in /public — always resolves correctly in Vite.
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

// ─── Shared PDF.js loader ─────────────────────────────────────────────────────
const docCache = new WeakMap<Uint8Array, pdfjsLib.PDFDocumentProxy>();

export async function getOrLoadPdfJsDoc(pdfBytes: Uint8Array): Promise<pdfjsLib.PDFDocumentProxy> {
  if (docCache.has(pdfBytes)) return docCache.get(pdfBytes)!;
  const loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice(0) });
  const doc = await loadingTask.promise;
  docCache.set(pdfBytes, doc);
  return doc;
}

/**
 * Renders a specific page of a PDF onto a new HTMLCanvasElement.
 */
export async function renderPageThumbnail(
  pdfBytes: Uint8Array,
  pageNum: number,
  scale: number = 0.4
): Promise<HTMLCanvasElement> {
  const pdf = await getOrLoadPdfJsDoc(pdfBytes);
  const page = await pdf.getPage(pageNum);
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not get 2d context for canvas');

  canvas.height = Math.floor(viewport.height);
  canvas.width = Math.floor(viewport.width);

  await page.render({ canvasContext: context, canvas, viewport }).promise;
  page.cleanup();

  return canvas;
}

/**
 * Returns the total number of pages in the PDF without rendering.
 */
export async function getPageCount(pdfBytes: Uint8Array): Promise<number> {
  const pdf = await getOrLoadPdfJsDoc(pdfBytes);
  return pdf.numPages;
}

/**
 * Builds a modified PDF preserving the exact specified page order and per-page rotations.
 * Works seamlessly for deletion, reordering, extraction, and rotation in one clean pass.
 */
export async function buildPdfFromPageSpecs(
  pdfBytes: Uint8Array,
  specs: Array<{ originalPageNum: number; angle: number }>
): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(pdfBytes);
  const outDoc = await PDFDocument.create();
  const indices = specs.map((s) => s.originalPageNum - 1);

  if (indices.length > 0) {
    const copiedPages = await outDoc.copyPages(srcDoc, indices);
    copiedPages.forEach((page, idx) => {
      const addedAngle = specs[idx].angle;
      if (addedAngle % 360 !== 0) {
        const current = page.getRotation().angle;
        page.setRotation(degrees((current + addedAngle) % 360));
      }
      outDoc.addPage(page);
    });
  }

  return outDoc.save();
}

/**
 * Deletes the specified pages from the PDF and returns a new Uint8Array.
 */
export async function deleteSelectedPages(
  pdfBytes: Uint8Array,
  pageNumbersToDelete: number[]
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(pdfBytes);
  const indicesToDelete = pageNumbersToDelete
    .map((n) => n - 1)
    .sort((a, b) => b - a);

  for (const idx of indicesToDelete) {
    pdfDoc.removePage(idx);
  }
  return pdfDoc.save();
}

/**
 * Splits the PDF into two new documents using ordered page specs:
 *  [0] → selected pages  (e.g. Color)
 *  [1] → remaining pages (e.g. B&W)
 */
export async function splitPdfFromSpecs(
  pdfBytes: Uint8Array,
  specs: Array<{ originalPageNum: number; angle: number; selected: boolean }>
): Promise<[Uint8Array, Uint8Array]> {
  const selectedSpecs = specs.filter((s) => s.selected);
  const remainingSpecs = specs.filter((s) => !s.selected);

  const [doc1Bytes, doc2Bytes] = await Promise.all([
    selectedSpecs.length > 0 ? buildPdfFromPageSpecs(pdfBytes, selectedSpecs) : Promise.resolve(new Uint8Array(0)),
    remainingSpecs.length > 0 ? buildPdfFromPageSpecs(pdfBytes, remainingSpecs) : Promise.resolve(new Uint8Array(0)),
  ]);

  return [doc1Bytes, doc2Bytes];
}

/**
 * Splits the PDF into two new documents by 1-indexed page numbers.
 */
export async function splitPDF(
  pdfBytes: Uint8Array,
  selectedPageNumbers: number[]
): Promise<[Uint8Array, Uint8Array]> {
  const pdfDoc = await PDFDocument.load(pdfBytes);
  const totalPages = pdfDoc.getPageCount();
  const selectedSet = new Set(selectedPageNumbers);
  const specs = Array.from({ length: totalPages }, (_, i) => ({
    originalPageNum: i + 1,
    angle: 0,
    selected: selectedSet.has(i + 1),
  }));
  return splitPdfFromSpecs(pdfBytes, specs);
}

/**
 * Applies cumulative rotations to specific pages.
 */
export async function rotatePages(
  pdfBytes: Uint8Array,
  pageRotationsMap: Record<number, number>
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(pdfBytes);
  for (const [pageNumStr, rotation] of Object.entries(pageRotationsMap)) {
    const idx = parseInt(pageNumStr, 10) - 1;
    if (idx < 0 || idx >= pdfDoc.getPageCount()) continue;
    const page = pdfDoc.getPage(idx);
    const current = page.getRotation().angle;
    page.setRotation(degrees(current + rotation));
  }
  return pdfDoc.save();
}

// ─── Student Utilities (Merge, Compress, Images <-> PDF, Page Numbers) ────────

/**
 * Merges multiple PDF buffers in order into a single PDF.
 */
export async function mergePdfs(pdfBuffers: Uint8Array[]): Promise<Uint8Array> {
  const merged = await PDFDocument.create();
  for (const buf of pdfBuffers) {
    const src = await PDFDocument.load(buf);
    const indices = src.getPageIndices();
    const copied = await merged.copyPages(src, indices);
    copied.forEach((p) => merged.addPage(p));
  }
  return merged.save();
}

export type CompressionPreset = 'light' | 'balanced' | 'maximum';

const COMPRESSION_SETTINGS: Record<CompressionPreset, { scale: number; jpegQuality: number }> = {
  light: { scale: 1.75, jpegQuality: 0.85 },
  balanced: { scale: 1.35, jpegQuality: 0.68 },
  maximum: { scale: 1.0, jpegQuality: 0.48 },
};

/**
 * Compresses a PDF offline by re-encoding pages at controlled DPI + JPEG quality,
 * preserving original page physical dimensions (points) for printing.
 */
export async function compressPdf(
  pdfBytes: Uint8Array,
  preset: CompressionPreset,
  onProgress?: (current: number, total: number) => void
): Promise<Uint8Array> {
  const { scale, jpegQuality } = COMPRESSION_SETTINGS[preset];
  const pdfJsDoc = await getOrLoadPdfJsDoc(pdfBytes);
  const total = pdfJsDoc.numPages;
  const outDoc = await PDFDocument.create();

  for (let i = 1; i <= total; i++) {
    const page = await pdfJsDoc.getPage(i);
    const baseViewport = page.getViewport({ scale: 1 });
    const renderViewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable');

    canvas.width = Math.floor(renderViewport.width);
    canvas.height = Math.floor(renderViewport.height);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, canvas, viewport: renderViewport }).promise;
    page.cleanup();

    const jpegDataUrl = canvas.toDataURL('image/jpeg', jpegQuality);
    const jpegBase64 = jpegDataUrl.split(',')[1];
    const jpegBytes = Uint8Array.from(atob(jpegBase64), (c) => c.charCodeAt(0));
    const embeddedImg = await outDoc.embedJpg(jpegBytes);

    const outPage = outDoc.addPage([baseViewport.width, baseViewport.height]);
    outPage.drawImage(embeddedImg, {
      x: 0,
      y: 0,
      width: baseViewport.width,
      height: baseViewport.height,
    });

    onProgress?.(i, total);
  }

  return outDoc.save({ useObjectStreams: true });
}

export type ImagePageFit = 'a4-fit' | 'original';

/**
 * Converts an ordered array of Image Files (PNG, JPG, WebP) into a single clean PDF.
 */
export async function imagesToPdf(
  files: File[],
  fit: ImagePageFit = 'a4-fit',
  onProgress?: (current: number, total: number) => void
): Promise<Uint8Array> {
  const outDoc = await PDFDocument.create();
  const A4_W = 595.28;
  const A4_H = 841.89;
  const MARGIN = 24;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
      reader.readAsDataURL(file);
    });

    // Normalize via Image + Canvas so WebP/EXIF orientation/PNG/JPEG all embed cleanly
    const imgEl = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to decode ${file.name}`));
      img.src = dataUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = imgEl.naturalWidth;
    canvas.height = imgEl.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(imgEl, 0, 0);

    const jpgUrl = canvas.toDataURL('image/jpeg', 0.92);
    const jpgBytes = Uint8Array.from(atob(jpgUrl.split(',')[1]), (c) => c.charCodeAt(0));
    const embedded = await outDoc.embedJpg(jpgBytes);

    if (fit === 'original') {
      const page = outDoc.addPage([imgEl.naturalWidth, imgEl.naturalHeight]);
      page.drawImage(embedded, {
        x: 0,
        y: 0,
        width: imgEl.naturalWidth,
        height: imgEl.naturalHeight,
      });
    } else {
      const isLandscape = imgEl.naturalWidth > imgEl.naturalHeight;
      const pageW = isLandscape ? A4_H : A4_W;
      const pageH = isLandscape ? A4_W : A4_H;
      const availW = pageW - MARGIN * 2;
      const availH = pageH - MARGIN * 2;
      const scale = Math.min(availW / imgEl.naturalWidth, availH / imgEl.naturalHeight);
      const drawW = imgEl.naturalWidth * scale;
      const drawH = imgEl.naturalHeight * scale;
      const page = outDoc.addPage([pageW, pageH]);
      page.drawImage(embedded, {
        x: (pageW - drawW) / 2,
        y: (pageH - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    }

    onProgress?.(i + 1, files.length);
  }

  return outDoc.save();
}

/**
 * Exports all pages of a PDF as crisp PNG/JPEG data blobs.
 */
export async function pdfToImages(
  pdfBytes: Uint8Array,
  format: 'png' | 'jpeg' = 'png',
  scale: number = 2.0,
  onProgress?: (current: number, total: number) => void
): Promise<Array<{ pageNum: number; blob: Blob; previewUrl: string }>> {
  const pdf = await getOrLoadPdfJsDoc(pdfBytes);
  const total = pdf.numPages;
  const results: Array<{ pageNum: number; blob: Blob; previewUrl: string }> = [];

  for (let i = 1; i <= total; i++) {
    const canvas = await renderPageThumbnail(pdfBytes, i, scale);
    const mime = format === 'png' ? 'image/png' : 'image/jpeg';
    const previewUrl = canvas.toDataURL(mime, 0.92);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to encode image'))),
        mime,
        0.92
      );
    });
    results.push({ pageNum: i, blob, previewUrl });
    onProgress?.(i, total);
  }

  return results;
}

export type PageNumberPosition =
  | 'bottom-center'
  | 'bottom-right'
  | 'bottom-left'
  | 'top-right'
  | 'top-center';

export type PageNumberFormat = '1' | 'page-1' | '1-of-n' | 'page-1-of-n';

export interface PageNumberOptions {
  position: PageNumberPosition;
  format: PageNumberFormat;
  startAt: number;
  skipFirstPage: boolean;
  fontSize: number;
}

/**
 * Stamps page numbers cleanly onto an existing PDF without rasterizing text.
 */
export async function addPageNumbers(
  pdfBytes: Uint8Array,
  opts: PageNumberOptions
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(pdfBytes);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const pages = pdfDoc.getPages();
  const total = pages.length;

  pages.forEach((page, idx) => {
    if (opts.skipFirstPage && idx === 0) return;

    const displayNum = opts.startAt + idx;
    const totalDisplay = opts.startAt + total - 1;

    let text = `${displayNum}`;
    if (opts.format === 'page-1') text = `Page ${displayNum}`;
    else if (opts.format === '1-of-n') text = `${displayNum} / ${totalDisplay}`;
    else if (opts.format === 'page-1-of-n') text = `Page ${displayNum} of ${totalDisplay}`;

    const { width, height } = page.getSize();
    const textWidth = font.widthOfTextAtSize(text, opts.fontSize);
    const marginX = 32;
    const marginY = 24;

    let x = (width - textWidth) / 2;
    let y = marginY;

    if (opts.position.includes('right')) x = width - textWidth - marginX;
    else if (opts.position.includes('left')) x = marginX;

    if (opts.position.startsWith('top')) y = height - marginY - opts.fontSize;

    page.drawText(text, {
      x,
      y,
      size: opts.fontSize,
      font,
      color: rgb(0.22, 0.25, 0.32),
    });
  });

  return pdfDoc.save();
}
