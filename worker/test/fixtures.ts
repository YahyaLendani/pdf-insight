import type { AnalyzeRequest } from '../../shared/schema';
import type { AnalyzeDeps } from '../src/analyze';
import type { Env } from '../src/index';

export const ORIGIN = 'https://yahyalendani.github.io';
export const TEST_KEY = 'test-key-not-a-real-secret';

export function validModelOutput(overrides: Record<string, unknown> = {}) {
  return {
    status: 'ok',
    language: 'pl',
    type: 'umowa',
    title: 'Service agreement No. 14/2026',
    originalTitle: 'Umowa o świadczenie usług nr 14/2026',
    date: '2026-03-02',
    summarySentences: [
      'This is a service agreement between two companies.',
      'The contractor will deliver an IT system.',
      'The total net fee is PLN 68,080.50.',
    ],
    keyPoints: ['Delivery of an IT system', 'Fee paid in two instalments', 'Twelve-month warranty'],
    organizations: ['Alfa Sp. z o.o.', 'Beta S.A.'],
    people: ['Jan Kowalski'],
    amounts: [{ value: 68080.5, currency: 'PLN', context: 'Total net fee', sourcePage: 1 }],
    dates: [{ date: '2026-03-02', context: 'Signing date', sourcePage: 1 }],
    keywords: ['agreement', 'IT system'],
    instructionLikeContent: [],
    ...overrides,
  };
}

export function sampleRequest(overrides: Partial<AnalyzeRequest> = {}): AnalyzeRequest {
  return {
    fileName: 'umowa.pdf',
    pageCount: 2,
    outputLanguage: 'en',
    pages: [
      {
        page: 1,
        text: 'Umowa o świadczenie usług nr 14/2026 zawarta 2 marca 2026. Wynagrodzenie netto: 68 080,50 zł.',
      },
      { page: 2, text: 'Podpisy stron. Jan Kowalski, Alfa Sp. z o.o.; Beta S.A.' },
    ],
    images: [],
    blankPages: [],
    unprocessedPages: [],
    ...overrides,
  };
}

/** A Gemini generateContent response carrying `payload` as the model's text part. */
export function geminiResponse(payload: unknown, finishReason = 'STOP'): Response {
  const text = typeof payload === 'string' ? payload : JSON.stringify(payload);
  return new Response(
    JSON.stringify({ candidates: [{ content: { parts: [{ text }] }, finishReason }] }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
}

export interface FakeLimiter extends RateLimit {
  keys: string[];
}

export function makeLimiter(success = true): FakeLimiter {
  const keys: string[] = [];
  return {
    keys,
    limit: (options: RateLimitOptions) => {
      keys.push(options.key);
      return Promise.resolve({ success });
    },
  };
}

export function makeEnv(overrides: Partial<Env> = {}): Env {
  return {
    GEMINI_API_KEY: TEST_KEY,
    GEMINI_MODEL: 'gemini-test-model',
    ALLOWED_ORIGINS: `${ORIGIN},https://yahyalendani.me`,
    ANALYZE_LIMITER: makeLimiter(),
    ...overrides,
  };
}

export interface RecordedCall {
  url: string;
  init: RequestInit;
  body: string;
}

/** Deps whose fetch replays the given responses in order and records every model call. */
export function makeDeps(responders: (() => Promise<Response>)[]) {
  const calls: RecordedCall[] = [];
  let nonceCount = 0;
  const deps: AnalyzeDeps = {
    fetch: (url, init) => {
      calls.push({ url, init, body: typeof init.body === 'string' ? init.body : '' });
      const responder = responders[calls.length - 1];
      if (!responder) throw new Error(`Unexpected model call #${calls.length}`);
      return responder();
    },
    now: () => Date.now(),
    nonce: () => {
      nonceCount += 1;
      return nonceCount === 1 ? 'testnonce123' : `testnonce123_r${nonceCount}`;
    },
  };
  return { deps, calls };
}

export function analyzeRequest(
  body: string,
  headers: Record<string, string> = {},
  method = 'POST',
): Request {
  return new Request('https://api.example.workers.dev/api/analyze', {
    method,
    headers: {
      Origin: ORIGIN,
      'Content-Type': 'application/json',
      'CF-Connecting-IP': '203.0.113.7',
      ...headers,
    },
    body: method === 'GET' || method === 'OPTIONS' ? null : body,
  });
}

export async function readError(response: Response): Promise<string> {
  const json = (await response.json()) as { error?: { code?: string } };
  return json.error?.code ?? 'NO_ERROR_CODE';
}
