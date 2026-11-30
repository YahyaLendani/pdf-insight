/**
 * Deterministic semantic checks for live-model evaluations on the synthetic fixtures in
 * scripts/fixtures/. Schema validity says nothing about factual correctness; these checks look
 * at what the result actually claims. They test the checker logic only; whether the real model
 * passes them is measured by running them against live output, never by mocked results.
 */
import type { AnalysisResult } from '../shared/schema';

export interface CheckReport {
  ok: boolean;
  failures: string[];
  notes: string[];
}

/** Narrative fields: each summary sentence and each key point is one "statement". */
export function narrativeStatements(result: AnalysisResult): string[] {
  // Split only before a capital letter, so Polish "… 2026 r. 55 stanowisk" stays one sentence.
  const sentences = result.summary.split(/(?<=[.!?])\s+(?=[A-ZĄĆĘŁŃÓŚŹŻ])/u).filter(Boolean);
  return [...sentences, ...result.keyPoints];
}

const MONTHS: Record<string, number> = {
  stycznia: 1, lutego: 2, marca: 3, kwietnia: 4, maja: 5, czerwca: 6, lipca: 7, sierpnia: 8,
  września: 9, października: 10, listopada: 11, grudnia: 12, january: 1, february: 2, march: 3,
  april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11,
  december: 12,
}; // prettier-ignore

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

/** Finds day-precise dates written in prose (ISO, dd.mm.yyyy, "5 maja 2026", "May 5, 2026"). */
export function fullDatesInText(text: string): string[] {
  const found: string[] = [];
  for (const m of text.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) found.push(m[0]);
  for (const m of text.matchAll(/\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/g)) {
    found.push(iso(Number(m[3]), Number(m[2]), Number(m[1])));
  }
  const names = Object.keys(MONTHS).join('|');
  for (const m of text.matchAll(new RegExp(`\\b(\\d{1,2})\\s+(${names})\\s+(\\d{4})`, 'giu'))) {
    found.push(iso(Number(m[3]), MONTHS[(m[2] ?? '').toLowerCase()] ?? 0, Number(m[1])));
  }
  for (const m of text.matchAll(new RegExp(`\\b(${names})\\s+(\\d{1,2}),?\\s+(\\d{4})`, 'giu'))) {
    found.push(iso(Number(m[3]), MONTHS[(m[1] ?? '').toLowerCase()] ?? 0, Number(m[2])));
  }
  return found;
}

/** Every structured or narrative day-precise date must be one the source text prints. */
export function checkNoInventedDates(result: AnalysisResult, allowed: string[]): CheckReport {
  const failures: string[] = [];
  for (const entry of result.dates) {
    if (!allowed.includes(entry.date)) {
      failures.push(
        `dates[] contains ${entry.date} ("${entry.context}") not printed in the source`,
      );
    }
  }
  for (const statement of [
    ...narrativeStatements(result),
    ...result.amounts.map((a) => a.context),
  ]) {
    for (const date of fullDatesInText(statement)) {
      if (!allowed.includes(date))
        failures.push(`text states ${date}, not printed: "${statement}"`);
    }
  }
  return { ok: failures.length === 0, failures, notes: [] };
}

/** "10 400,00" / "10,400" / "10400" all become "10400…" so value patterns can match. */
export function normalizeNumbers(text: string): string {
  // JavaScript's \s already includes no-break and narrow no-break spaces.
  return text.replace(/(\d)[\s.,](?=\d{3}(?!\d))/g, '$1');
}

export interface ChangedTerm {
  name: string;
  /** Matches the superseded value as it may be written in Polish or English prose. */
  original: RegExp;
  /** Matches the amended (effective) value. */
  amended: RegExp;
}

/**
 * A changed term may be omitted (selective summaries are allowed), but a statement that gives
 * the original value must also give the amended one, so it never presents a superseded term
 * as current. Amounts must keep the effective value when they list the original one.
 */
export function checkAmendments(
  result: AnalysisResult,
  terms: ChangedTerm[],
  effectiveAmounts: number[],
): CheckReport {
  const failures: string[] = [];
  const notes: string[] = [];
  const statements = narrativeStatements(result).map(normalizeNumbers);
  for (const term of terms) {
    const withOriginal = statements.filter((s) => term.original.test(s));
    const withAmended = statements.filter((s) => term.amended.test(s));
    for (const s of withOriginal) {
      if (!term.amended.test(s))
        failures.push(`${term.name}: superseded value stated alone: "${s}"`);
    }
    if (withOriginal.length === 0 && withAmended.length === 0) {
      notes.push(`${term.name}: not mentioned in summary or key points`);
    }
  }
  const values = result.amounts.map((a) => a.value);
  for (const value of effectiveAmounts) {
    if (!values.includes(value)) failures.push(`amounts[] lacks the effective amount ${value}`);
  }
  return { ok: failures.length === 0, failures, notes };
}
