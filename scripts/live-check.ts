/**
 * Live check against a deployed Worker: sends a prepared AnalyzeRequest JSON file to
 * POST /api/analyze with an allowed Origin, then validates the response with the shared Zod
 * schemas. No API key is involved here: the key lives only in the Worker's secrets.
 *
 * Usage (bundle first, the shared modules are TypeScript):
 *   npx esbuild scripts/live-check.ts --bundle --platform=node --format=esm --outfile=<tmp>/live-check.mjs
 *   node <tmp>/live-check.mjs <workerBaseUrl> <request.json> [origin] [result-out.json]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { analyzeRequestSchema, analyzeSuccessSchema, apiErrorSchema } from '../shared/schema';

const [baseUrl, payloadPath, origin = 'https://yahyalendani.me', outPath] = process.argv.slice(2);
if (!baseUrl || !payloadPath) {
  process.stderr.write('usage: live-check <workerBaseUrl> <request.json> [origin] [out.json]\n');
  process.exit(2);
}

const request = analyzeRequestSchema.parse(JSON.parse(readFileSync(payloadPath, 'utf8')));
const started = performance.now();
const response = await fetch(new URL('/api/analyze', baseUrl), {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: origin },
  body: JSON.stringify(request),
});
const elapsedMs = Math.round(performance.now() - started);
const body: unknown = await response.json();

const report: Record<string, unknown> = {
  status: response.status,
  elapsedMs,
  allowOrigin: response.headers.get('access-control-allow-origin'),
};
const success = analyzeSuccessSchema.safeParse(body);
if (success.success) {
  const { result, meta } = success.data;
  report.schemaValid = true;
  report.serverDurationMs = meta.serverDurationMs;
  report.document = result.document;
  report.outputLanguage = result.outputLanguage;
  report.summary = result.summary;
  report.summarySentences = result.summary.split(/(?<=[.!?])\s+/).filter(Boolean).length;
  report.keyPoints = result.keyPoints;
  report.amounts = result.amounts;
  report.dates = result.dates;
  report.processing = result.processing;
  report.warnings = result.warnings;
  if (outPath) writeFileSync(outPath, JSON.stringify(result, null, 2));
} else {
  const error = apiErrorSchema.safeParse(body);
  report.schemaValid = false;
  report.error = error.success ? error.data : body;
  report.issues = success.error.issues.slice(0, 5);
}
process.stdout.write(JSON.stringify(report, null, 2) + '\n');
process.exitCode = success.success ? 0 : 1;
