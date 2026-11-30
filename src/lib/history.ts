import { z } from 'zod';
import { analysisResultSchema, type AnalysisResult } from '../../shared/schema';

/**
 * Opt-in local history (F-09). Only validated results are stored, never the PDF or its full
 * extracted text. Every read re-validates entries, and storage failures (private mode, quota,
 * blocked storage) never break the app.
 */
const ENABLED_KEY = 'pdf-insight:history-enabled';
const ENTRIES_KEY = 'pdf-insight:history:v1';
export const MAX_HISTORY_ENTRIES = 10;

const validTimestampSchema = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .refine((value) => Number.isFinite(Date.parse(value)), 'Expected a valid timestamp');

const entrySchema = z.object({
  id: z.string().min(1).max(64),
  savedAt: validTimestampSchema,
  result: analysisResultSchema,
});
export type HistoryEntry = z.infer<typeof entrySchema>;

export function isHistoryEnabled(storage: Storage | undefined = safeStorage()): boolean {
  try {
    return storage?.getItem(ENABLED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setHistoryEnabled(
  enabled: boolean,
  storage: Storage | undefined = safeStorage(),
): void {
  try {
    if (enabled) storage?.setItem(ENABLED_KEY, 'true');
    else {
      storage?.removeItem(ENABLED_KEY);
      storage?.removeItem(ENTRIES_KEY);
    }
  } catch {
    // Storage unavailable: history simply stays off.
  }
}

export function loadHistory(storage: Storage | undefined = safeStorage()): HistoryEntry[] {
  try {
    const raw = storage?.getItem(ENTRIES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item: unknown) => {
      const entry = entrySchema.safeParse(item);
      return entry.success ? [entry.data] : [];
    });
  } catch {
    return [];
  }
}

export function saveToHistory(
  result: AnalysisResult,
  storage: Storage | undefined = safeStorage(),
): HistoryEntry[] {
  const entry: HistoryEntry = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    savedAt: new Date().toISOString(),
    result,
  };
  const next = [entry, ...loadHistory(storage)].slice(0, MAX_HISTORY_ENTRIES);
  return writeHistory(next, storage);
}

export function deleteFromHistory(
  id: string,
  storage: Storage | undefined = safeStorage(),
): HistoryEntry[] {
  return writeHistory(
    loadHistory(storage).filter((entry) => entry.id !== id),
    storage,
  );
}

export function clearHistory(storage: Storage | undefined = safeStorage()): HistoryEntry[] {
  return writeHistory([], storage);
}

function writeHistory(entries: HistoryEntry[], storage: Storage | undefined): HistoryEntry[] {
  try {
    if (entries.length === 0) storage?.removeItem(ENTRIES_KEY);
    else storage?.setItem(ENTRIES_KEY, JSON.stringify(entries));
  } catch {
    // Quota exceeded or storage blocked: keep the in-memory list only.
  }
  return entries;
}

function safeStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}
