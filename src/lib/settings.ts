import type { OutputLanguageMode } from '../../shared/schema';

export type UiLanguage = 'en' | 'pl';

export interface Settings {
  ui: UiLanguage;
  output: OutputLanguageMode;
}

/**
 * English UI and English analysis by default. `?ui=pl&output=document` is the reviewer preset
 * matching the brief (Polish UI, values in the document's own language).
 */
export function readSettings(search: string): Settings {
  const params = new URLSearchParams(search);
  return {
    ui: params.get('ui') === 'pl' ? 'pl' : 'en',
    output: params.get('output') === 'document' ? 'document' : 'en',
  };
}

/** Rewrites only the query string, so the GitHub Pages base path (/<repo>/) is preserved. */
export function settingsToSearch(currentSearch: string, settings: Settings): string {
  const params = new URLSearchParams(currentSearch);
  params.set('ui', settings.ui);
  params.set('output', settings.output);
  return `?${params.toString()}`;
}
