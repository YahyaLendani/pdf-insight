import type { AnalysisResult } from '../../shared/schema';
import { MAX_HISTORY_ENTRIES, type HistoryEntry } from '../lib/history';
import { useI18n } from '../lib/i18n';

interface Props {
  enabled: boolean;
  entries: HistoryEntry[];
  onToggle: (enabled: boolean) => void;
  onOpen: (result: AnalysisResult) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
}

export function HistoryPanel({ enabled, entries, onToggle, onOpen, onDelete, onClear }: Props) {
  const { t, locale } = useI18n();
  return (
    <section className="card card--quiet" aria-labelledby="history-heading">
      <h2 id="history-heading">{t('history.title')}</h2>
      <label className="checkbox">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => onToggle(event.target.checked)}
        />
        <span>{t('history.enable')}</span>
      </label>
      <p className="hint">{t('history.disclosure', { max: MAX_HISTORY_ENTRIES })}</p>
      {enabled &&
        (entries.length === 0 ? (
          <p className="hint">{t('history.empty')}</p>
        ) : (
          <>
            <ul className="history">
              {entries.map((entry) => (
                <li key={entry.id}>
                  <span className="history-name">{entry.result.document.fileName}</span>
                  <span className="hint">
                    {new Intl.DateTimeFormat(locale, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }).format(new Date(entry.savedAt))}
                  </span>
                  <span className="history-actions">
                    <button
                      type="button"
                      className="button button--small"
                      onClick={() => onOpen(entry.result)}
                    >
                      {t('history.open')}
                    </button>
                    <button
                      type="button"
                      className="button button--small"
                      onClick={() => onDelete(entry.id)}
                    >
                      {t('history.delete')}
                    </button>
                  </span>
                </li>
              ))}
            </ul>
            <button type="button" className="button button--small" onClick={onClear}>
              {t('history.clear')}
            </button>
          </>
        ))}
    </section>
  );
}
