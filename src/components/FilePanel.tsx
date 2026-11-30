import { formatBytes } from '../lib/format';
import { useI18n } from '../lib/i18n';

interface Props {
  file: File;
  pageCount: number | null;
  onAnalyze: (() => void) | null;
  onChooseAnother: () => void;
}

export function FilePanel({ file, pageCount, onAnalyze, onChooseAnother }: Props) {
  const { t, locale } = useI18n();
  return (
    <section className="card" aria-labelledby="file-heading">
      <h2 id="file-heading">{t('file.selected')}</h2>
      <p className="file-name">{file.name}</p>
      <dl className="details details--inline">
        <div>
          <dt>{t('file.size')}</dt>
          <dd>{formatBytes(file.size, locale)}</dd>
        </div>
        <div>
          <dt>{t('file.pages')}</dt>
          <dd>{pageCount ?? '…'}</dd>
        </div>
      </dl>
      {pageCount === null && (
        <p className="hint" role="status">
          {t('file.opening')}
        </p>
      )}
      <div className="actions">
        {onAnalyze && (
          <button
            type="button"
            className="button button--primary"
            onClick={onAnalyze}
            data-autofocus
          >
            {t('actions.analyze')}
          </button>
        )}
        <button type="button" className="button" onClick={onChooseAnother}>
          {t('actions.chooseAnother')}
        </button>
      </div>
    </section>
  );
}
