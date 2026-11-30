/**
 * Minimal Google Gemini adapter over the public REST API (generateContent), so there is no SDK
 * between us and the request. It performs exactly ONE HTTP call per invocation: retries are
 * decided by the caller's explicit budget, never hidden here.
 */

export type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };

export interface GeminiConfig {
  apiKey: string;
  model: string;
  /** Optional thinking control; which one applies depends on the model family. */
  thinkingBudget?: number;
  thinkingLevel?: string;
}

export interface GeminiCallInput {
  systemInstruction: string;
  parts: GeminiPart[];
  responseJsonSchema: object;
  signal: AbortSignal;
}

export type GeminiFailureCode =
  | 'AI_TIMEOUT'
  | 'AI_RATE_LIMITED'
  | 'AI_REFUSED'
  | 'AI_UNAVAILABLE'
  | 'AI_REQUEST_REJECTED'
  | 'CONFIG_ERROR';

export type GeminiCallResult =
  | { kind: 'ok'; text: string }
  | { kind: 'truncated'; text: string }
  | { kind: 'empty' }
  | { kind: 'failure'; code: GeminiFailureCode; retryAfterSeconds?: number };

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const REFUSAL_REASONS = new Set([
  'SAFETY',
  'RECITATION',
  'PROHIBITED_CONTENT',
  'BLOCKLIST',
  'SPII',
  'IMAGE_SAFETY',
  'LANGUAGE',
]);

export async function callGemini(
  config: GeminiConfig,
  input: GeminiCallInput,
  fetchImpl: FetchLike,
): Promise<GeminiCallResult> {
  const thinkingConfig =
    config.thinkingLevel !== undefined
      ? { thinkingLevel: config.thinkingLevel }
      : config.thinkingBudget !== undefined
        ? { thinkingBudget: config.thinkingBudget }
        : undefined;

  const body = {
    systemInstruction: { parts: [{ text: input.systemInstruction }] },
    contents: [{ role: 'user', parts: input.parts }],
    generationConfig: {
      responseMimeType: 'application/json',
      responseJsonSchema: input.responseJsonSchema,
      maxOutputTokens: 16_384,
      ...(thinkingConfig ? { thinkingConfig } : {}),
    },
  };

  let response: Response;
  try {
    response = await fetchImpl(`${API_BASE}/${encodeURIComponent(config.model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': config.apiKey },
      body: JSON.stringify(body),
      signal: input.signal,
    });
  } catch (error) {
    console.error('Gemini request failed', error instanceof Error ? error.name : 'unknown');
    return { kind: 'failure', code: isAbortOrTimeout(error) ? 'AI_TIMEOUT' : 'AI_UNAVAILABLE' };
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (error) {
    if (isAbortOrTimeout(error)) return { kind: 'failure', code: 'AI_TIMEOUT' };
    console.error('Gemini returned a non-JSON body', response.status);
    return { kind: 'failure', code: 'AI_UNAVAILABLE' };
  }

  if (!response.ok) {
    // Diagnostics only: HTTP status, Google's error status and the start of its message. Google
    // error messages describe the request shape, never echo the API key or document content.
    console.error(
      'Gemini HTTP error',
      response.status,
      readErrorStatus(payload),
      readErrorMessage(payload).slice(0, 300),
    );
    return mapHttpFailure(response.status, payload);
  }
  return interpretCandidate(payload);
}

function mapHttpFailure(status: number, payload: unknown): GeminiCallResult {
  if (status === 429) {
    return { kind: 'failure', code: 'AI_RATE_LIMITED', retryAfterSeconds: readRetryDelay(payload) };
  }
  if (status === 401 || status === 403 || status === 404) {
    return { kind: 'failure', code: 'CONFIG_ERROR' };
  }
  if (status === 400) {
    const message = readErrorMessage(payload);
    // An invalid key is reported by Gemini as 400 INVALID_ARGUMENT.
    if (/api key/i.test(message)) return { kind: 'failure', code: 'CONFIG_ERROR' };
    return { kind: 'failure', code: 'AI_REQUEST_REJECTED' };
  }
  if (status === 504) return { kind: 'failure', code: 'AI_TIMEOUT' };
  return { kind: 'failure', code: 'AI_UNAVAILABLE' };
}

function interpretCandidate(payload: unknown): GeminiCallResult {
  if (!isRecord(payload)) return { kind: 'empty' };

  const feedback = payload.promptFeedback;
  if (isRecord(feedback) && typeof feedback.blockReason === 'string') {
    return { kind: 'failure', code: 'AI_REFUSED' };
  }

  const candidates = payload.candidates;
  const first = Array.isArray(candidates) ? (candidates[0] as unknown) : undefined;
  if (!isRecord(first)) return { kind: 'empty' };

  const finishReason = typeof first.finishReason === 'string' ? first.finishReason : 'STOP';
  if (REFUSAL_REASONS.has(finishReason)) return { kind: 'failure', code: 'AI_REFUSED' };

  const text = collectText(first.content);
  if (finishReason === 'MAX_TOKENS') return { kind: 'truncated', text };
  if (text.trim() === '') return { kind: 'empty' };
  return { kind: 'ok', text };
}

/** Concatenates answer text parts, skipping any "thought" parts. */
function collectText(content: unknown): string {
  if (!isRecord(content) || !Array.isArray(content.parts)) return '';
  return content.parts
    .filter((part): part is Record<string, unknown> => isRecord(part) && part.thought !== true)
    .map((part) => (typeof part.text === 'string' ? part.text : ''))
    .join('');
}

function readErrorMessage(payload: unknown): string {
  if (isRecord(payload) && isRecord(payload.error) && typeof payload.error.message === 'string') {
    return payload.error.message;
  }
  return '';
}

function readErrorStatus(payload: unknown): string {
  if (isRecord(payload) && isRecord(payload.error) && typeof payload.error.status === 'string') {
    return payload.error.status;
  }
  return '';
}

/** Reads google.rpc.RetryInfo ("retryDelay": "17s") when Gemini provides it. */
function readRetryDelay(payload: unknown): number | undefined {
  if (!isRecord(payload) || !isRecord(payload.error) || !Array.isArray(payload.error.details)) {
    return undefined;
  }
  for (const detail of payload.error.details as unknown[]) {
    if (isRecord(detail) && typeof detail.retryDelay === 'string') {
      const seconds = Number.parseFloat(detail.retryDelay);
      if (Number.isFinite(seconds) && seconds >= 0) return Math.min(Math.ceil(seconds), 3600);
    }
  }
  return undefined;
}

function isAbortOrTimeout(error: unknown): boolean {
  return error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
