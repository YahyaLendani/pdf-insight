import {
  analyzeSuccessSchema,
  apiErrorSchema,
  type AnalyzeRequest,
  type AnalyzeSuccess,
} from '../../shared/schema';
import type { ErrorCode } from '../lib/errors';

export const CLIENT_TIMEOUT_MS = 75_000;

export type RawResponse =
  | { kind: 'response'; status: number; body: unknown }
  | { kind: 'canceled' }
  | { kind: 'error'; code: ErrorCode };

/**
 * Sends one analysis request. There are no automatic retries here: the backend owns the single
 * repair attempt, and Retry in the UI is an explicit user action.
 */
export async function postAnalysis(
  apiUrl: string,
  request: AnalyzeRequest,
  signal: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<RawResponse> {
  const timeout = AbortSignal.timeout(CLIENT_TIMEOUT_MS);
  try {
    const response = await fetchImpl(`${apiUrl.replace(/\/+$/, '')}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: AbortSignal.any([signal, timeout]),
      credentials: 'omit',
      cache: 'no-store',
    });
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    return { kind: 'response', status: response.status, body };
  } catch {
    if (signal.aborted) return { kind: 'canceled' };
    if (timeout.aborted) return { kind: 'error', code: 'CLIENT_TIMEOUT' };
    return { kind: 'error', code: 'NETWORK_ERROR' };
  }
}

export type InterpretedResponse =
  | { kind: 'success'; data: AnalyzeSuccess }
  | { kind: 'error'; code: ErrorCode; retryAfterSeconds?: number };

/** Runtime validation of the HTTP response; nothing is displayed unless this passes. */
export function interpretResponse(status: number, body: unknown): InterpretedResponse {
  if (status >= 200 && status < 300) {
    const parsed = analyzeSuccessSchema.safeParse(body);
    return parsed.success
      ? { kind: 'success', data: parsed.data }
      : { kind: 'error', code: 'INVALID_RESPONSE' };
  }
  const apiError = apiErrorSchema.safeParse(body);
  if (apiError.success) {
    return {
      kind: 'error',
      code: apiError.data.error.code,
      retryAfterSeconds: apiError.data.error.retryAfterSeconds,
    };
  }
  return { kind: 'error', code: 'HTTP_ERROR' };
}
