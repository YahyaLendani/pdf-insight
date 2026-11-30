import type { AnalysisResult } from '../../shared/schema';

/** One serializer for both the JSON preview and the download, so they cannot diverge. */
export function serializeResult(result: AnalysisResult): string {
  return `${JSON.stringify(result, null, 2)}\n`;
}

export function exportFileName(sourceName: string): string {
  const base = sourceName
    .replace(/\.pdf$/i, '')
    .replace(/[^\p{L}\p{N}._-]+/gu, '_')
    .slice(0, 80);
  return `${base || 'document'}.insight.json`;
}

export function downloadJson(result: AnalysisResult): void {
  const blob = new Blob([serializeResult(result)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = exportFileName(result.document.fileName);
    link.rel = 'noopener';
    document.body.append(link);
    link.click();
    link.remove();
  } finally {
    // Give the browser a moment to start the download before releasing the object URL.
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }
}
