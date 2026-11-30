/**
 * Source-grounding check for monetary values: does the number appear verbatim (in any common
 * Polish or English formatting) in the text of the page the model cited? A miss does not prove
 * the value is wrong (it may be written out in words or be on a scanned page), so the result is
 * surfaced as a warning rather than silently dropping data.
 */
export function amountAppearsInText(value: number, text: string): boolean {
  // NBSP, narrow NBSP and thin space are common thousands separators in Polish documents.
  const normalized = text.replace(/[\u00a0\u202f\u2009]/g, ' ');
  // PDF line wrapping can split a grouped number ("295\n200,00 zł"). The joined variant is
  // checked in addition to the original, so a value at the start of a line that follows a
  // number still matches.
  const variants = [normalized, normalized.replace(/(\d)\n(?=\d)/g, '$1 ')];
  return formatCandidates(value).some((candidate) =>
    variants.some((variant) => containsNumber(variant, candidate)),
  );
}

/** All spellings we accept for a value: 68080.5 -> "68 080,50", "68080.50", "68,080.50", ... */
export function formatCandidates(value: number): string[] {
  const absolute = Math.abs(value);
  const cents = Math.round(absolute * 100);
  const integerPart = Math.floor(cents / 100).toString();
  const fraction = (cents % 100).toString().padStart(2, '0');
  const hasFraction = fraction !== '00';

  const groupings = [
    integerPart,
    groupThousands(integerPart, ' '),
    groupThousands(integerPart, ','),
    groupThousands(integerPart, '.'),
    groupThousands(integerPart, "'"),
  ];
  const candidates = new Set<string>();
  for (const grouped of groupings) {
    const separators = grouped.includes(',') ? ['.'] : grouped.includes('.') ? [','] : [',', '.'];
    for (const decimalSeparator of separators) {
      candidates.add(`${grouped}${decimalSeparator}${fraction}`);
      if (hasFraction && fraction.endsWith('0')) {
        candidates.add(`${grouped}${decimalSeparator}${fraction[0]}`);
      }
    }
    if (!hasFraction) candidates.add(grouped);
  }
  return [...candidates];
}

function groupThousands(integerPart: string, separator: string): string {
  return integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, separator);
}

/**
 * Month words that can follow a day number in Polish and English text. Polish uses only the
 * genitive ("1 września"), so a nominative table label ("wrzesień 2025") never reads as a day.
 */
const MONTH_WORDS: Record<string, number> = {
  stycznia: 1, lutego: 2, marca: 3, kwietnia: 4, maja: 5, czerwca: 6, lipca: 7, sierpnia: 8,
  września: 9, października: 10, listopada: 11, grudnia: 12,
  sty: 1, lut: 2, mar: 3, kwi: 4, maj: 5, cze: 6, lip: 7, sie: 8, wrz: 9, paź: 10, lis: 11,
  gru: 12,
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8,
  september: 9, october: 10, november: 11, december: 12,
  jan: 1, feb: 2, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
}; // prettier-ignore

/** Languages whose month words are known here; dates in other languages cannot be checked. */
export const DATE_GROUNDING_LANGUAGES = new Set(['pl', 'en']);

const MONTH = Object.keys(MONTH_WORDS)
  .sort((a, b) => b.length - a.length)
  .join('|');
// A day, optionally followed by a bounded number of days of a range or list on the same line:
// "1", "1.", "1st", "1–15", "od 1 do 30", "1 i 2", "1 and 2".
// Bounding the repetition prevents quadratic backtracking on long repeated day-separator runs
// such as "1-1-1-..." when no month word follows.
const MAX_EXTRA_DAYS_IN_LIST = 6;
const DAY = String.raw`\d{1,2}(?:st|nd|rd|th)?\.?`;
const DAY_LIST = String.raw`${DAY}(?:[ \t]*(?:[-–—]|i|do|and|to|until|through)[ \t]*${DAY}){0,${MAX_EXTRA_DAYS_IN_LIST}}`;
// PDF line wrapping can put the day and the month on two lines ("z dniem 31\ngrudnia 2025").
// That join is refused when either line is a table row (cells joined by " | "), so a cell that
// ends in a number above a row label like "September 2025 | 99.8%" is not read as a date.
const DAY_MONTH_YEAR = new RegExp(
  String.raw`(?<![\d\p{L}])(${DAY_LIST})([ \t]*\n[ \t]*|[ \t]+)(?:of[ \t]+)?(${MONTH})\.?,?\s+(\d{4})(?!\d)`,
  'giu',
);
const MONTH_DAY_YEAR = new RegExp(
  String.raw`(?<![\p{L}])(${MONTH})\.?[ \t]+(${DAY_LIST}),?\s+(\d{4})(?!\d)`,
  'giu',
);
const NUMERIC_DMY = /(?<![\d.])(\d{1,2})[ \t]*([./-])[ \t]*(\d{1,2})[ \t]*\2[ \t]*(\d{4})(?!\d)/g;
const NUMERIC_YMD = /(?<![\d.])(\d{4})([./-])(\d{1,2})\2(\d{1,2})(?![\d])/g;

/**
 * Every day-precise date printed in `text`, as YYYY-MM-DD. Year-only, month-only and
 * quarter-only references ("2014 r.", "wrzesień 2025", "III kwartał 2027") yield nothing, so a
 * date the model built from them by adding a day cannot be found here.
 */
export function fullDatesInText(text: string): Set<string> {
  // Any whitespace except a line break (NBSP and thin spaces included) becomes a plain space.
  const normalized = text.replace(/[^\S\n]/g, ' ');
  const found = new Set<string>();
  const add = (year: number, month: number, day: number) => {
    const iso = `${year}-${pad2(month)}-${pad2(day)}`;
    if (isCalendarDate(year, month, day)) found.add(iso);
  };
  const days = (list: string) => [...list.matchAll(/\d{1,2}/g)].map((m) => Number(m[0]));

  for (const m of normalized.matchAll(DAY_MONTH_YEAR)) {
    const [dayList = '', separator = '', monthWord = '', year = ''] = m.slice(1);
    if (separator.includes('\n')) {
      const dayLineStart = normalized.lastIndexOf('\n', m.index) + 1;
      const monthLineStart = m.index + dayList.length + separator.length;
      const monthLineEnd = normalized.indexOf('\n', monthLineStart);
      const dayLine = normalized.slice(dayLineStart, m.index + dayList.length);
      const monthLine = normalized.slice(
        monthLineStart,
        monthLineEnd === -1 ? undefined : monthLineEnd,
      );
      if (dayLine.includes('|') || monthLine.includes('|')) continue;
    }
    const month = MONTH_WORDS[monthWord.toLowerCase()] ?? 0;
    for (const day of days(dayList)) add(Number(year), month, day);
  }
  for (const m of normalized.matchAll(MONTH_DAY_YEAR)) {
    const month = MONTH_WORDS[(m[1] ?? '').toLowerCase()] ?? 0;
    for (const day of days(m[2] ?? '')) add(Number(m[3]), month, day);
  }
  for (const m of normalized.matchAll(NUMERIC_DMY)) {
    const [a, b, year] = [Number(m[1]), Number(m[3]), Number(m[4])];
    add(year, b, a);
    // 04/01/2026 is 1 April in US documents; slashes are ambiguous, dots and dashes are not.
    if (m[2] === '/') add(year, a, b);
  }
  for (const m of normalized.matchAll(NUMERIC_YMD)) add(Number(m[1]), Number(m[3]), Number(m[4]));
  return found;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false;
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Substring match that refuses to match inside a longer number (e.g. "1 PLN" inside "11 PLN"). */
function containsNumber(text: string, candidate: string): boolean {
  let index = text.indexOf(candidate);
  while (index !== -1) {
    const before = text[index - 1] ?? '';
    const after = text.slice(index + candidate.length, index + candidate.length + 2);
    const digitBefore =
      /\d/.test(before) || /\d[ .,']$/.test(text.slice(Math.max(0, index - 2), index));
    const digitAfter =
      /^\d/.test(after) ||
      /^[.,']\d/.test(after) ||
      /^ \d{3}/.test(text.slice(index + candidate.length, index + candidate.length + 4));
    if (!digitBefore && !digitAfter) return true;
    index = text.indexOf(candidate, index + 1);
  }
  return false;
}
