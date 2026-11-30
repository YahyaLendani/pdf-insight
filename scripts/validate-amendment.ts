/**
 * Live-output check for scripts/fixtures/amendment-request.json (synthetic, unrelated to any
 * supplied document). Annex 1 changes three terms; a statement that gives an original value
 * must also give the amended one, and only printed dates may appear.
 *
 *   npx esbuild scripts/validate-amendment.ts --bundle --platform=node --format=esm --outfile=<tmp>/amendment.mjs
 *   node <tmp>/amendment.mjs <result.json> [...]
 */
import { readFileSync } from 'node:fs';
import { analysisResultSchema } from '../shared/schema';
import { checkAmendments, checkNoInventedDates } from './semantic-checks';
import {
  AMENDMENT_EFFECTIVE_AMOUNTS,
  AMENDMENT_PRINTED_DATES,
  AMENDMENT_TERMS,
} from './fixture-specs';

const files = process.argv.slice(2);
let failed = false;
for (const file of files) {
  const result = analysisResultSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
  const amend = checkAmendments(result, AMENDMENT_TERMS, AMENDMENT_EFFECTIVE_AMOUNTS);
  const dates = checkNoInventedDates(result, AMENDMENT_PRINTED_DATES);
  const ok = amend.ok && dates.ok;
  failed ||= !ok;
  process.stdout.write(`${ok ? 'PASS' : 'FAIL'} ${file}\n`);
  for (const f of [...amend.failures, ...dates.failures]) process.stdout.write(`  - ${f}\n`);
  for (const n of amend.notes) process.stdout.write(`  note: ${n}\n`);
}
process.exitCode = failed ? 1 : 0;
