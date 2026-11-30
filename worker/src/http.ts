import type { ApiErrorCode } from '../../shared/schema';

/** Parses "https://a.example,https://b.example" into a set of exact origins. */
export function parseAllowedOrigins(value: string | undefined): Set<string> {
  return new Set(
    (value ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter((origin) => origin !== '' && origin !== '*'),
  );
}

export function corsHeaders(origin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

const BASE_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  Vary: 'Origin',
};

export function jsonResponse(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...BASE_HEADERS, ...headers } });
}

const ERROR_DETAILS: Record<ApiErrorCode, { status: number; retryable: boolean; message: string }> =
  {
    BAD_REQUEST: { status: 400, retryable: false, message: 'The request is invalid.' },
    PAYLOAD_TOO_LARGE: {
      status: 413,
      retryable: false,
      message: 'The extracted content is larger than the API accepts.',
    },
    UNSUPPORTED_MEDIA_TYPE: {
      status: 415,
      retryable: false,
      message: 'Requests must be JSON.',
    },
    ORIGIN_NOT_ALLOWED: {
      status: 403,
      retryable: false,
      message: 'This origin is not allowed to use the API.',
    },
    METHOD_NOT_ALLOWED: { status: 405, retryable: false, message: 'Method not allowed.' },
    NOT_FOUND: { status: 404, retryable: false, message: 'Not found.' },
    RATE_LIMITED: {
      status: 429,
      retryable: true,
      message: 'Too many requests. Please wait a minute and try again.',
    },
    CONFIG_ERROR: {
      status: 500,
      retryable: false,
      message: 'The analysis service is not configured correctly.',
    },
    AI_TIMEOUT: { status: 504, retryable: true, message: 'The AI model did not answer in time.' },
    AI_RATE_LIMITED: {
      status: 429,
      retryable: true,
      message: 'The AI provider quota is temporarily exhausted.',
    },
    AI_REFUSED: {
      status: 422,
      retryable: false,
      message: 'The AI model declined to process this document.',
    },
    AI_INVALID_OUTPUT: {
      status: 502,
      retryable: true,
      message: 'The AI model returned an invalid result twice.',
    },
    AI_UNAVAILABLE: {
      status: 502,
      retryable: true,
      message: 'The AI provider is unavailable or rejected the request.',
    },
    INSUFFICIENT_CONTENT: {
      status: 422,
      retryable: false,
      message: 'The document does not contain enough content to summarize.',
    },
    INTERNAL_ERROR: { status: 500, retryable: true, message: 'Unexpected server error.' },
  };

export function errorResponse(
  code: ApiErrorCode,
  headers: Record<string, string> = {},
  options: { retryAfterSeconds?: number; retryable?: boolean } = {},
): Response {
  const details = ERROR_DETAILS[code];
  const retryHeaders: Record<string, string> =
    options.retryAfterSeconds !== undefined
      ? { 'Retry-After': String(options.retryAfterSeconds) }
      : {};
  return jsonResponse(
    details.status,
    {
      error: {
        code,
        message: details.message,
        retryable: options.retryable ?? details.retryable,
        ...(options.retryAfterSeconds !== undefined
          ? { retryAfterSeconds: options.retryAfterSeconds }
          : {}),
      },
    },
    { ...headers, ...retryHeaders },
  );
}

export type BodyReadResult =
  { ok: true; text: string } | { ok: false; reason: 'too_large' | 'invalid_encoding' };

/**
 * Reads the body while counting bytes, so the cap holds even when Content-Length is missing or
 * lies. Reading stops as soon as the limit is crossed.
 */
export async function readBodyWithLimit(
  request: Request,
  maxBytes: number,
): Promise<BodyReadResult> {
  const declared = request.headers.get('Content-Length');
  if (declared !== null && Number(declared) > maxBytes) return { ok: false, reason: 'too_large' };
  if (!request.body) return { ok: true, text: '' };

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return { ok: false, reason: 'too_large' };
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return {
      ok: true,
      text: new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(bytes),
    };
  } catch {
    return { ok: false, reason: 'invalid_encoding' };
  }
}
