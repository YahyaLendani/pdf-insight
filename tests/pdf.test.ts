import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { LIMITS } from '../shared/limits';
import { AppError } from '../src/lib/errors';

const getDocumentMock = vi.fn();

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  InvalidPDFException: class InvalidPDFException extends Error {},
  PasswordException: class PasswordException extends Error {},
  OPS: {
    paintImageXObject: 1,
    paintInlineImageXObject: 2,
    paintImageMaskXObject: 3,
    paintImageXObjectRepeat: 4,
  },
  getDocument: getDocumentMock,
}));

vi.mock('pdfjs-dist/build/pdf.worker.min.mjs?url', () => ({
  default: '/assets/pdf.worker.min.mjs',
}));

const { openPdf, extractPages } = await import('../src/lib/pdf');

function fakePdf(numPages: number) {
  const destroy = vi.fn(() => Promise.resolve());
  const getPage = vi.fn(() => {
    throw new Error('getPage should not be called for an oversized PDF');
  });
  const doc = { numPages, getPage, loadingTask: { destroy } } as unknown as PDFDocumentProxy;
  const task = { promise: Promise.resolve(doc), destroy };
  return { doc, task, destroy, getPage };
}

beforeEach(() => {
  getDocumentMock.mockReset();
});

describe('PDF page limit enforcement', () => {
  it('accepts a PDF at exactly LIMITS.maxPages without destroying the task', async () => {
    const { doc, task, destroy } = fakePdf(LIMITS.maxPages);
    getDocumentMock.mockReturnValue(task);

    const opened = await openPdf(new ArrayBuffer(16));
    expect(opened).toBe(doc);
    expect(destroy).not.toHaveBeenCalled();
  });

  it('rejects a PDF above LIMITS.maxPages immediately and cleans up the loading task', async () => {
    const { task, destroy, getPage } = fakePdf(LIMITS.maxPages + 1);
    getDocumentMock.mockReturnValue(task);

    try {
      await openPdf(new ArrayBuffer(16));
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe('DOCUMENT_TOO_LONG');
    }
    expect(destroy).toHaveBeenCalledTimes(1);
    expect(getPage).not.toHaveBeenCalled();
  });

  it('refuses to start page extraction if an oversized document is passed to extractPages', async () => {
    const { doc, getPage } = fakePdf(LIMITS.maxPages + 1);

    try {
      await extractPages(doc, new AbortController().signal);
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe('DOCUMENT_TOO_LONG');
    }
    expect(getPage).not.toHaveBeenCalled();
  });
});
