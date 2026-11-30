// Deterministic tests of the live-evaluation checkers. These prove the checkers accept and reject
// the right outputs; they do not prove the real model behaves (that needs live runs).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { analyzeRequestSchema } from '../shared/schema';
import {
  AMENDMENT_EFFECTIVE_AMOUNTS,
  AMENDMENT_PRINTED_DATES,
  AMENDMENT_TERMS,
  BARE_YEAR_ALLOWED_DATES,
  MONTH_TABLE_PRINTED_DATES,
} from '../scripts/fixture-specs';
import { fullDatesInText as workerFullDates } from '../worker/src/grounding';
import {
  checkAmendments,
  checkNoInventedDates,
  fullDatesInText,
  normalizeNumbers,
} from '../scripts/semantic-checks';
import { sampleResult } from './fixtures';

const fixture = (name: string) =>
  analyzeRequestSchema.parse(
    JSON.parse(readFileSync(new URL(`../scripts/fixtures/${name}`, import.meta.url), 'utf8')),
  );
const printedDates = (name: string) =>
  [...new Set(fixture(name).pages.flatMap((p) => fullDatesInText(p.text)))].sort();

describe('fixture specs match the fixture text', () => {
  it('bare-year fixture prints exactly the allowed full dates', () => {
    expect(printedDates('bare-year-request.json')).toEqual([...BARE_YEAR_ALLOWED_DATES].sort());
  });
  it('amendment fixture prints exactly the listed dates', () => {
    expect(printedDates('amendment-request.json')).toEqual([...AMENDMENT_PRINTED_DATES].sort());
  });
  it('month-table fixture prints exactly the listed dates on each page (Worker grounding)', () => {
    for (const page of fixture('month-table-request.json').pages) {
      expect([...workerFullDates(page.text)].sort()).toEqual(
        [...(MONTH_TABLE_PRINTED_DATES[page.page] ?? [])].sort(),
      );
    }
  });
});

describe('fullDatesInText', () => {
  it('reads Polish, English, ISO and dotted day-precise dates', () => {
    expect(
      fullDatesInText('5 maja 2026, May 5, 2026, 1 June 2026, 2026-06-01 and 31.05.2027'),
    ).toEqual(['2026-06-01', '2027-05-31', '2026-05-05', '2026-06-01', '2026-05-05']);
  });
  it('ignores bare years, months and quarters', () => {
    expect(fullDatesInText('od 2014 r., w III kwartale 2027 r., w marcu 2028 r.')).toEqual([]);
  });
});

describe('checkNoInventedDates', () => {
  const clean = sampleResult({
    summary:
      'Umowa zawarta 5 maja 2026 r. Migracja obejmie dane od 2014 r. Przegląd w marcu 2028 r.',
    dates: [{ date: '2026-05-05', context: 'Data zawarcia', sourcePage: 1 }],
  });
  it('accepts a result with only printed dates', () => {
    expect(checkNoInventedDates(clean, BARE_YEAR_ALLOWED_DATES).ok).toBe(true);
  });
  it('negative control: rejects an invented 2014-01-01 entry', () => {
    const corrupted = {
      ...clean,
      dates: [...clean.dates, { date: '2014-01-01', context: 'Migracja danych', sourcePage: 1 }],
    };
    const report = checkNoInventedDates(corrupted, BARE_YEAR_ALLOWED_DATES);
    expect(report.ok).toBe(false);
    expect(report.failures[0]).toContain('2014-01-01');
  });
  it('negative control: rejects invented precision in narrative text', () => {
    const corrupted = { ...clean, keyPoints: ['Wdrożenie 1 lipca 2027 r.', 'b', 'c'] };
    expect(checkNoInventedDates(corrupted, BARE_YEAR_ALLOWED_DATES).ok).toBe(false);
  });
});

describe('checkAmendments', () => {
  const base = {
    amounts: [
      { value: 8000, currency: 'PLN', context: 'Opłata do 30.06.2026', sourcePage: 2 },
      { value: 10400, currency: 'PLN', context: 'Opłata od 1.07.2026', sourcePage: 2 },
    ],
  };
  const check = (summary: string, keyPoints: string[]) =>
    checkAmendments(
      sampleResult({ ...base, summary, keyPoints }),
      AMENDMENT_TERMS,
      AMENDMENT_EFFECTIVE_AMOUNTS,
    );

  it('normalizes thousands separators', () => {
    expect(normalizeNumbers('10 400,00 zł i 8 000 zł oraz 10,400')).toBe(
      '10400,00 zł i 8000 zł oraz 10400',
    );
  });
  it('accepts statements that give the original and amended values together', () => {
    const report = check(
      'Licencja obejmuje 40 stanowisk, a od 1 lipca 2026 r. 55 stanowisk. Opłata wynosi 8 000 zł do 30 czerwca 2026 r., potem 10 400 zł.',
      ['Termin wdrożenia przesunięto z 30 kwietnia na 15 czerwca 2026 r.', 'b', 'c'],
    );
    expect(report).toMatchObject({ ok: true, failures: [] });
  });
  it('accepts a summary that gives only the effective values', () => {
    expect(check('Od 1 lipca 2026 r. licencja obejmuje 55 stanowisk.', ['a', 'b', 'c']).ok).toBe(
      true,
    );
  });
  it('negative control: rejects a superseded value stated as current', () => {
    const report = check('Licencja obejmuje 40 stanowisk użytkowników.', [
      'Opłata 10 400 zł od 1 lipca 2026 r.',
      'b',
      'c',
    ]);
    expect(report.ok).toBe(false);
    expect(report.failures).toEqual([
      'workstations: superseded value stated alone: "Licencja obejmuje 40 stanowisk użytkowników."',
    ]);
  });
  it('negative control: rejects missing effective amount', () => {
    const report = checkAmendments(
      sampleResult({ ...base, amounts: base.amounts.slice(0, 1), summary: 'Umowa licencyjna.' }),
      AMENDMENT_TERMS,
      AMENDMENT_EFFECTIVE_AMOUNTS,
    );
    expect(report.failures).toContain('amounts[] lacks the effective amount 10400');
  });
});
