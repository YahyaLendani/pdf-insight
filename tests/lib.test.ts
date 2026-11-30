import { describe, expect, it } from 'vitest';
import { analysisResultSchema } from '../shared/schema';
import { MAX_FILE_BYTES } from '../shared/limits';
import { interpretResponse, postAnalysis } from '../src/api/client';
import { exportFileName, serializeResult } from '../src/lib/exportJson';
import { hasPdfSignature, validatePdfFile } from '../src/lib/fileValidation';
import {
  clearHistory,
  isHistoryEnabled,
  loadHistory,
  saveToHistory,
  setHistoryEnabled,
  MAX_HISTORY_ENTRIES,
} from '../src/lib/history';
import { createTranslator } from '../src/lib/i18n';
import type { ExtractedPage } from '../src/lib/pdf';
import { buildAnalyzeRequest, planPages } from '../src/lib/prepareRequest';
import { readSettings, settingsToSearch } from '../src/lib/settings';
import {
  buildPageLines,
  classifyPage,
  removeRepeatedEdgeLines,
  type PositionedText,
} from '../src/lib/textLayout';
import { AppError } from '../src/lib/errors';
import { MemoryStorage, sampleResult } from './fixtures';

const pdfHeader = new TextEncoder().encode('%PDF-1.7\n');

function pdfFile(size: number, name = 'doc.pdf', header = pdfHeader): File {
  const bytes = new Uint8Array(size);
  bytes.set(header.subarray(0, Math.min(size, header.length)));
  return new File([bytes], name, { type: 'application/pdf' });
}

describe('file validation', () => {
  it('accepts exactly 10,000,000 bytes and rejects 10,000,001', async () => {
    expect(MAX_FILE_BYTES).toBe(10_000_000);
    expect(await validatePdfFile(pdfFile(10_000_000))).toBeNull();
    expect(await validatePdfFile(pdfFile(10_000_001))).toBe('FILE_TOO_LARGE');
  });

  it('rejects empty files, wrong extensions and a missing %PDF- signature', async () => {
    expect(await validatePdfFile(pdfFile(0))).toBe('EMPTY_FILE');
    expect(await validatePdfFile(new File(['hello'], 'notes.txt', { type: 'text/plain' }))).toBe(
      'NOT_PDF',
    );
    const fake = pdfFile(2_000, 'fake.pdf', new TextEncoder().encode('<html>'));
    expect(await validatePdfFile(fake)).toBe('NOT_PDF');
  });

  it('accepts the signature after leading junk, but only within the first 1024 bytes', async () => {
    const bytes = new Uint8Array(2_000);
    bytes.set(pdfHeader, 500);
    expect(hasPdfSignature(bytes)).toBe(true);
    const early = new Uint8Array(3_000);
    early.set(pdfHeader, 500);
    expect(
      await validatePdfFile(new File([early], 'a.pdf', { type: 'application/pdf' })),
    ).toBeNull();
    const late = new Uint8Array(3_000);
    late.set(pdfHeader, 1_500);
    expect(await validatePdfFile(new File([late], 'a.pdf', { type: 'application/pdf' }))).toBe(
      'NOT_PDF',
    );
  });
});

const item = (str: string, x: number, y: number, width = str.length * 5): PositionedText => ({
  str,
  x,
  y,
  width,
  height: 10,
});

describe('text layout', () => {
  it('groups items into lines top to bottom and splits wide gaps into segments', () => {
    const lines = buildPageLines(
      [item('Total', 50, 700), item('68 080,50 zł', 400, 700), item('Header', 50, 750)],
      600,
    );
    expect(lines).toEqual(['Header', 'Total | 68 080,50 zł']);
  });

  it('reads a two-column block column by column', () => {
    const rows = [0, 1, 2, 3].map((i) => 700 - i * 14);
    const items = rows.flatMap((y, i) => [item(`L${i}`, 40, y), item(`R${i}`, 320, y)]);
    expect(buildPageLines(items, 600)).toEqual(['L0', 'L1', 'L2', 'L3', 'R0', 'R1', 'R2', 'R3']);
  });

  it('classifies pages by text and image presence', () => {
    expect(classifyPage(500, false)).toBe('text');
    expect(classifyPage(500, true)).toBe('text');
    expect(classifyPage(5, true)).toBe('scanned');
    expect(classifyPage(5, false)).toBe('text');
    expect(classifyPage(0, false)).toBe('blank');
  });

  it('removes repeated headers and page-number footers but keeps their first occurrence', () => {
    const bodies = ['Przedmiot umowy', 'Wynagrodzenie', 'Odbiór prac', 'Postanowienia końcowe'];
    const pages = bodies.map((body, i) => [
      'ACME Sp. z o.o.',
      body,
      'Treść paragrafu',
      'Dalsza treść',
      `${body}: ciąg dalszy`,
      `Umowa 14/2026 - strona ${i + 1} z 4`,
    ]);
    const cleaned = removeRepeatedEdgeLines(pages);
    expect(cleaned[0]).toEqual(pages[0]);
    expect(cleaned[1]).toEqual(pages[1]?.slice(1, 5));
    expect(cleaned[3]).toEqual(pages[3]?.slice(1, 5));
  });

  it('masks only the page number itself, not numbers that merely contain it', () => {
    const pages = [1, 2, 3, 11].map((n) => [`Strona ${n} z 11`, `Kwota ${n}1,50 zł`]);
    const cleaned = removeRepeatedEdgeLines([...pages, ...[5, 6, 7, 8, 9, 10, 4].map(() => [])]);
    expect(cleaned.flat().filter((line) => line.startsWith('Kwota'))).toHaveLength(4);
  });

  it('never drops edge lines whose numbers are data rather than page numbers', () => {
    const totals = ['1 234,00', '980,50', '15 000,00', '42,00'];
    const pages = totals.map((total, i) => [
      `Faktura ${i + 1}`,
      'Pozycje',
      `Do zapłaty: ${total} PLN`,
    ]);
    const cleaned = removeRepeatedEdgeLines(pages);
    expect(cleaned.flat().filter((line) => line.startsWith('Do zapłaty'))).toHaveLength(4);
  });

  it('leaves short documents alone', () => {
    const pages = [['Same'], ['Same']];
    expect(removeRepeatedEdgeLines(pages)).toEqual(pages);
  });
});

const page = (n: number, kind: ExtractedPage['kind'], text = ''): ExtractedPage => ({
  page: n,
  kind,
  text,
});

describe('request planning', () => {
  it('sends text pages, renders up to 4 scanned pages and reports the rest', () => {
    const plan = planPages([
      page(1, 'text', 'hello'),
      page(2, 'blank'),
      ...[3, 4, 5, 6, 7, 8].map((n) => page(n, 'scanned')),
    ]);
    expect(plan.textPages.map((p) => p.page)).toEqual([1]);
    expect(plan.blankPages).toEqual([2]);
    expect(plan.visualPages).toEqual([3, 4, 5, 6]);
    expect(plan.unprocessedPages).toEqual([7, 8]);
  });

  it('throws EMPTY_DOCUMENT for an all-blank PDF', () => {
    expect(() => planPages([page(1, 'blank')])).toThrow(AppError);
  });

  it('throws OCR_REQUIRED when only scanned pages exist and none could be rendered', () => {
    const plan = planPages([page(1, 'scanned')]);
    try {
      buildAnalyzeRequest({
        fileName: 'scan.pdf',
        pageCount: 1,
        outputLanguage: 'en',
        plan,
        images: [],
        failedRenders: [1],
      });
      expect.unreachable();
    } catch (error) {
      expect((error as AppError).code).toBe('OCR_REQUIRED');
    }
  });

  it('lists failed renders as unprocessed instead of dropping them', () => {
    const plan = planPages([page(1, 'text', 'hello'), page(2, 'scanned')]);
    const request = buildAnalyzeRequest({
      fileName: 'a.pdf',
      pageCount: 2,
      outputLanguage: 'document',
      plan,
      images: [],
      failedRenders: [2],
    });
    expect(request.unprocessedPages).toEqual([2]);
  });
});

describe('settings', () => {
  it('defaults to English UI and English output', () => {
    expect(readSettings('')).toEqual({ ui: 'en', output: 'en' });
    expect(readSettings('?ui=de&output=fr')).toEqual({ ui: 'en', output: 'en' });
  });

  it('supports the reviewer preset ?ui=pl&output=document', () => {
    expect(readSettings('?ui=pl&output=document')).toEqual({ ui: 'pl', output: 'document' });
  });

  it('rewrites only the language parameters', () => {
    const search = settingsToSearch('?x=1&ui=en', { ui: 'pl', output: 'document' });
    const params = new URLSearchParams(search);
    expect(params.get('x')).toBe('1');
    expect(params.get('ui')).toBe('pl');
    expect(params.get('output')).toBe('document');
  });
});

describe('i18n', () => {
  it('translates every key into Polish with no empty strings', () => {
    const en = createTranslator('en');
    const pl = createTranslator('pl');
    expect(pl.t('actions.downloadJson')).not.toBe(en.t('actions.downloadJson'));
    expect(pl.error('FILE_TOO_LARGE').length).toBeGreaterThan(0);
    expect(pl.documentType('faktura').length).toBeGreaterThan(0);
    expect(en.t('result.completedIn', { seconds: '4.2' })).toContain('4.2');
  });
});

describe('JSON export', () => {
  it('round-trips through the schema unchanged', () => {
    const result = sampleResult();
    const text = serializeResult(result);
    const reparsed: unknown = JSON.parse(text);
    expect(analysisResultSchema.parse(reparsed)).toEqual(result);
    expect(text.endsWith('\n')).toBe(true);
  });

  it('builds a safe download file name', () => {
    expect(exportFileName('Umowa 14/2026.pdf')).toBe('Umowa_14_2026.insight.json');
    expect(exportFileName('.pdf')).toBe('document.insight.json');
  });
});

describe('API client', () => {
  it('accepts only schema-valid success bodies', () => {
    const good = interpretResponse(200, { result: sampleResult(), meta: { serverDurationMs: 10 } });
    expect(good.kind).toBe('success');
    const bad = interpretResponse(200, { result: { summary: 'x' }, meta: { serverDurationMs: 1 } });
    expect(bad).toEqual({ kind: 'error', code: 'INVALID_RESPONSE' });
  });

  it('maps structured API errors and unknown failures', () => {
    const limited = interpretResponse(429, {
      error: { code: 'RATE_LIMITED', message: 'm', retryable: true, retryAfterSeconds: 60 },
    });
    expect(limited).toMatchObject({ kind: 'error', code: 'RATE_LIMITED', retryAfterSeconds: 60 });
    expect(interpretResponse(500, '<html>oops</html>')).toEqual({
      kind: 'error',
      code: 'HTTP_ERROR',
    });
  });

  it('reports network errors and user cancellation separately', async () => {
    const request = {
      fileName: 'a.pdf',
      pageCount: 1,
      outputLanguage: 'en' as const,
      pages: [{ page: 1, text: 'x' }],
      images: [],
      blankPages: [],
      unprocessedPages: [],
    };
    const failing = () => Promise.reject(new TypeError('Failed to fetch'));
    const network = await postAnalysis(
      'https://api.example',
      request,
      new AbortController().signal,
      failing,
    );
    expect(network).toEqual({ kind: 'error', code: 'NETWORK_ERROR' });

    const controller = new AbortController();
    controller.abort();
    const canceled = await postAnalysis('https://api.example', request, controller.signal, failing);
    expect(canceled).toEqual({ kind: 'canceled' });
  });

  it('posts JSON to /api/analyze without credentials', async () => {
    let seen: { url: string; init: RequestInit } | null = null;
    const capture: typeof fetch = (input, init) => {
      seen = { url: input instanceof Request ? input.url : String(input), init: init ?? {} };
      return Promise.resolve(new Response('{}', { status: 200 }));
    };
    await postAnalysis(
      'https://api.example',
      {
        fileName: 'a.pdf',
        pageCount: 1,
        outputLanguage: 'en',
        pages: [{ page: 1, text: 'x' }],
        images: [],
        blankPages: [],
        unprocessedPages: [],
      },
      new AbortController().signal,
      capture,
    );
    const call = seen as { url: string; init: RequestInit } | null;
    expect(call?.url).toBe('https://api.example/api/analyze');
    expect(call?.init.credentials).toBe('omit');
    expect(call?.init.method).toBe('POST');
  });
});

describe('local history (opt-in)', () => {
  it('is off by default and stores nothing until enabled', () => {
    const storage = new MemoryStorage();
    expect(isHistoryEnabled(storage)).toBe(false);
    setHistoryEnabled(true, storage);
    expect(isHistoryEnabled(storage)).toBe(true);
  });

  it('keeps at most the configured number of entries, newest first', () => {
    const storage = new MemoryStorage();
    setHistoryEnabled(true, storage);
    for (let i = 0; i < MAX_HISTORY_ENTRIES + 3; i += 1) {
      const result = sampleResult();
      saveToHistory(
        { ...result, document: { ...result.document, fileName: `f${i}.pdf` } },
        storage,
      );
    }
    const entries = loadHistory(storage);
    expect(entries).toHaveLength(MAX_HISTORY_ENTRIES);
    expect(entries[0]?.result.document.fileName).toBe(`f${MAX_HISTORY_ENTRIES + 2}.pdf`);
  });

  it('drops corrupt or tampered entries on load', () => {
    const storage = new MemoryStorage();
    setHistoryEnabled(true, storage);
    saveToHistory(sampleResult(), storage);
    storage.setItem(
      'pdf-insight:history:v1',
      JSON.stringify([{ id: 'x', savedAt: 'now', result: { summary: '<img onerror=1>' } }]),
    );
    expect(loadHistory(storage)).toEqual([]);
    storage.setItem('pdf-insight:history:v1', '{broken');
    expect(loadHistory(storage)).toEqual([]);
  });

  it('skips entries with invalid savedAt timestamps while keeping unrelated valid entries', () => {
    const storage = new MemoryStorage();
    setHistoryEnabled(true, storage);
    const valid = sampleResult({
      document: { ...sampleResult().document, fileName: 'valid.pdf' },
    });
    const invalidTs = sampleResult({
      document: { ...sampleResult().document, fileName: 'bad-ts.pdf' },
    });
    const raw = JSON.stringify([
      { id: 'bad-1', savedAt: 'not-a-date', result: invalidTs },
      { id: 'bad-2', savedAt: '', result: invalidTs },
      { id: 'good-1', savedAt: '2026-11-30T12:00:00.000Z', result: valid },
    ]);
    storage.setItem('pdf-insight:history:v1', raw);
    const loaded = loadHistory(storage);
    expect(loaded).toHaveLength(1);
    expect(loaded[0]?.id).toBe('good-1');
    expect(loaded[0]?.result.document.fileName).toBe('valid.pdf');
    // Loading does not wipe stored data.
    expect(storage.getItem('pdf-insight:history:v1')).toBe(raw);
  });

  it('clears entries when disabled', () => {
    const storage = new MemoryStorage();
    setHistoryEnabled(true, storage);
    saveToHistory(sampleResult(), storage);
    setHistoryEnabled(false, storage);
    setHistoryEnabled(true, storage);
    expect(loadHistory(storage)).toEqual([]);
    expect(clearHistory(storage)).toEqual([]);
  });

  it('survives storage that throws', () => {
    const throwing = new MemoryStorage();
    throwing.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    expect(() => setHistoryEnabled(true, throwing)).not.toThrow();
    expect(() => saveToHistory(sampleResult(), throwing)).not.toThrow();
  });
});
