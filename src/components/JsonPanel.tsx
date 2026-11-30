import { useMemo, useState } from 'react';
import type { AnalysisResult } from '../../shared/schema';
import { downloadJson, serializeResult } from '../lib/exportJson';
import { useI18n } from '../lib/i18n';

export function JsonPanel({ result }: { result: AnalysisResult }) {
  const { t } = useI18n();
  const json = useMemo(() => serializeResult(result), [result]);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json);
      setCopyState('copied');
    } catch {
      setCopyState('failed'); // download keeps working regardless
    }
  };

  return (
    <div className="json-panel">
      <div className="actions">
        <button type="button" className="button" onClick={() => void copy()}>
          {t('actions.copyJson')}
        </button>
        <button
          type="button"
          className="button button--primary"
          onClick={() => downloadJson(result)}
        >
          {t('actions.downloadJson')}
        </button>
        <span role="status" className="hint">
          {copyState === 'copied'
            ? t('actions.copied')
            : copyState === 'failed'
              ? t('actions.copyFailed')
              : ''}
        </span>
      </div>
      <pre className="json-view" tabIndex={0} aria-label="JSON">
        <code>{json}</code>
      </pre>
    </div>
  );
}
