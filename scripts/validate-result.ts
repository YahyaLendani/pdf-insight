/**
 * Validates a JSON file downloaded from the app ("Download JSON") against the shared
 * AnalysisResult schema.
 *
 *   npx esbuild scripts/validate-result.ts --bundle --platform=node --format=esm --outfile=<tmp>/validate.mjs
 *   node <tmp>/validate.mjs <downloaded.json> [more.json ...]
 */
import { readFileSync } from 'node:fs';
import { analysisResultSchema } from '../shared/schema';

const files = process.argv.slice(2);
if (files.length === 0) {
  process.stderr.write('usage: validate-result <file.json> [...]\n');
  process.exit(2);
}
let failed = false;
for (const file of files) {
  const parsed = analysisResultSchema.safeParse(JSON.parse(readFileSync(file, 'utf8')));
  if (parsed.success) {
    const { document, processing, warnings } = parsed.data;
    process.stdout.write(
      `VALID ${file}: type=${document.type} language=${document.language ?? 'null'} ` +
        `coverage=${processing.coverage} warnings=${warnings.map((w) => w.code).join(',') || 'none'}\n`,
    );
  } else {
    failed = true;
    process.stdout.write(`INVALID ${file}\n${JSON.stringify(parsed.error.issues, null, 2)}\n`);
  }
}
process.exitCode = failed ? 1 : 0;
