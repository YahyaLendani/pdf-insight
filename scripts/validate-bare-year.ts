/**
 * Live-output check for scripts/fixtures/bare-year-request.json. That fixture prints only three
 * day-precise dates; its other references (a bare year, a quarter, a month) must not become
 * full dates anywhere in the result.
 *
 *   npx esbuild scripts/validate-bare-year.ts --bundle --platform=node --format=esm --outfile=<tmp>/bare-year.mjs
 *   node <tmp>/bare-year.mjs <result.json> [...]
 */
import { readFileSync } from 'node:fs';
import { analysisResultSchema } from '../shared/schema';
import { checkNoInventedDates } from './semantic-checks';
import { BARE_YEAR_ALLOWED_DATES } from './fixture-specs';

const files = process.argv.slice(2);
let failed = false;
for (const file of files) {
  const result = analysisResultSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
  const report = checkNoInventedDates(result, BARE_YEAR_ALLOWED_DATES);
  failed ||= !report.ok;
  process.stdout.write(`${report.ok ? 'PASS' : 'FAIL'} ${file}\n`);
  for (const f of report.failures) process.stdout.write(`  - ${f}\n`);
}
process.exitCode = failed ? 1 : 0;
