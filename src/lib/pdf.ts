import {
  GlobalWorkerOptions,
  InvalidPDFException,
  OPS,
  PasswordException,
  getDocument,
  type PDFDocumentProxy,
  type PDFPageProxy,
} from 'pdfjs-dist';
import type { TextItem } from 'pdfjs-dist/types/src/display/api';
// Vite emits the worker from the SAME installed pdfjs-dist version as a hashed asset under the
// configured base path (/<repo>/assets/...), so it works on GitHub Pages without a CDN.
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { LIMITS } from '../../shared/limits';
import { AppError } from './errors';
import {
  buildPageLines,
  classifyPage,
  countTextChars,
  removeRepeatedEdgeLines,
  type PageKind,
  type PositionedText,
} from './textLayout';

GlobalWorkerOptions.workerSrc = workerUrl;

const OPEN_TIMEOUT_MS = 20_000;
const MAX_RENDER_DIMENSION = 1_600;

export async function openPdf(data: ArrayBuffer): Promise<PDFDocumentProxy> {
  const task = getDocument({
    data: new Uint8Array(data),
    // pdf.js 6 no longer evaluates font code, so the old `isEvalSupported` switch is gone.
    enableXfa: false,
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new AppError('UNREADABLE_PDF')), OPEN_TIMEOUT_MS);
  });
  try {
    const doc = await Promise.race([task.promise, timeout]);
    if (doc.numPages < 1) throw new AppError('EMPTY_DOCUMENT');
    if (doc.numPages > LIMITS.maxPages) throw new AppError('DOCUMENT_TOO_LONG');
    return doc;
  } catch (error) {
    void Promise.resolve(task.destroy()).catch(() => undefined);
    if (error instanceof AppError) throw error;
    if (error instanceof PasswordException) throw new AppError('PASSWORD_PROTECTED');
    if (error instanceof InvalidPDFException) throw new AppError('INVALID_PDF');
    throw new AppError('UNREADABLE_PDF');
  } finally {
    clearTimeout(timer);
  }
}

export interface ExtractedPage {
  page: number;
  kind: PageKind;
  text: string;
}

/** Extracts every page with its number, layout-aware text and a coverage classification. */
export async function extractPages(
  doc: PDFDocumentProxy,
  signal: AbortSignal,
): Promise<ExtractedPage[]> {
  if (doc.numPages > LIMITS.maxPages) throw new AppError('DOCUMENT_TOO_LONG');
  const raw: { page: number; kind: PageKind; lines: string[] }[] = [];
  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    signal.throwIfAborted();
    const page = await doc.getPage(pageNumber);
    try {
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const items = content.items.filter(isTextItem).map(toPositioned);
      const chars = countTextChars(items);
      const hasImages = chars < 200 ? await pageHasImages(page) : false;
      const kind = classifyPage(chars, hasImages);
      raw.push({
        page: pageNumber,
        kind,
        lines: kind === 'text' ? buildPageLines(items, viewport.width) : [],
      });
    } finally {
      page.cleanup();
    }
  }

  const cleaned = removeRepeatedEdgeLines(raw.map((p) => p.lines));
  return raw.map((p, i) => {
    const text = (cleaned[i] ?? []).join('\n').trim();
    return { page: p.page, kind: p.kind === 'text' && text === '' ? 'blank' : p.kind, text };
  });
}

function isTextItem(item: unknown): item is TextItem {
  return typeof item === 'object' && item !== null && 'str' in item && 'transform' in item;
}

function toPositioned(item: TextItem): PositionedText {
  const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = item.transform as number[];
  const fontSize = Math.hypot(c, d) || Math.hypot(a, b) || item.height || 1;
  return { str: item.str, x: e, y: f, width: item.width, height: fontSize };
}

async function pageHasImages(page: PDFPageProxy): Promise<boolean> {
  const operators = await page.getOperatorList();
  const imageOps = new Set<number>([
    OPS.paintImageXObject,
    OPS.paintInlineImageXObject,
    OPS.paintImageMaskXObject,
    OPS.paintImageXObjectRepeat,
  ]);
  return operators.fnArray.some((op) => imageOps.has(op));
}

export interface RenderedPage {
  page: number;
  mimeType: 'image/jpeg';
  data: string;
}

/** Renders one page to a bounded JPEG (longest side <= 1600 px, <= 1 MB) for visual reading. */
export async function renderPageImage(
  doc: PDFDocumentProxy,
  pageNumber: number,
  signal: AbortSignal,
): Promise<RenderedPage> {
  const page = await doc.getPage(pageNumber);
  try {
    const attempts = [
      { maxDimension: MAX_RENDER_DIMENSION, quality: 0.8 },
      { maxDimension: 1_200, quality: 0.6 },
    ];
    for (const attempt of attempts) {
      signal.throwIfAborted();
      const blob = await renderToJpeg(page, attempt.maxDimension, attempt.quality);
      if (blob.size <= LIMITS.maxImageBytes) {
        return { page: pageNumber, mimeType: 'image/jpeg', data: await blobToBase64(blob) };
      }
    }
    throw new Error('Rendered page is too large');
  } finally {
    page.cleanup();
  }
}

async function renderToJpeg(
  page: PDFPageProxy,
  maxDimension: number,
  quality: number,
): Promise<Blob> {
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(maxDimension / Math.max(base.width, base.height), 3);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  try {
    await page.render({ canvas, viewport }).promise;
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('toBlob failed'))),
        'image/jpeg',
        quality,
      );
    });
  } finally {
    canvas.width = 0; // release the bitmap memory promptly
    canvas.height = 0;
  }
}

async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}
