/**
 * Reproducible adversarial benchmark for `fullDatesInText` across all regex paths at the
 * Worker's allowed character limits (LIMITS.maxCharsPerPage and LIMITS.maxTotalChars).
 *
 * Usage (bundle first, like the other TypeScript scripts in scripts/):
 *   npx esbuild scripts/bench-grounding.ts --bundle --platform=node --format=esm --outfile=<tmp>/bench-grounding.mjs
 *   node <tmp>/bench-grounding.mjs
 */
import { LIMITS } from '../shared/limits';
import { fullDatesInText } from '../worker/src/grounding';

const pageLimit = LIMITS.maxCharsPerPage;
const totalLimit = LIMITS.maxTotalChars;

const cases: [string, string][] = [
  ['DMY repeated "1-" (30 KB page limit)', '1-'.repeat(pageLimit / 2)],
  ['DMY repeated "1 i " (30 KB page limit)', '1 i '.repeat(pageLimit / 4)],
  ['DMY repeated "1st-" (30 KB page limit)', '1st-'.repeat(pageLimit / 4)],
  ['DMY repeated "1-" (160 KB total limit)', '1-'.repeat(totalLimit / 2)],
  ['MDY "jan " + repeated "1-" (30 KB)', `jan ${'1-'.repeat(pageLimit / 2 - 2)}`],
  ['DMY spaces + newline (30 KB)', `1${' '.repeat(14_999)}\n${' '.repeat(14_999)}`],
  ['NUM_DMY "12.12." (30 KB)', '12.12.'.repeat(pageLimit / 6)],
  ['NUM_YMD "2026-01-" (30 KB)', '2026-01-'.repeat(pageLimit / 8)],
];

// Warm up V8 / RegExp JIT once before timing.
fullDatesInText('Umowa z 1 stycznia 2026 r., 01.04.2026, April 1, 2026, 2026-04-02.');

for (const [label, input] of cases) {
  const started = performance.now();
  const dates = fullDatesInText(input);
  const elapsedMs = (performance.now() - started).toFixed(2);
  process.stdout.write(
    `${label.padEnd(42)} len=${String(input.length).padStart(6)} dates=${dates.size} time=${elapsedMs} ms\n`,
  );
}
