import { z } from 'zod';
import { ISO_4217, ISO_639_1, isValidIsoDate } from './codes';
import { LIMITS } from './limits';

/**
 * Single source of truth for the data contract. The Worker validates model output and the final
 * result with these schemas; the browser validates the HTTP response again before rendering.
 */

/** Machine contract from the brief: tokens stay Polish, the UI shows translated labels. */
export const DOCUMENT_TYPES = ['faktura', 'umowa', 'oferta', 'raport', 'inne'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const OUTPUT_LANGUAGE_MODES = ['en', 'document'] as const;
export type OutputLanguageMode = (typeof OUTPUT_LANGUAGE_MODES)[number];

export const languageCodeSchema = z
  .string()
  .refine((value) => ISO_639_1.has(value), 'Expected an ISO 639-1 language code');

export const currencyCodeSchema = z
  .string()
  .refine((value) => ISO_4217.has(value), 'Expected an ISO 4217 currency code');

export const isoDateSchema = z
  .string()
  .refine(isValidIsoDate, 'Expected a real calendar date in YYYY-MM-DD format');

const pageNumberSchema = z.number().int().min(1).max(LIMITS.maxPages);
const shortText = z.string().trim().min(1).max(400);

export const amountSchema = z.object({
  value: z.number().refine(Number.isFinite, 'Amount must be a finite number'),
  currency: currencyCodeSchema.nullable(),
  context: shortText,
  /** Extension: page the amount was read from (null when it cannot be attributed). */
  sourcePage: pageNumberSchema.nullable(),
});

export const dateEntrySchema = z.object({
  date: isoDateSchema,
  context: shortText,
  /** Extension: page the date was read from (null when it cannot be attributed). */
  sourcePage: pageNumberSchema.nullable(),
});

export const WARNING_CODES = [
  'SCANNED_PAGES_READ_VISUALLY',
  'PAGES_NOT_ANALYZED',
  'BLANK_PAGES',
  'INSTRUCTION_LIKE_TEXT_EXCLUDED',
  'AMOUNT_NOT_LOCATED_IN_TEXT',
] as const;
export type WarningCode = (typeof WARNING_CODES)[number];

export const warningSchema = z.object({
  code: z.enum(WARNING_CODES),
  pages: z.array(pageNumberSchema),
  /** English, human-readable; the UI shows a localized message chosen by `code`. */
  message: z.string().min(1).max(600),
});

export const processingSchema = z.object({
  method: z.enum(['text', 'text+vision', 'vision']),
  coverage: z.enum(['full', 'partial']),
  textPages: z.array(pageNumberSchema),
  visualPages: z.array(pageNumberSchema),
  blankPages: z.array(pageNumberSchema),
  unprocessedPages: z.array(pageNumberSchema),
  model: z.string().min(1).max(100),
  modelCalls: z.number().int().min(1).max(2),
});

/** The exported result: every key from the brief's section 04 plus explicit extensions. */
export const analysisResultSchema = z.object({
  document: z.object({
    fileName: z.string().min(1).max(LIMITS.maxFileNameLength),
    pages: z.number().int().positive().max(LIMITS.maxPages),
    language: languageCodeSchema.nullable(),
    type: z.enum(DOCUMENT_TYPES),
    title: z.string().trim().min(1).max(400).nullable(),
    /** Extension: the title as printed in the source, when it differs from `title`. */
    originalTitle: z.string().trim().min(1).max(400).nullable(),
    date: isoDateSchema.nullable(),
  }),
  /** 3–5 sentences. The Worker builds it from a validated array of 3–5 sentences. */
  summary: z.string().trim().min(20).max(3_000),
  keyPoints: z.array(z.string().trim().min(1).max(500)).min(3).max(7),
  entities: z.object({
    organizations: z.array(z.string().trim().min(1).max(300)),
    people: z.array(z.string().trim().min(1).max(200)),
  }),
  amounts: z.array(amountSchema).max(200),
  dates: z.array(dateEntrySchema).max(200),
  keywords: z.array(z.string().trim().min(1).max(100)).max(30),
  /** Extension: language actually used for summary, key points, contexts and keywords. */
  outputLanguage: languageCodeSchema,
  /** Extension: coverage and quality warnings. */
  warnings: z.array(warningSchema),
  /** Extension: how the document was processed. */
  processing: processingSchema,
});
export type AnalysisResult = z.infer<typeof analysisResultSchema>;
export type Amount = z.infer<typeof amountSchema>;
export type DateEntry = z.infer<typeof dateEntrySchema>;
export type Warning = z.infer<typeof warningSchema>;

// ---------------------------------------------------------------------------------------------
// HTTP request

const base64Pattern = /^[A-Za-z0-9+/]+={0,2}$/;
/** Base64 length for `maxImageBytes` decoded bytes. */
export const MAX_IMAGE_BASE64_LENGTH = Math.ceil(LIMITS.maxImageBytes / 3) * 4;

export const analyzeRequestSchema = z
  .object({
    fileName: z.string().trim().min(1).max(LIMITS.maxFileNameLength),
    /** Physical page count reported by PDF.js in the browser (client-supplied metadata). */
    pageCount: pageNumberSchema,
    outputLanguage: z.enum(OUTPUT_LANGUAGE_MODES),
    pages: z
      .array(
        z.object({ page: pageNumberSchema, text: z.string().min(1).max(LIMITS.maxCharsPerPage) }),
      )
      .max(LIMITS.maxPages),
    images: z
      .array(
        z.object({
          page: pageNumberSchema,
          mimeType: z.enum(['image/jpeg', 'image/png']),
          data: z.string().min(16).max(MAX_IMAGE_BASE64_LENGTH).regex(base64Pattern),
        }),
      )
      .max(LIMITS.maxImages),
    blankPages: z.array(pageNumberSchema).max(LIMITS.maxPages),
    /** Pages the browser detected as scanned but could not send (over the image limit). */
    unprocessedPages: z.array(pageNumberSchema).max(LIMITS.maxPages),
  })
  .superRefine((request, ctx) => {
    const seen = new Set<number>();
    const all = [
      ...request.pages.map((p) => p.page),
      ...request.images.map((i) => i.page),
      ...request.blankPages,
      ...request.unprocessedPages,
    ];
    for (const page of all) {
      if (page > request.pageCount) {
        ctx.addIssue({ code: 'custom', message: `Page ${page} exceeds pageCount` });
      }
      if (seen.has(page)) {
        ctx.addIssue({ code: 'custom', message: `Page ${page} is listed more than once` });
      }
      seen.add(page);
    }
    if (request.pages.length === 0 && request.images.length === 0) {
      ctx.addIssue({ code: 'custom', message: 'No page text or page images to analyze' });
    }
    const totalChars = request.pages.reduce((sum, p) => sum + p.text.length, 0);
    if (totalChars > LIMITS.maxTotalChars) {
      ctx.addIssue({ code: 'custom', message: 'Extracted text exceeds the total character limit' });
    }
  });
export type AnalyzeRequest = z.infer<typeof analyzeRequestSchema>;

// ---------------------------------------------------------------------------------------------
// HTTP responses

export const API_ERROR_CODES = [
  'BAD_REQUEST',
  'PAYLOAD_TOO_LARGE',
  'UNSUPPORTED_MEDIA_TYPE',
  'ORIGIN_NOT_ALLOWED',
  'METHOD_NOT_ALLOWED',
  'NOT_FOUND',
  'RATE_LIMITED',
  'CONFIG_ERROR',
  'AI_TIMEOUT',
  'AI_RATE_LIMITED',
  'AI_REFUSED',
  'AI_INVALID_OUTPUT',
  'AI_UNAVAILABLE',
  'INSUFFICIENT_CONTENT',
  'INTERNAL_ERROR',
] as const;
export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.enum(API_ERROR_CODES),
    message: z.string().max(500),
    retryable: z.boolean(),
    retryAfterSeconds: z.number().int().nonnegative().optional(),
  }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;

export const analyzeSuccessSchema = z.object({
  result: analysisResultSchema,
  meta: z.object({ serverDurationMs: z.number().int().nonnegative() }),
});
export type AnalyzeSuccess = z.infer<typeof analyzeSuccessSchema>;
