import { z } from 'zod';
import {
  DOCUMENT_TYPES,
  amountSchema,
  dateEntrySchema,
  isoDateSchema,
  languageCodeSchema,
} from '../../shared/schema';
import { LIMITS } from '../../shared/limits';

/**
 * What the model must return. The Worker turns this into the public AnalysisResult: it adds
 * fileName/pages (from PDF.js, not the model), joins the sentences into `summary`, and adds
 * warnings/processing metadata.
 */

/** Small, harmless normalizations so a trivially fixable value does not cost a repair call. */
const nullableText = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z.string().trim().min(1).max(400).nullable(),
);
const upperCurrency = (value: unknown) =>
  typeof value === 'string' ? (value.trim() === '' ? null : value.trim().toUpperCase()) : value;
const lowerLanguage = (value: unknown) =>
  typeof value === 'string' ? (value.trim() === '' ? null : value.trim().toLowerCase()) : value;

const modelAmountSchema = amountSchema.extend({
  currency: z.preprocess(upperCurrency, amountSchema.shape.currency),
});

export const modelOutputSchema = z
  .object({
    status: z.enum(['ok', 'insufficient_content']),
    language: z.preprocess(lowerLanguage, languageCodeSchema.nullable()),
    type: z.enum(DOCUMENT_TYPES),
    title: nullableText,
    originalTitle: nullableText,
    date: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
      isoDateSchema.nullable(),
    ),
    summarySentences: z.array(z.string().trim().min(3).max(600)).max(5),
    keyPoints: z.array(z.string().trim().min(1).max(500)).max(7),
    organizations: z.array(z.string().trim().min(1).max(300)).max(100),
    people: z.array(z.string().trim().min(1).max(200)).max(100),
    amounts: z.array(modelAmountSchema).max(200),
    dates: z.array(dateEntrySchema).max(200),
    keywords: z.array(z.string().trim().min(1).max(100)).max(30),
    instructionLikeContent: z
      .array(
        z.object({
          page: z.number().int().min(1).max(LIMITS.maxPages),
          description: z.string().trim().min(1).max(400),
        }),
      )
      .max(20),
  })
  .superRefine((output, ctx) => {
    if (output.status !== 'ok') return;
    if (output.summarySentences.length < 3) {
      ctx.addIssue({
        code: 'custom',
        path: ['summarySentences'],
        message: 'summarySentences must contain 3 to 5 sentences',
      });
    }
    if (output.keyPoints.length < 3) {
      ctx.addIssue({
        code: 'custom',
        path: ['keyPoints'],
        message: 'keyPoints must contain 3 to 7 items',
      });
    }
  });
export type ModelOutput = z.infer<typeof modelOutputSchema>;

const nullable = (type: string) => ({ type: [type, 'null'] });
const stringArray = (maxItems?: number) => ({
  type: 'array',
  items: { type: 'string' },
  ...(maxItems === undefined ? {} : { maxItems }),
});
const sourcePage = {
  ...nullable('integer'),
  description: 'Page number the item was read from, or null.',
};

/**
 * JSON Schema handed to Gemini's structured-output mode (`responseJsonSchema`). It constrains
 * decoding; the Zod schema above is still the authority because provider-side constraints are
 * not a validation guarantee. A unit test keeps the two key sets in sync.
 *
 * Keep it small: Gemini compiles the schema into a decoding state machine and rejects (400
 * "too many states for serving") or stalls on schemas with long array limits, especially nested
 * ones. Large caps (amounts, dates, entities) are therefore enforced only by Zod.
 */
export const modelResponseJsonSchema = {
  type: 'object',
  properties: {
    status: { type: 'string', enum: ['ok', 'insufficient_content'] },
    language: {
      ...nullable('string'),
      description: 'ISO 639-1 code of the dominant language of the source document.',
    },
    type: { type: 'string', enum: [...DOCUMENT_TYPES] },
    title: nullable('string'),
    originalTitle: nullable('string'),
    date: { ...nullable('string'), description: 'Principal document date, YYYY-MM-DD.' },
    summarySentences: stringArray(5),
    keyPoints: stringArray(7),
    organizations: stringArray(),
    people: stringArray(),
    amounts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          value: { type: 'number' },
          currency: { ...nullable('string'), description: 'ISO 4217 code or null.' },
          context: { type: 'string' },
          sourcePage,
        },
        required: ['value', 'currency', 'context', 'sourcePage'],
      },
    },
    dates: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          date: { type: 'string', description: 'YYYY-MM-DD' },
          context: { type: 'string' },
          sourcePage,
        },
        required: ['date', 'context', 'sourcePage'],
      },
    },
    keywords: stringArray(),
    instructionLikeContent: {
      type: 'array',
      items: {
        type: 'object',
        properties: { page: { type: 'integer' }, description: { type: 'string' } },
        required: ['page', 'description'],
      },
    },
  },
  required: [
    'status',
    'language',
    'type',
    'title',
    'originalTitle',
    'date',
    'summarySentences',
    'keyPoints',
    'organizations',
    'people',
    'amounts',
    'dates',
    'keywords',
    'instructionLikeContent',
  ],
} as const;
