import { LIMITS } from '../../shared/limits';
import {
  analyzeRequestSchema,
  type AnalyzeRequest,
  type OutputLanguageMode,
} from '../../shared/schema';
import { AppError } from './errors';
import type { ExtractedPage } from './pdf';

export interface PagePlan {
  textPages: { page: number; text: string }[];
  /** Scanned pages that will be rendered and read visually (bounded by LIMITS.maxImages). */
  visualPages: number[];
  /** Scanned pages beyond the image limit: reported as not analyzed. */
  unprocessedPages: number[];
  blankPages: number[];
}

/**
 * Decides what is sent for each page. Nothing is silently dropped: pages that cannot be sent are
 * listed in unprocessedPages and surface as a partial-coverage warning.
 */
export function planPages(pages: ExtractedPage[]): PagePlan {
  const textPages = pages
    .filter((p) => p.kind === 'text')
    .map((p) => ({ page: p.page, text: p.text }));
  const scanned = pages.filter((p) => p.kind === 'scanned').map((p) => p.page);
  const blankPages = pages.filter((p) => p.kind === 'blank').map((p) => p.page);

  if (textPages.some((p) => p.text.length > LIMITS.maxCharsPerPage)) {
    throw new AppError('DOCUMENT_TOO_LONG');
  }
  const totalChars = textPages.reduce((sum, p) => sum + p.text.length, 0);
  if (totalChars > LIMITS.maxTotalChars) throw new AppError('DOCUMENT_TOO_LONG');
  if (textPages.length === 0 && scanned.length === 0) throw new AppError('EMPTY_DOCUMENT');

  return {
    textPages,
    visualPages: scanned.slice(0, LIMITS.maxImages),
    unprocessedPages: scanned.slice(LIMITS.maxImages),
    blankPages,
  };
}

export function buildAnalyzeRequest(input: {
  fileName: string;
  pageCount: number;
  outputLanguage: OutputLanguageMode;
  plan: PagePlan;
  images: { page: number; mimeType: 'image/jpeg'; data: string }[];
  failedRenders: number[];
}): AnalyzeRequest {
  const request = {
    fileName: input.fileName.slice(0, LIMITS.maxFileNameLength),
    pageCount: input.pageCount,
    outputLanguage: input.outputLanguage,
    pages: input.plan.textPages,
    images: input.images,
    blankPages: input.plan.blankPages,
    unprocessedPages: [...input.plan.unprocessedPages, ...input.failedRenders].sort(
      (a, b) => a - b,
    ),
  };
  if (request.pages.length === 0 && request.images.length === 0) {
    // Only scanned pages, and none could be rendered: visual reading is unavailable.
    throw new AppError('OCR_REQUIRED');
  }
  const parsed = analyzeRequestSchema.safeParse(request);
  if (!parsed.success) throw new AppError('DOCUMENT_TOO_LONG');
  return parsed.data;
}
