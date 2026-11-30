import { useMemo, useState } from 'react';
import type { AnalysisResult } from '../../shared/schema';
import { downloadJson, exportFileName, serializeResult } from '../lib/exportJson';
import { useI18n } from '../lib/i18n';
import { Icon } from './Icon';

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
      <div className="json-toolbar">
        <span className="json-file">
          <Icon name="document" />
          {exportFileName(result.document.fileName)}
        </span>
        <button type="button" className="button button--code" onClick={() => void copy()}>
          <Icon name="copy" />
          {t('actions.copyJson')}
        </button>
        <button
          type="button"
          className="button button--primary"
          onClick={() => downloadJson(result)}
        >
          <Icon name="download" />
          {t('actions.downloadJson')}
        </button>
        <span role="status" className="json-status">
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
