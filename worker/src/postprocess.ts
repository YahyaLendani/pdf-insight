import type {
  Amount,
  AnalysisResult,
  AnalyzeRequest,
  DateEntry,
  Warning,
} from '../../shared/schema';
import { DATE_GROUNDING_LANGUAGES, amountAppearsInText, fullDatesInText } from './grounding';
import type { ModelOutput } from './modelOutput';

/**
 * Consistency checks that a schema cannot express: every page reference must point at a page
 * that was actually supplied to the model. Returned issues trigger the single repair attempt.
 */
export function collectConsistencyIssues(output: ModelOutput, request: AnalyzeRequest): string[] {
  const supplied = suppliedPages(request);
  const issues: string[] = [];
  output.amounts.forEach((amount, i) => {
    if (amount.sourcePage !== null && !supplied.has(amount.sourcePage)) {
      issues.push(`amounts[${i}].sourcePage ${amount.sourcePage} is not a supplied page`);
    }
  });
  output.dates.forEach((entry, i) => {
    if (entry.sourcePage !== null && !supplied.has(entry.sourcePage)) {
      issues.push(`dates[${i}].sourcePage ${entry.sourcePage} is not a supplied page`);
    }
  });
  output.instructionLikeContent.forEach((item, i) => {
    if (!supplied.has(item.page)) {
      issues.push(`instructionLikeContent[${i}].page ${item.page} is not a supplied page`);
    }
  });
  return issues;
}

export interface BuildMeta {
  model: string;
  modelCalls: number;
}

/** Turns validated model output into the public AnalysisResult contract. */
export function buildResult(
  output: ModelOutput,
  request: AnalyzeRequest,
  meta: BuildMeta,
): AnalysisResult {
  const textPages = request.pages.map((p) => p.page).sort(byNumber);
  const visualPages = request.images.map((i) => i.page).sort(byNumber);
  const blankPages = [...request.blankPages].sort(byNumber);
  const unprocessedPages = [...request.unprocessedPages].sort(byNumber);

  const amounts = dedupeAmounts(output.amounts);
  const grounded = groundDates(output, request);
  const dates = dedupeDates(grounded.dates);
  const warnings: Warning[] = [];

  if (visualPages.length > 0) {
    warnings.push({
      code: 'SCANNED_PAGES_READ_VISUALLY',
      pages: visualPages,
      message:
        'These pages have no usable text layer and were read from page images by the AI model. Verify facts taken from them.',
    });
  }
  if (unprocessedPages.length > 0) {
    warnings.push({
      code: 'PAGES_NOT_ANALYZED',
      pages: unprocessedPages,
      message:
        'These scanned pages were not analyzed, so the result does not cover the whole document. Later amendments or terms on them may be missing.',
    });
  }
  if (blankPages.length > 0) {
    warnings.push({
      code: 'BLANK_PAGES',
      pages: blankPages,
      message: 'No text or images were detected on these pages.',
    });
  }
  const injectionPages = unique(output.instructionLikeContent.map((item) => item.page));
  if (injectionPages.length > 0) {
    warnings.push({
      code: 'INSTRUCTION_LIKE_TEXT_EXCLUDED',
      pages: injectionPages,
      message:
        'Text addressed to an AI system was found in the document. It was treated as untrusted content, not as part of the agreement, and excluded from the results.',
    });
  }
  const ungroundedPages = findUngroundedAmountPages(amounts, request);
  if (ungroundedPages.length > 0) {
    warnings.push({
      code: 'AMOUNT_NOT_LOCATED_IN_TEXT',
      pages: ungroundedPages,
      message:
        'Some amounts could not be found verbatim in the cited page text (they may be written in words or derived). Verify them against the document.',
    });
  }

  const outputLanguage = request.outputLanguage === 'en' ? 'en' : (output.language ?? 'en');

  return {
    document: {
      fileName: request.fileName,
      pages: request.pageCount,
      language: output.language,
      type: output.type,
      title: output.title,
      originalTitle: output.originalTitle,
      date: grounded.documentDate,
    },
    summary: output.summarySentences.map(ensureSentenceEnd).join(' '),
    keyPoints: dedupeStrings(output.keyPoints),
    entities: {
      organizations: dedupeStrings(output.organizations),
      people: dedupeStrings(output.people),
    },
    amounts,
    dates,
    keywords: dedupeStrings(output.keywords),
    outputLanguage,
    warnings,
    processing: {
      method: visualPages.length === 0 ? 'text' : textPages.length === 0 ? 'vision' : 'text+vision',
      coverage: unprocessedPages.length > 0 ? 'partial' : 'full',
      textPages,
      visualPages,
      blankPages,
      unprocessedPages,
      model: meta.model,
      modelCalls: meta.modelCalls,
    },
  };
}

/** Case- and whitespace-insensitive de-duplication that keeps the first spelling. */
export function dedupeStrings(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const trimmed = value.trim().replace(/\s+/g, ' ');
    const key = trimmed.toLocaleLowerCase();
    if (trimmed === '' || seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

/**
 * Removes exact repeats only. Equal values with different contexts (e.g. two milestones of
 * 27 675 PLN) are distinct facts and are kept.
 */
export function dedupeAmounts(amounts: Amount[]): Amount[] {
  const seen = new Set<string>();
  return amounts.filter((amount) => {
    const key = [
      amount.value,
      amount.currency ?? '',
      amount.context.trim().toLocaleLowerCase(),
    ].join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function dedupeDates(dates: DateEntry[]): DateEntry[] {
  const seen = new Set<string>();
  return dates.filter((entry) => {
    const key = `${entry.date}|${entry.context.trim().toLocaleLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Structured dates must be printed, to the day, on the page they cite. A date the model built
 * from a year-, month- or quarter-only reference (a table row "wrzesień 2025" → 2025-09-01) is
 * not printed there, so it is omitted; the schema has no partial-date form and a day is never
 * invented. The same date printed on another page does not count. Dates cited from scanned pages
 * have no text to check and are kept (the scanned-page warning covers them); so are all dates of
 * documents in languages whose month words are not known here. Narrative text is not changed.
 */
export function groundDates(
  output: Pick<ModelOutput, 'language' | 'date' | 'dates'>,
  request: AnalyzeRequest,
): { dates: DateEntry[]; documentDate: string | null } {
  if (output.language === null || !DATE_GROUNDING_LANGUAGES.has(output.language)) {
    return { dates: output.dates, documentDate: output.date };
  }
  const datesByPage = new Map(request.pages.map((p) => [p.page, fullDatesInText(p.text)]));
  const anywhere = new Set([...datesByPage.values()].flatMap((set) => [...set]));
  // An unattributed date may come from a scanned page, which cannot be checked.
  const unattributedOk = (date: string) => anywhere.has(date) || request.images.length > 0;

  const dates = output.dates.filter((entry) => {
    if (entry.sourcePage === null) return unattributedOk(entry.date);
    const printed = datesByPage.get(entry.sourcePage);
    return printed === undefined || printed.has(entry.date);
  });
  const documentDate = output.date !== null && !unattributedOk(output.date) ? null : output.date;
  return { dates, documentDate };
}

function findUngroundedAmountPages(amounts: Amount[], request: AnalyzeRequest): number[] {
  const textByPage = new Map(request.pages.map((p) => [p.page, p.text]));
  const pages = new Set<number>();
  for (const amount of amounts) {
    if (amount.sourcePage === null) continue;
    const text = textByPage.get(amount.sourcePage);
    // Only text pages can be checked; scanned pages are covered by their own warning.
    if (text !== undefined && !amountAppearsInText(amount.value, text)) {
      pages.add(amount.sourcePage);
    }
  }
  return [...pages].sort(byNumber);
}

function suppliedPages(request: AnalyzeRequest): Set<number> {
  return new Set([...request.pages.map((p) => p.page), ...request.images.map((i) => i.page)]);
}

function ensureSentenceEnd(sentence: string): string {
  const trimmed = sentence.trim();
  return /[.!?…。]["'”»)]*$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function unique(values: number[]): number[] {
  return [...new Set(values)].sort(byNumber);
}

function byNumber(a: number, b: number): number {
  return a - b;
}
