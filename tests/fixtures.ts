import type { AnalysisResult } from '../shared/schema';

export function sampleResult(overrides: Partial<AnalysisResult> = {}): AnalysisResult {
  return {
    document: {
      fileName: 'umowa.pdf',
      pages: 11,
      language: 'pl',
      type: 'umowa',
      title: 'Service agreement No. 14/2026',
      originalTitle: 'Umowa o świadczenie usług nr 14/2026',
      date: '2026-03-02',
    },
    summary:
      'This is a service agreement. The contractor delivers an IT system. The net fee is PLN 68,080.50.',
    keyPoints: ['Delivery of an IT system', 'Two instalments', 'Twelve-month warranty'],
    entities: { organizations: ['Alfa Sp. z o.o.'], people: ['Jan Kowalski'] },
    amounts: [{ value: 68080.5, currency: 'PLN', context: 'Total net fee', sourcePage: 3 }],
    dates: [{ date: '2026-03-02', context: 'Signing date', sourcePage: 1 }],
    keywords: ['agreement'],
    outputLanguage: 'en',
    warnings: [],
    processing: {
      method: 'text',
      coverage: 'full',
      textPages: [1, 2, 3],
      visualPages: [],
      blankPages: [],
      unprocessedPages: [],
      model: 'gemini-test-model',
      modelCalls: 1,
    },
    ...overrides,
  };
}

/** In-memory Storage for history tests. */
export class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  get length() {
    return this.data.size;
  }
  clear() {
    this.data.clear();
  }
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}
