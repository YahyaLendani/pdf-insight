import {
  analysisResultSchema,
  type AnalysisResult,
  type AnalyzeRequest,
  type ApiErrorCode,
} from '../../shared/schema';
import { callGemini, type FetchLike, type GeminiConfig, type GeminiPart } from './gemini';
import { modelOutputSchema, modelResponseJsonSchema, type ModelOutput } from './modelOutput';
import { buildDocumentParts, buildRepairPart, buildSystemInstruction } from './prompt';
import { buildResult, collectConsistencyIssues } from './postprocess';

/**
 * Request budget for one analysis: at most TWO model calls (the first attempt plus ONE repair
 * when the output is malformed or fails validation). Transport failures, refusals and quota
 * errors are not "malformed output" and are returned immediately without another call.
 * The UI never retries on its own; Retry is an explicit user action.
 */
export const MAX_MODEL_CALLS = 2;
export const TOTAL_BUDGET_MS = 55_000;
export const FIRST_CALL_TIMEOUT_MS = 45_000;
export const MIN_REPAIR_TIME_MS = 8_000;

export type AnalyzeOutcome =
  | { ok: true; result: AnalysisResult; modelCalls: number }
  | { ok: false; code: ApiErrorCode; retryAfterSeconds?: number; retryable?: boolean };

export interface AnalyzeDeps {
  fetch: FetchLike;
  now: () => number;
  nonce: () => string;
}

export async function analyzeDocument(
  request: AnalyzeRequest,
  config: GeminiConfig,
  deps: AnalyzeDeps,
): Promise<AnalyzeOutcome> {
  const startedAt = deps.now();
  const nonce = deps.nonce();
  const systemInstruction = buildSystemInstruction(request.outputLanguage);
  const documentParts = buildDocumentParts(request, nonce);

  let parts: GeminiPart[] = documentParts;
  for (let call = 1; call <= MAX_MODEL_CALLS; call += 1) {
    const remaining = TOTAL_BUDGET_MS - (deps.now() - startedAt);
    const timeout = call === 1 ? Math.min(FIRST_CALL_TIMEOUT_MS, remaining) : remaining;
    const response = await callGemini(
      config,
      {
        systemInstruction,
        parts,
        responseJsonSchema: modelResponseJsonSchema,
        signal: AbortSignal.timeout(timeout),
      },
      deps.fetch,
    );

    if (response.kind === 'failure') {
      if (response.code === 'AI_REQUEST_REJECTED') {
        return { ok: false, code: 'AI_UNAVAILABLE', retryable: false };
      }
      return { ok: false, code: response.code, retryAfterSeconds: response.retryAfterSeconds };
    }

    const rawText = response.kind === 'empty' ? '' : response.text;
    const evaluation =
      response.kind === 'ok'
        ? evaluateOutput(rawText, request)
        : {
            ok: false as const,
            issues: [
              response.kind === 'truncated'
                ? 'The response was cut off at the output limit. Be more concise: shorter contexts and only the important amounts and dates.'
                : 'The response was empty.',
            ],
          };

    let issues: string[];
    if (evaluation.ok) {
      if (evaluation.output.status === 'insufficient_content') {
        return { ok: false, code: 'INSUFFICIENT_CONTENT' };
      }
      const built = buildResult(evaluation.output, request, {
        model: config.model,
        modelCalls: call,
      });
      const validated = analysisResultSchema.safeParse(built);
      if (validated.success) {
        return { ok: true, result: validated.data, modelCalls: call };
      }
      issues = validated.error.issues.map(
        (issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`,
      );
    } else {
      issues = evaluation.issues;
    }

    const timeLeft = TOTAL_BUDGET_MS - (deps.now() - startedAt);
    if (call === MAX_MODEL_CALLS || timeLeft < MIN_REPAIR_TIME_MS) break;
    // Use a fresh nonce for the quoted rejected output so a token already visible in call 1
    // cannot be echoed to close the repair fence. Defense in depth: delimiters alone do not
    // guarantee prompt-injection resistance.
    const repairNonce = deps.nonce();
    parts = [...documentParts, buildRepairPart(rawText, issues, repairNonce)];
  }

  return { ok: false, code: 'AI_INVALID_OUTPUT' };
}

type Evaluation = { ok: true; output: ModelOutput } | { ok: false; issues: string[] };

/** JSON parse -> schema validation -> consistency checks. Type assertions are not validation. */
export function evaluateOutput(rawText: string, request: AnalyzeRequest): Evaluation {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripCodeFence(rawText));
  } catch {
    return { ok: false, issues: ['The response is not valid JSON.'] };
  }
  const validation = modelOutputSchema.safeParse(parsed);
  if (!validation.success) {
    return {
      ok: false,
      issues: validation.error.issues.map(
        (issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`,
      ),
    };
  }
  const issues = collectConsistencyIssues(validation.data, request);
  return issues.length > 0 ? { ok: false, issues } : { ok: true, output: validation.data };
}

/** Structured output should be bare JSON; tolerate a Markdown fence defensively. */
function stripCodeFence(text: string): string {
  const trimmed = text.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/.exec(trimmed);
  return fenced?.[1] ?? trimmed;
}
