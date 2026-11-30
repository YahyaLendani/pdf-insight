/**
 * Date-precision check of results against the request they were produced from. It uses the
 * Worker's own date-grounding logic (worker/src/grounding.ts), so it shows what the deployed
 * filter keeps and drops; it is not an independent oracle.
 *
 * - FAIL: a dates[] entry cited from a text page whose text does not print that day-precise date,
 *   or a full date in the summary or key points that no text page prints.
 * - UNVERIFIABLE: entries cited from scanned pages (no text to check), listed, never counted as
 *   verified. A narrative date may also come from a scanned page; those are listed too.
 *
 *   npx esbuild scripts/validate-dates.ts --bundle --platform=node --format=esm --outfile=<tmp>/dates.mjs
 *   node <tmp>/dates.mjs <request.json> <result.json> [...]
 */
import { readFileSync } from 'node:fs';
import { analysisResultSchema, analyzeRequestSchema } from '../shared/schema';
import { fullDatesInText } from '../worker/src/grounding';
import { narrativeStatements } from './semantic-checks';

const [requestFile, ...resultFiles] = process.argv.slice(2);
if (!requestFile || resultFiles.length === 0) {
  process.stderr.write('usage: dates.mjs <request.json> <result.json> [...]\n');
  process.exit(2);
}
const request = analyzeRequestSchema.parse(JSON.parse(readFileSync(requestFile, 'utf8')));
const byPage = new Map(request.pages.map((p) => [p.page, fullDatesInText(p.text)]));
const anywhere = new Set([...byPage.values()].flatMap((s) => [...s]));
const scanned = new Set(request.images.map((i) => i.page));

let failed = false;
for (const file of resultFiles) {
  const result = analysisResultSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
  const failures: string[] = [];
  const unverifiable: string[] = [];
  let verified = 0;
  for (const e of result.dates) {
    const label = `${e.date} p.${e.sourcePage ?? '-'} "${e.context}"`;
    if (e.sourcePage !== null && scanned.has(e.sourcePage)) unverifiable.push(label);
    else if (e.sourcePage === null ? anywhere.has(e.date) : byPage.get(e.sourcePage)?.has(e.date))
      verified += 1;
    else failures.push(`dates[]: not printed on the cited page: ${label}`);
  }
  for (const statement of narrativeStatements(result)) {
    for (const date of fullDatesInText(statement)) {
      if (anywhere.has(date)) continue;
      if (scanned.size > 0)
        unverifiable.push(`narrative ${date} (text pages do not print it): "${statement}"`);
      else failures.push(`narrative states ${date}, not printed: "${statement}"`);
    }
  }
  const doc = result.document.date;
  if (doc !== null && !anywhere.has(doc)) {
    (scanned.size > 0 ? unverifiable : failures).push(`document.date ${doc} not printed in text`);
  }
  failed ||= failures.length > 0;
  process.stdout.write(
    `${failures.length === 0 ? 'PASS' : 'FAIL'} ${file}: ${result.dates.length} dates, ${verified} printed on the cited text page, ${unverifiable.length} unverifiable\n`,
  );
  for (const f of failures) process.stdout.write(`  - ${f}\n`);
  for (const u of unverifiable) process.stdout.write(`  ? ${u}\n`);
}
process.exitCode = failed ? 1 : 0;
