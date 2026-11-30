import { LIMITS } from '../../shared/limits';
import { analyzeRequestSchema } from '../../shared/schema';
import { analyzeDocument, type AnalyzeDeps } from './analyze';
import type { GeminiConfig } from './gemini';
import {
  corsHeaders,
  errorResponse,
  jsonResponse,
  parseAllowedOrigins,
  readBodyWithLimit,
} from './http';
import { inspectImage } from './images';

export interface Env {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  GEMINI_THINKING_BUDGET?: string;
  GEMINI_THINKING_LEVEL?: string;
  ALLOWED_ORIGINS?: string;
  ANALYZE_LIMITER?: RateLimit;
}

const defaultDeps: AnalyzeDeps = {
  fetch: (input, init) => fetch(input, init),
  now: () => Date.now(),
  nonce: () => crypto.randomUUID().replaceAll('-', ''),
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      return await handleRequest(request, env, defaultDeps);
    } catch (error) {
      // Log only the error type: never document content or request bodies.
      console.error('Unhandled worker error', error instanceof Error ? error.name : 'unknown');
      return errorResponse('INTERNAL_ERROR');
    }
  },
} satisfies ExportedHandler<Env>;

export async function handleRequest(
  request: Request,
  env: Env,
  deps: AnalyzeDeps,
): Promise<Response> {
  const url = new URL(request.url);

  if (url.pathname === '/api/health') {
    if (request.method !== 'GET') return errorResponse('METHOD_NOT_ALLOWED');
    return jsonResponse(200, { status: 'ok' });
  }
  if (url.pathname !== '/api/analyze') return errorResponse('NOT_FOUND');

  // CORS: only exact, configured origins. This is NOT authentication; rate limiting below is
  // the abuse/cost control.
  const origin = request.headers.get('Origin');
  const allowedOrigins = parseAllowedOrigins(env.ALLOWED_ORIGINS);
  if (origin === null || !allowedOrigins.has(origin)) return errorResponse('ORIGIN_NOT_ALLOWED');
  const cors = corsHeaders(origin);

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (request.method !== 'POST') return errorResponse('METHOD_NOT_ALLOWED', cors);

  const config = readGeminiConfig(env);
  if (!config || !env.ANALYZE_LIMITER) {
    console.error('Configuration error: missing Gemini secret/model or rate limiter binding');
    return errorResponse('CONFIG_ERROR', cors);
  }

  const clientKey = request.headers.get('CF-Connecting-IP') ?? 'unknown-client';
  const { success } = await env.ANALYZE_LIMITER.limit({ key: clientKey });
  if (!success) return errorResponse('RATE_LIMITED', cors, { retryAfterSeconds: 60 });

  const contentType = request.headers.get('Content-Type') ?? '';
  if (!contentType.toLowerCase().startsWith('application/json')) {
    return errorResponse('UNSUPPORTED_MEDIA_TYPE', cors);
  }

  const body = await readBodyWithLimit(request, LIMITS.maxBodyBytes);
  if (!body.ok) {
    return errorResponse(body.reason === 'too_large' ? 'PAYLOAD_TOO_LARGE' : 'BAD_REQUEST', cors);
  }

  let json: unknown;
  try {
    json = JSON.parse(body.text);
  } catch {
    return errorResponse('BAD_REQUEST', cors);
  }
  const parsed = analyzeRequestSchema.safeParse(json);
  if (!parsed.success) return errorResponse('BAD_REQUEST', cors);

  for (const image of parsed.data.images) {
    if (!inspectImage(image.data, image.mimeType).ok) return errorResponse('BAD_REQUEST', cors);
  }

  const startedAt = deps.now();
  const outcome = await analyzeDocument(parsed.data, config, deps);
  if (!outcome.ok) {
    console.error('Analysis failed', outcome.code);
    return errorResponse(outcome.code, cors, {
      retryAfterSeconds: outcome.retryAfterSeconds,
      retryable: outcome.retryable,
    });
  }
  return jsonResponse(
    200,
    { result: outcome.result, meta: { serverDurationMs: Math.max(0, deps.now() - startedAt) } },
    cors,
  );
}

function readGeminiConfig(env: Env): GeminiConfig | null {
  const apiKey = env.GEMINI_API_KEY?.trim();
  const model = env.GEMINI_MODEL?.trim();
  if (!apiKey || !model) return null;
  const budget = env.GEMINI_THINKING_BUDGET?.trim();
  const level = env.GEMINI_THINKING_LEVEL?.trim();
  return {
    apiKey,
    model,
    ...(budget && Number.isInteger(Number(budget)) ? { thinkingBudget: Number(budget) } : {}),
    ...(level ? { thinkingLevel: level } : {}),
  };
}
