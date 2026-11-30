import { useCallback, useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { AnalysisResult, OutputLanguageMode } from '../../shared/schema';
import { interpretResponse, postAnalysis } from '../api/client';
import { AppError, type ErrorCode } from './errors';
import { validatePdfFile } from './fileValidation';
import type { RenderedPage } from './pdf';
import { buildAnalyzeRequest, planPages } from './prepareRequest';

/** pdf.js is large, so it is fetched on first use instead of delaying the first paint. */
const loadPdf = () => import('./pdf');

export type Stage = 'reading' | 'analyzing' | 'validating';

export type AnalysisState =
  | { phase: 'empty' }
  | { phase: 'opening'; file: File }
  | { phase: 'ready'; file: File; pageCount: number }
  | { phase: 'processing'; file: File; pageCount: number; stage: Stage; startedAt: number }
  | {
      phase: 'done';
      file: File | null;
      result: AnalysisResult;
      elapsedMs: number | null;
      fromHistory: boolean;
    }
  | {
      phase: 'error';
      file: File | null;
      pageCount: number | null;
      code: ErrorCode;
      retryAfterSeconds?: number;
    };

/**
 * Owns the PDF document, the in-flight request and the UI state machine. Every async step checks
 * a run id, so a canceled or superseded run can never overwrite newer state.
 */
export function useAnalysis(apiUrl: string | null, onComplete: (result: AnalysisResult) => void) {
  const [state, setState] = useState<AnalysisState>({ phase: 'empty' });
  const docRef = useRef<PDFDocumentProxy | null>(null);
  const runRef = useRef(0);
  const controllerRef = useRef<AbortController | null>(null);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const disposeDocument = useCallback(() => {
    const doc = docRef.current;
    docRef.current = null;
    if (doc) void doc.loadingTask.destroy();
  }, []);

  const stopCurrentRun = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    runRef.current += 1;
    return runRef.current;
  }, []);

  useEffect(
    () => () => {
      controllerRef.current?.abort();
      disposeDocument();
    },
    [disposeDocument],
  );

  const selectFile = useCallback(
    async (file: File) => {
      const run = stopCurrentRun();
      disposeDocument();
      setState({ phase: 'opening', file });

      const invalid = await validatePdfFile(file);
      if (run !== runRef.current) return;
      if (invalid) {
        setState({ phase: 'error', file, pageCount: null, code: invalid });
        return;
      }
      try {
        const { openPdf } = await loadPdf();
        const doc = await openPdf(await file.arrayBuffer());
        if (run !== runRef.current) {
          void doc.loadingTask.destroy();
          return;
        }
        docRef.current = doc;
        setState({ phase: 'ready', file, pageCount: doc.numPages });
      } catch (error) {
        if (run !== runRef.current) return;
        setState({ phase: 'error', file, pageCount: null, code: toErrorCode(error) });
      }
    },
    [disposeDocument, stopCurrentRun],
  );

  const analyze = useCallback(
    async (file: File, outputLanguage: OutputLanguageMode) => {
      const doc = docRef.current;
      if (!doc) return;
      const pageCount = doc.numPages;
      if (!apiUrl) {
        setState({ phase: 'error', file, pageCount, code: 'CONFIG_MISSING' });
        return;
      }

      const run = stopCurrentRun();
      const controller = new AbortController();
      controllerRef.current = controller;
      const isCurrent = () => run === runRef.current && !controller.signal.aborted;
      const startedAt = performance.now();
      const setStage = (stage: Stage) =>
        setState({ phase: 'processing', file, pageCount, stage, startedAt });

      setStage('reading');
      try {
        const { extractPages, renderPageImage } = await loadPdf();
        const pages = await extractPages(doc, controller.signal);
        const plan = planPages(pages);
        const images: RenderedPage[] = [];
        const failedRenders: number[] = [];
        for (const page of plan.visualPages) {
          try {
            images.push(await renderPageImage(doc, page, controller.signal));
          } catch (error) {
            if (controller.signal.aborted) throw error;
            failedRenders.push(page); // reported as "not analyzed", never silently skipped
          }
        }
        const request = buildAnalyzeRequest({
          fileName: file.name,
          pageCount,
          outputLanguage,
          plan,
          images,
          failedRenders,
        });
        if (!isCurrent()) return;

        setStage('analyzing');
        const raw = await postAnalysis(apiUrl, request, controller.signal);
        if (!isCurrent() || raw.kind === 'canceled') return;
        if (raw.kind === 'error') {
          setState({ phase: 'error', file, pageCount, code: raw.code });
          return;
        }

        setStage('validating');
        const interpreted = interpretResponse(raw.status, raw.body);
        if (interpreted.kind === 'error') {
          setState({
            phase: 'error',
            file,
            pageCount,
            code: interpreted.code,
            retryAfterSeconds: interpreted.retryAfterSeconds,
          });
          return;
        }
        const result = interpreted.data.result;
        setState({
          phase: 'done',
          file,
          result,
          elapsedMs: performance.now() - startedAt,
          fromHistory: false,
        });
        onCompleteRef.current(result);
      } catch (error) {
        if (!isCurrent()) return;
        setState({ phase: 'error', file, pageCount, code: toErrorCode(error) });
      } finally {
        if (controllerRef.current === controller) controllerRef.current = null;
      }
    },
    [apiUrl, stopCurrentRun],
  );

  const cancel = useCallback(() => {
    stopCurrentRun();
    setState((current) =>
      current.phase === 'processing'
        ? { phase: 'ready', file: current.file, pageCount: current.pageCount }
        : current,
    );
  }, [stopCurrentRun]);

  const reset = useCallback(() => {
    stopCurrentRun();
    disposeDocument();
    setState({ phase: 'empty' });
  }, [disposeDocument, stopCurrentRun]);

  const showSavedResult = useCallback(
    (result: AnalysisResult) => {
      stopCurrentRun();
      disposeDocument();
      setState({ phase: 'done', file: null, result, elapsedMs: null, fromHistory: true });
    },
    [disposeDocument, stopCurrentRun],
  );

  const hasDocument = useCallback(() => docRef.current !== null, []);

  return { state, selectFile, analyze, cancel, reset, showSavedResult, hasDocument };
}

function toErrorCode(error: unknown): ErrorCode {
  if (error instanceof AppError) return error.code;
  return 'UNREADABLE_PDF';
}
