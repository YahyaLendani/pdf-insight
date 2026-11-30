/** Expected facts for the synthetic fixtures in scripts/fixtures/ (never for a supplied document). */
import type { ChangedTerm } from './semantic-checks';

/** bare-year-request.json prints only these day-precise dates. */
export const BARE_YEAR_ALLOWED_DATES = ['2026-05-05', '2026-06-01', '2027-05-31'];

/** amendment-request.json: Annex 1 (page 2) changes these three terms of the page 1 contract. */
export const AMENDMENT_TERMS: ChangedTerm[] = [
  { name: 'workstations', original: /(?<!\d)40(?!\d)/, amended: /(?<!\d)55(?!\d)/ },
  { name: 'monthly fee', original: /(?<!\d)8000(?!\d)/, amended: /(?<!\d)10400(?!\d)/ },
  {
    name: 'deployment deadline',
    original: /30\s*(kwietnia|april)|april\s*30|2026-04-30|30\.04\.2026/i,
    amended: /15\s*(czerwca|june)|june\s*15|2026-06-15|15\.06\.2026/i,
  },
];
export const AMENDMENT_EFFECTIVE_AMOUNTS = [10400];
export const AMENDMENT_PRINTED_DATES = [
  '2026-02-02', '2026-03-01', '2026-04-30', '2028-02-28',
  '2026-04-20', '2026-06-15', '2026-06-30', '2026-07-01',
]; // prettier-ignore

/**
 * month-table-request.json: day-precise dates printed on each page. Page 2 prints its table rows
 * and plan rows only as months, years and quarters, and page 1 prints 1 September 2025, so a
 * table row given as 2025-09-01 with page 2 is an invented date even though the date exists.
 */
export const MONTH_TABLE_PRINTED_DATES: Record<number, string[]> = {
  1: ['2026-07-15', '2025-09-01', '2026-02-28', '2026-04-01', '2026-09-30'],
  2: ['2026-07-20'],
};
