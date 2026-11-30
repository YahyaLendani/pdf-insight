import { describe, expect, it } from 'vitest';
import { isValidIsoDate } from '../shared/codes';
import { LIMITS } from '../shared/limits';
import { analysisResultSchema, analyzeRequestSchema, type AnalyzeRequest } from '../shared/schema';
import { sampleResult } from './fixtures';

const valid = (value: unknown) => analysisResultSchema.safeParse(value).success;

describe('analysisResultSchema', () => {
  it('accepts a complete result', () => {
    expect(valid(sampleResult())).toBe(true);
  });

  it('rejects missing required fields', () => {
    const withoutSummary: Record<string, unknown> = { ...sampleResult() };
    delete withoutSummary.summary;
    expect(valid(withoutSummary)).toBe(false);
    const result = sampleResult();
    expect(valid({ ...result, document: { ...result.document, fileName: undefined } })).toBe(false);
  });

  it('only accepts the five document type tokens', () => {
    const result = sampleResult();
    for (const type of ['faktura', 'umowa', 'oferta', 'raport', 'inne']) {
      expect(valid({ ...result, document: { ...result.document, type } })).toBe(true);
    }
    expect(valid({ ...result, document: { ...result.document, type: 'contract' } })).toBe(false);
  });

  it('requires 3 to 7 key points', () => {
    expect(valid(sampleResult({ keyPoints: ['a', 'b'] }))).toBe(false);
    expect(valid(sampleResult({ keyPoints: Array(7).fill('k') }))).toBe(true);
    expect(valid(sampleResult({ keyPoints: Array(8).fill('k') }))).toBe(false);
  });

  it('uses null (not empty strings) for unknown scalar values', () => {
    const result = sampleResult();
    expect(valid({ ...result, document: { ...result.document, title: null, date: null } })).toBe(
      true,
    );
    expect(valid({ ...result, document: { ...result.document, date: '' } })).toBe(false);
    expect(valid({ ...result, document: { ...result.document, title: '' } })).toBe(false);
  });

  it('requires finite numeric amounts and ISO 4217 currencies', () => {
    const amount = { value: 1, currency: 'PLN', context: 'x', sourcePage: 1 };
    expect(valid(sampleResult({ amounts: [amount] }))).toBe(true);
    expect(valid(sampleResult({ amounts: [{ ...amount, currency: null }] }))).toBe(true);
    expect(valid(sampleResult({ amounts: [{ ...amount, value: Number.NaN }] }))).toBe(false);
    expect(valid(sampleResult({ amounts: [{ ...amount, value: Infinity }] }))).toBe(false);
    expect(valid({ ...sampleResult(), amounts: [{ ...amount, value: '68 080,50' }] })).toBe(false);
    expect(valid(sampleResult({ amounts: [{ ...amount, currency: 'zł' }] }))).toBe(false);
    expect(valid(sampleResult({ amounts: [{ ...amount, currency: 'XYZ' }] }))).toBe(false);
  });

  it('requires ISO 639-1 language codes', () => {
    const result = sampleResult();
    expect(valid({ ...result, document: { ...result.document, language: 'xx' } })).toBe(false);
    expect(valid({ ...result, document: { ...result.document, language: 'pol' } })).toBe(false);
    expect(valid({ ...result, document: { ...result.document, language: null } })).toBe(true);
    expect(valid({ ...result, outputLanguage: 'PL' })).toBe(false);
  });

  it('rejects impossible calendar dates', () => {
    expect(isValidIsoDate('2026-02-28')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('02.03.2026')).toBe(false);
    const entry = { date: '2026-02-30', context: 'x', sourcePage: 1 };
    expect(valid(sampleResult({ dates: [entry] }))).toBe(false);
  });
});

describe('analyzeRequestSchema', () => {
  const base: AnalyzeRequest = {
    fileName: 'a.pdf',
    pageCount: 3,
    outputLanguage: 'en',
    pages: [{ page: 1, text: 'hello world' }],
    images: [],
    blankPages: [2],
    unprocessedPages: [],
  };
  const ok = (value: unknown) => analyzeRequestSchema.safeParse(value).success;

  it('accepts a valid request', () => {
    expect(ok(base)).toBe(true);
  });

  it('rejects pages beyond pageCount and duplicate pages', () => {
    expect(ok({ ...base, blankPages: [4] })).toBe(false);
    expect(ok({ ...base, blankPages: [1] })).toBe(false);
  });

  it('rejects a request with nothing to analyze', () => {
    expect(ok({ ...base, pages: [] })).toBe(false);
  });

  it('enforces the total character limit', () => {
    const big = 'x'.repeat(LIMITS.maxCharsPerPage);
    const pageCount = Math.ceil(LIMITS.maxTotalChars / LIMITS.maxCharsPerPage) + 1;
    const pages = Array.from({ length: pageCount }, (_, i) => ({ page: i + 1, text: big }));
    expect(ok({ ...base, pageCount, pages, blankPages: [] })).toBe(false);
  });

  it('limits images and rejects non-base64 data', () => {
    const image = { page: 3, mimeType: 'image/jpeg', data: 'A'.repeat(64) };
    expect(ok({ ...base, images: [image] })).toBe(true);
    expect(ok({ ...base, images: [{ ...image, data: '<script>alert(1)</script>xxxxxxxx' }] })).toBe(
      false,
    );
    expect(ok({ ...base, images: [{ ...image, mimeType: 'image/gif' }] })).toBe(false);
    const many = Array.from({ length: LIMITS.maxImages + 1 }, (_, i) => ({
      ...image,
      page: i + 1,
    }));
    expect(ok({ ...base, pageCount: 10, pages: [], blankPages: [], images: many })).toBe(false);
  });
});
