import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { renderAsync } from 'docx-preview';
import html2canvas from 'html2canvas';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { getOrLoadPdfJsDoc } from './pdf-engine';

// ─── Types ────────────────────────────────────────────────────────────────────

export type PdfToDocxMode = 'smart' | 'visual';

export interface PdfToDocxOptions {
  mode?: PdfToDocxMode;
}

export interface ConversionProgress {
  stage: string;
  current: number;
  total: number;
}

interface PositionedSpan {
  str: string;
  x: number;
  yTop: number; // top-down coordinate in points
  width: number;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  mono: boolean;
  colorHex?: string;
}

interface TextLine {
  yTop: number;
  bottom: number;
  xMin: number;
  xMax: number;
  fontSize: number;
  spans: PositionedSpan[];
  text: string;
}

interface ImageBox {
  x: number;
  yTop: number;
  width: number;
  height: number;
}

// ─── Matrix helpers for PDF CTM image bounding box extraction ─────────────────

type Matrix6 = [number, number, number, number, number, number];

function multiplyMatrices(m1: Matrix6, m2: Matrix6): Matrix6 {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

function applyMatrixToPoint(m: Matrix6, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

async function extractPageImageBoxes(
  page: pdfjsLib.PDFPageProxy,
  pageWidthPt: number,
  pageHeightPt: number
): Promise<ImageBox[]> {
  try {
    const opList = await page.getOperatorList();
    const { OPS } = pdfjsLib;
    const viewport = page.getViewport({ scale: 1 });
    const vpMatrix = viewport.transform as Matrix6;

    const stack: Matrix6[] = [];
    let ctm: Matrix6 = [1, 0, 0, 1, 0, 0];
    const boxes: ImageBox[] = [];

    for (let i = 0; i < opList.fnArray.length; i++) {
      const fn = opList.fnArray[i];
      const args = opList.argsArray[i];

      if (fn === OPS.save) {
        stack.push([...ctm]);
      } else if (fn === OPS.restore) {
        ctm = stack.pop() ?? [1, 0, 0, 1, 0, 0];
      } else if (fn === OPS.transform && Array.isArray(args) && args.length === 6) {
        ctm = multiplyMatrices(ctm, args as Matrix6);
      } else if (
        fn === OPS.paintImageXObject ||
        fn === OPS.paintInlineImageXObject
      ) {
        // Unit square [0,0]..[1,1] transformed by CTM -> PDF space -> Viewport top-down space
        const full = multiplyMatrices(vpMatrix, ctm);
        const corners = [
          applyMatrixToPoint(full, 0, 0),
          applyMatrixToPoint(full, 1, 0),
          applyMatrixToPoint(full, 0, 1),
          applyMatrixToPoint(full, 1, 1),
        ];
        const xs = corners.map((c) => c[0]);
        const ys = corners.map((c) => c[1]);
        const minX = Math.max(0, Math.min(...xs));
        const maxX = Math.min(pageWidthPt, Math.max(...xs));
        const minY = Math.max(0, Math.min(...ys));
        const maxY = Math.min(pageHeightPt, Math.max(...ys));
        const w = maxX - minX;
        const h = maxY - minY;

        // Ignore tiny 1-4px artifacts or hairlines
        if (w >= 28 && h >= 28) {
          boxes.push({ x: minX, yTop: minY, width: w, height: h });
        }
      }
    }

    // Deduplicate overlapping image boxes (PDFs often paint masks/overlays on the same image)
    const merged: ImageBox[] = [];
    for (const box of boxes) {
      const overlaps = merged.some(
        (m) =>
          Math.abs(m.x - box.x) < 12 &&
          Math.abs(m.yTop - box.yTop) < 12 &&
          Math.abs(m.width - box.width) < 18 &&
          Math.abs(m.height - box.height) < 18
      );
      if (!overlaps) merged.push(box);
    }
    return merged;
  } catch {
    return [];
  }
}

// ─── Font style heuristics ────────────────────────────────────────────────────

function parseFontStyle(fontName: string, fontFamily?: string): {
  bold: boolean;
  italic: boolean;
  mono: boolean;
} {
  const combined = `${fontName} ${fontFamily ?? ''}`;
  return {
    bold: /bold|black|heavy|semibold|demi|medi|700|800|900/i.test(combined),
    italic: /italic|oblique|slant/i.test(combined),
    mono: /mono|courier|consolas|menlo|code|typewriter/i.test(combined),
  };
}

function median(values: number[]): number {
  if (values.length === 0) return 11;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1];
  const bin = atob(base64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}

async function renderPageCanvas(
  page: pdfjsLib.PDFPageProxy,
  scale: number
): Promise<HTMLCanvasElement> {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, canvas, viewport }).promise;
  return canvas;
}

function cropCanvasBox(
  sourceCanvas: HTMLCanvasElement,
  box: ImageBox,
  scale: number
): Uint8Array {
  const sx = Math.max(0, Math.floor(box.x * scale));
  const sy = Math.max(0, Math.floor(box.yTop * scale));
  const sw = Math.min(sourceCanvas.width - sx, Math.ceil(box.width * scale));
  const sh = Math.min(sourceCanvas.height - sy, Math.ceil(box.height * scale));

  const out = document.createElement('canvas');
  out.width = Math.max(1, sw);
  out.height = Math.max(1, sh);
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, out.width, out.height);
  return dataUrlToUint8Array(out.toDataURL('image/png'));
}

// ─── Line Grouping & Table Detection ──────────────────────────────────────────

function groupSpansIntoLines(spans: PositionedSpan[]): TextLine[] {
  if (spans.length === 0) return [];

  // Sort top-to-bottom, then left-to-right
  const sorted = [...spans].sort((a, b) => {
    if (Math.abs(a.yTop - b.yTop) > Math.max(a.fontSize, b.fontSize) * 0.42) {
      return a.yTop - b.yTop;
    }
    return a.x - b.x;
  });

  const lines: TextLine[] = [];
  let currentGroup: PositionedSpan[] = [];
  let groupBaselineY = sorted[0].yTop;

  for (const span of sorted) {
    const tol = Math.max(span.fontSize, 8) * 0.45;
    if (currentGroup.length === 0 || Math.abs(span.yTop - groupBaselineY) <= tol) {
      currentGroup.push(span);
      groupBaselineY =
        currentGroup.reduce((acc, s) => acc + s.yTop, 0) / currentGroup.length;
    } else {
      lines.push(finalizeLine(currentGroup));
      currentGroup = [span];
      groupBaselineY = span.yTop;
    }
  }
  if (currentGroup.length > 0) {
    lines.push(finalizeLine(currentGroup));
  }

  return lines;
}

function finalizeLine(rawSpans: PositionedSpan[]): TextLine {
  const spans = [...rawSpans].sort((a, b) => a.x - b.x);
  const yTop = Math.min(...spans.map((s) => s.yTop));
  const fontSize = median(spans.map((s) => s.fontSize));
  const bottom = yTop + fontSize * 1.15;
  const xMin = spans[0].x;
  const last = spans[spans.length - 1];
  const xMax = last.x + Math.max(last.width, fontSize * 0.4);

  let text = '';
  for (let i = 0; i < spans.length; i++) {
    const s = spans[i];
    if (i > 0) {
      const prev = spans[i - 1];
      const gap = s.x - (prev.x + prev.width);
      if (gap > Math.max(2, prev.fontSize * 0.18) && !text.endsWith(' ') && !s.str.startsWith(' ')) {
        text += ' ';
      }
    }
    text += s.str;
  }

  return { yTop, bottom, xMin, xMax, fontSize, spans, text: text.trim() };
}

/**
 * Splits a line into horizontal column segments separated by large X-gaps (>= 22pt).
 */
function splitLineIntoCells(line: TextLine): Array<{ xStart: number; spans: PositionedSpan[] }> {
  const cells: Array<{ xStart: number; spans: PositionedSpan[] }> = [];
  let current: PositionedSpan[] = [];

  for (const s of line.spans) {
    if (current.length === 0) {
      current.push(s);
    } else {
      const prev = current[current.length - 1];
      const gap = s.x - (prev.x + prev.width);
      if (gap >= 22) {
        cells.push({ xStart: current[0].x, spans: current });
        current = [s];
      } else {
        current.push(s);
      }
    }
  }
  if (current.length > 0) {
    cells.push({ xStart: current[0].x, spans: current });
  }
  return cells;
}

function spansToTextRuns(spans: PositionedSpan[]): TextRun[] {
  const runs: TextRun[] = [];
  for (let i = 0; i < spans.length; i++) {
    const s = spans[i];
    let prefix = '';
    if (i > 0) {
      const prev = spans[i - 1];
      const gap = s.x - (prev.x + prev.width);
      if (gap > Math.max(2, prev.fontSize * 0.18) && !prev.str.endsWith(' ') && !s.str.startsWith(' ')) {
        prefix = ' ';
      }
    }
    runs.push(
      new TextRun({
        text: prefix + s.str,
        bold: s.bold,
        italics: s.italic,
        font: s.mono ? 'Consolas' : 'Calibri',
        size: Math.max(14, Math.min(96, Math.round(s.fontSize * 2))), // half-points
      })
    );
  }
  return runs;
}

// ─── Main PDF -> DOCX Engine ──────────────────────────────────────────────────

export async function pdfToDocx(
  pdfBytes: Uint8Array,
  options: PdfToDocxOptions = {},
  onProgress?: (progress: ConversionProgress) => void
): Promise<Uint8Array> {
  const mode = options.mode ?? 'smart';
  const pdf = await getOrLoadPdfJsDoc(pdfBytes);
  const totalPages = pdf.numPages;

  // Pass 1 (Smart mode): gather global body font size across pages
  const pageDataList: Array<{
    widthPt: number;
    heightPt: number;
    spans: PositionedSpan[];
    imageBoxes: ImageBox[];
  }> = [];
  const allFontSizes: number[] = [];

  for (let p = 1; p <= totalPages; p++) {
    onProgress?.({ stage: 'Analyzing PDF layout…', current: p, total: totalPages });
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale: 1 });
    const widthPt = viewport.width;
    const heightPt = viewport.height;

    if (mode === 'visual') {
      pageDataList.push({ widthPt, heightPt, spans: [], imageBoxes: [] });
      page.cleanup();
      continue;
    }

    const textContent = await page.getTextContent();
    const styles = textContent.styles ?? {};
    const spans: PositionedSpan[] = [];

    for (const item of textContent.items) {
      if (!('str' in item) || !item.str || !item.str.trim()) continue;
      const tr = item.transform; // [a, b, c, d, tx, ty]
      const fontSize = Math.max(6, Math.hypot(tr[2], tr[3]) || item.height || 11);
      const x = tr[4];
      // Convert PDF bottom-up Y to top-down Y
      const yTop = heightPt - tr[5] - fontSize;
      const styleInfo = styles[item.fontName];
      const { bold, italic, mono } = parseFontStyle(item.fontName, styleInfo?.fontFamily);

      spans.push({
        str: item.str,
        x,
        yTop,
        width: item.width || item.str.length * fontSize * 0.5,
        fontSize,
        bold,
        italic,
        mono,
      });
      allFontSizes.push(fontSize);
    }

    const imageBoxes = await extractPageImageBoxes(page, widthPt, heightPt);
    pageDataList.push({ widthPt, heightPt, spans, imageBoxes });
    page.cleanup();
  }

  const bodyFontSize = median(allFontSizes);
  const sections: Array<{
    properties: {
      page: {
        size: { width: number; height: number };
        margin: { top: number; bottom: number; left: number; right: number };
      };
    };
    children: (Paragraph | Table)[];
  }> = [];

  for (let p = 1; p <= totalPages; p++) {
    onProgress?.({
      stage: mode === 'visual' ? 'Rendering crisp pages…' : 'Building Word document…',
      current: p,
      total: totalPages,
    });

    const page = await pdf.getPage(p);
    const { widthPt, heightPt, spans, imageBoxes } = pageDataList[p - 1];

    // 1 pt = 20 twips
    const pageWTwips = Math.round(widthPt * 20);
    const pageHTwips = Math.round(heightPt * 20);
    const marginTwips = mode === 'visual' ? 280 : 900; // ~0.2in visual, ~0.62in smart

    const children: (Paragraph | Table)[] = [];

    const isScannedOrVisual =
      mode === 'visual' ||
      spans.length < 3 ||
      imageBoxes.some(
        (b) => b.width > widthPt * 0.85 && b.height > heightPt * 0.82 && spans.length < 18
      );

    if (isScannedOrVisual) {
      const renderScale = 2.0;
      const canvas = await renderPageCanvas(page, renderScale);
      const pngBytes = dataUrlToUint8Array(canvas.toDataURL('image/png'));
      const maxWidthPx = Math.round(widthPt - (marginTwips * 2) / 20);
      const maxHeightPx = Math.round(heightPt - (marginTwips * 2) / 20);
      const aspect = canvas.width / canvas.height;
      let targetW = maxWidthPx;
      let targetH = Math.round(targetW / aspect);
      if (targetH > maxHeightPx) {
        targetH = maxHeightPx;
        targetW = Math.round(targetH * aspect);
      }

      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new ImageRun({
              type: 'png',
              data: pngBytes,
              transformation: { width: targetW, height: targetH },
            }),
          ],
        })
      );
      page.cleanup();
      sections.push({
        properties: {
          page: {
            size: { width: pageWTwips, height: pageHTwips },
            margin: {
              top: marginTwips,
              bottom: marginTwips,
              left: marginTwips,
              right: marginTwips,
            },
          },
        },
        children,
      });
      continue;
    }

    // Smart mode: extract embedded non-background figures if present
    const figureBoxes = imageBoxes.filter(
      (b) => !(b.width > widthPt * 0.92 && b.height > heightPt * 0.92)
    );
    let pageCanvas: HTMLCanvasElement | null = null;
    const figureScale = 2.0;
    if (figureBoxes.length > 0) {
      pageCanvas = await renderPageCanvas(page, figureScale);
    }

    const lines = groupSpansIntoLines(spans);
    const contentWidthPt = Math.max(200, widthPt - (marginTwips * 2) / 20);
    const leftOrigin = lines.length > 0 ? Math.min(...lines.map((l) => l.xMin)) : 45;
    const rightLimit = lines.length > 0 ? Math.max(...lines.map((l) => l.xMax)) : widthPt - 45;

    // Sort figures top-down and interleave them at their Y coordinates
    const sortedFigs = [...figureBoxes].sort((a, b) => a.yTop - b.yTop);
    let figIdx = 0;

    const flushFiguresBefore = (yLimit: number) => {
      while (figIdx < sortedFigs.length && sortedFigs[figIdx].yTop <= yLimit) {
        const fig = sortedFigs[figIdx++];
        if (!pageCanvas) continue;
        const figPng = cropCanvasBox(pageCanvas, fig, figureScale);
        const maxW = Math.min(contentWidthPt, fig.width);
        const scaleDown = maxW / fig.width;
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 120, after: 120 },
            children: [
              new ImageRun({
                type: 'png',
                data: figPng,
                transformation: {
                  width: Math.max(24, Math.round(fig.width * scaleDown)),
                  height: Math.max(24, Math.round(fig.height * scaleDown)),
                },
              }),
            ],
          })
        );
      }
    };

    // Walk lines: detect multi-column tables OR merge wrapped paragraphs
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      flushFiguresBefore(line.yTop);

      // Check for a contiguous multi-column table block (>= 2 lines with >= 2 separated cells)
      const firstCells = splitLineIntoCells(line);
      if (firstCells.length >= 2) {
        const tableLines: Array<{ line: TextLine; cells: Array<{ xStart: number; spans: PositionedSpan[] }> }> = [
          { line, cells: firstCells },
        ];
        let j = i + 1;
        while (j < lines.length) {
          const nextCells = splitLineIntoCells(lines[j]);
          const dy = lines[j].yTop - lines[j - 1].bottom;
          if (nextCells.length >= 2 && dy <= line.fontSize * 2.5) {
            tableLines.push({ line: lines[j], cells: nextCells });
            j++;
          } else {
            break;
          }
        }

        if (tableLines.length >= 2) {
          const colCount = Math.max(...tableLines.map((tl) => tl.cells.length));
          const colWidthDxa = Math.floor((contentWidthPt * 20) / colCount);

          const rows = tableLines.map((tl, rowIdx) => {
            const cells = Array.from({ length: colCount }, (_, cIdx) => {
              const cellData = tl.cells[cIdx];
              return new TableCell({
                width: { size: colWidthDxa, type: WidthType.DXA },
                margins: { top: 80, bottom: 80, left: 110, right: 110 },
                shading: rowIdx === 0 ? { fill: 'F1F5F9' } : undefined,
                borders: {
                  top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                  bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                  left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                  right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                },
                children: [
                  new Paragraph({
                    children: cellData ? spansToTextRuns(cellData.spans) : [new TextRun('')],
                  }),
                ],
              });
            });
            return new TableRow({ children: cells });
          });

          children.push(
            new Table({
              width: { size: contentWidthPt * 20, type: WidthType.DXA },
              rows,
            })
          );
          // Small spacer after table
          children.push(new Paragraph({ spacing: { after: 80 } }));
          i = j;
          continue;
        }
      }

      // Check Heading / List / Paragraph reflow
      const isAllBold = line.spans.every((s) => s.bold);
      const ratio = line.fontSize / bodyFontSize;
      const isBulletOrNumber = /^([•●◦▪▫–—-]|\d+[.)]|[a-zA-Z][.)])\s+/.test(line.text);

      let headingLevel: (typeof HeadingLevel)[keyof typeof HeadingLevel] | undefined;
      if (ratio >= 1.48) headingLevel = HeadingLevel.HEADING_1;
      else if (ratio >= 1.24) headingLevel = HeadingLevel.HEADING_2;
      else if (ratio >= 1.08 && isAllBold && line.text.length < 110) {
        headingLevel = HeadingLevel.HEADING_3;
      }

      if (headingLevel || isBulletOrNumber) {
        const indentTwips = Math.max(0, Math.round((line.xMin - leftOrigin) * 20));
        children.push(
          new Paragraph({
            heading: headingLevel,
            indent: indentTwips > 120 ? { left: Math.min(indentTwips, 2800) } : undefined,
            spacing: {
              before: headingLevel ? 200 : 60,
              after: headingLevel ? 100 : 60,
            },
            children: spansToTextRuns(line.spans),
          })
        );
        i++;
        continue;
      }

      // Merge wrapped prose lines into one editable paragraph
      const mergedSpans: PositionedSpan[] = [...line.spans];
      let prevLine = line;
      let k = i + 1;
      while (k < lines.length) {
        const nextLine = lines[k];
        const dy = nextLine.yTop - prevLine.bottom;
        const nextCells = splitLineIntoCells(nextLine);
        const nextRatio = nextLine.fontSize / bodyFontSize;
        const nextIsBullet = /^([•●◦▪▫–—-]|\d+[.)]|[a-zA-Z][.)])\s+/.test(nextLine.text);
        const prevReachedMargin = prevLine.xMax >= rightLimit - Math.max(70, contentWidthPt * 0.2);
        const similarLeft = Math.abs(nextLine.xMin - line.xMin) <= 20;
        const hasFigureBetween = sortedFigs.some(
          (f) => f.yTop > prevLine.yTop && f.yTop < nextLine.yTop
        );

        if (
          !hasFigureBetween &&
          nextCells.length < 2 &&
          nextRatio < 1.15 &&
          !nextIsBullet &&
          similarLeft &&
          prevReachedMargin &&
          dy >= -4 &&
          dy <= prevLine.fontSize * 0.75
        ) {
          // Join with a space unless previous text ends with a hyphenated word break
          const lastSpan = mergedSpans[mergedSpans.length - 1];
          if (lastSpan && lastSpan.str.endsWith('-') && !lastSpan.str.endsWith(' -')) {
            mergedSpans[mergedSpans.length - 1] = {
              ...lastSpan,
              str: lastSpan.str.slice(0, -1),
            };
          } else if (mergedSpans.length > 0) {
            mergedSpans.push({
              ...nextLine.spans[0],
              str: ' ',
              width: 0,
              x: nextLine.spans[0].x,
            });
          }
          mergedSpans.push(...nextLine.spans);
          prevLine = nextLine;
          k++;
        } else {
          break;
        }
      }

      const indentTwips = Math.max(0, Math.round((line.xMin - leftOrigin) * 20));
      const nextAfterGap =
        k < lines.length ? Math.max(60, Math.min(240, Math.round((lines[k].yTop - prevLine.bottom) * 14))) : 100;

      children.push(
        new Paragraph({
          indent: indentTwips > 160 ? { left: Math.min(indentTwips, 2800) } : undefined,
          spacing: { before: 40, after: nextAfterGap, line: 276 },
          children: spansToTextRuns(mergedSpans),
        })
      );
      i = k;
    }

    // Flush any remaining figures at the bottom of the page
    flushFiguresBefore(heightPt + 100);
    page.cleanup();

    sections.push({
      properties: {
        page: {
          size: { width: pageWTwips, height: pageHTwips },
          margin: {
            top: marginTwips,
            bottom: marginTwips,
            left: marginTwips,
            right: marginTwips,
          },
        },
      },
      children: children.length > 0 ? children : [new Paragraph('')],
    });
  }

  const doc = new Document({
    sections,
  });

  const blob = await Packer.toBlob(doc);
  const buf = await blob.arrayBuffer();
  return new Uint8Array(buf);
}

// ─── Main DOCX -> PDF Engine (Isolated OOXML Rendering via docx-preview) ──────

export async function docxToPdf(
  docxBytes: Uint8Array,
  onProgress?: (progress: ConversionProgress) => void
): Promise<Uint8Array> {
  onProgress?.({ stage: 'Parsing Word formatting & styles…', current: 1, total: 4 });

  // Create an isolated iframe so Tailwind v4 oklch() CSS never affects html2canvas
  const iframe = document.createElement('iframe');
  iframe.style.cssText =
    'position:fixed;left:-99999px;top:0;width:1200px;height:1800px;border:0;opacity:0;pointer-events:none;';
  document.body.appendChild(iframe);

  try {
    const iframeDoc = iframe.contentDocument;
    if (!iframeDoc) throw new Error('Could not initialize isolated DOCX renderer');

    iframeDoc.open();
    iframeDoc.write(
      '<!doctype html><html><head><style>html,body{margin:0;padding:0;background:#ffffff;color:#111827;}</style></head><body><div id="docx-host"></div></body></html>'
    );
    iframeDoc.close();

    const host = iframeDoc.getElementById('docx-host');
    if (!host) throw new Error('DOCX host element missing');

    const arrayBuf = docxBytes.buffer.slice(
      docxBytes.byteOffset,
      docxBytes.byteOffset + docxBytes.byteLength
    );

    await renderAsync(arrayBuf, host, iframeDoc.head, {
      inWrapper: true,
      hideWrapperOnPrint: false,
      ignoreWidth: false,
      ignoreHeight: false,
      ignoreFonts: false,
      breakPages: true,
      useBase64URL: true,
      renderHeaders: true,
      renderFooters: true,
      renderFootnotes: true,
      renderEndnotes: true,
      ignoreLastRenderedPageBreak: false,
    });

    // Wait for all embedded images inside rendered pages to finish decoding
    const imgs = Array.from(iframeDoc.querySelectorAll('img'));
    await Promise.all(
      imgs.map(
        (img) =>
          img.complete ||
          new Promise<void>((resolve) => {
            img.onload = () => resolve();
            img.onerror = () => resolve();
          })
      )
    );

    // Give browser layout a frame to settle fonts/tables
    await new Promise((r) => setTimeout(r, 80));

    let sections = Array.from(host.querySelectorAll<HTMLElement>('section.docx'));
    if (sections.length === 0) {
      sections = Array.from(host.querySelectorAll<HTMLElement>('.docx-wrapper > section'));
    }
    if (sections.length === 0) {
      sections = [host];
    }

    const pdfDoc = await PDFDocument.create();
    const totalSections = sections.length;

    for (let i = 0; i < totalSections; i++) {
      onProgress?.({
        stage: `Rendering PDF page ${i + 1} of ${totalSections}…`,
        current: i + 1,
        total: totalSections,
      });

      const sectionEl = sections[i];
      // Clear outer box-shadow from docx-preview wrapper paper style for spotless PDF output
      sectionEl.style.boxShadow = 'none';
      sectionEl.style.margin = '0';

      const rect = sectionEl.getBoundingClientRect();
      const renderScale = 2.1;
      const canvas = await html2canvas(sectionEl, {
        scale: renderScale,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        windowWidth: Math.ceil(rect.width || sectionEl.scrollWidth),
        windowHeight: Math.ceil(rect.height || sectionEl.scrollHeight),
      });

      // Convert CSS px (96dpi) -> PDF points (72dpi)
      const ptPerPx = 72 / 96;
      const pageWidthPt = Math.max(200, (rect.width || canvas.width / renderScale) * ptPerPx);
      const totalHeightPt = (canvas.height / renderScale) * ptPerPx;

      // If a section is cleanly sized to ~1 page (standard docx-preview page), embed as 1 page.
      // If a Word file lacked explicit page breaks and produced one extra-tall section, slice cleanly.
      const maxSinglePagePt = pageWidthPt * 1.65;
      if (totalHeightPt <= maxSinglePagePt) {
        const jpgUrl = canvas.toDataURL('image/jpeg', 0.94);
        const img = await pdfDoc.embedJpg(dataUrlToUint8Array(jpgUrl));
        const pdfPage = pdfDoc.addPage([pageWidthPt, totalHeightPt]);
        pdfPage.drawImage(img, {
          x: 0,
          y: 0,
          width: pageWidthPt,
          height: totalHeightPt,
        });
      } else {
        const a4HeightPt = pageWidthPt * 1.4142;
        const sliceHeightPx = Math.floor((a4HeightPt / ptPerPx) * renderScale);
        let offsetY = 0;

        while (offsetY < canvas.height) {
          const hPx = Math.min(sliceHeightPx, canvas.height - offsetY);
          const sliceCanvas = document.createElement('canvas');
          sliceCanvas.width = canvas.width;
          sliceCanvas.height = hPx;
          const sCtx = sliceCanvas.getContext('2d')!;
          sCtx.fillStyle = '#ffffff';
          sCtx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
          sCtx.drawImage(canvas, 0, offsetY, canvas.width, hPx, 0, 0, canvas.width, hPx);

          const jpgUrl = sliceCanvas.toDataURL('image/jpeg', 0.94);
          const img = await pdfDoc.embedJpg(dataUrlToUint8Array(jpgUrl));
          const sliceHeightPt = (hPx / renderScale) * ptPerPx;
          const pdfPage = pdfDoc.addPage([pageWidthPt, Math.max(a4HeightPt, sliceHeightPt)]);
          pdfPage.drawImage(img, {
            x: 0,
            y: Math.max(0, a4HeightPt - sliceHeightPt),
            width: pageWidthPt,
            height: sliceHeightPt,
          });
          offsetY += hPx;
        }
      }
    }

    onProgress?.({ stage: 'Finalizing PDF…', current: totalSections, total: totalSections });
    return pdfDoc.save({ useObjectStreams: true });
  } finally {
    document.body.removeChild(iframe);
  }
}
