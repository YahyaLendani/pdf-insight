import { formatBytes } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { Icon } from './Icon';

interface Props {
  file: File;
  pageCount: number | null;
  onAnalyze: (() => void) | null;
  onChooseAnother: () => void;
}

/** The selected PDF as a document card: name, size, pages and the next action. */
export function FilePanel({ file, pageCount, onAnalyze, onChooseAnother }: Props) {
  const { t, locale } = useI18n();
  return (
    <section className="doc-card" aria-labelledby="file-heading">
      <span className="doc-thumb" aria-hidden="true">
        <Icon name="document" />
        <span className="doc-thumb-label">PDF</span>
      </span>
      <div className="doc-body">
        <h2 id="file-heading" className="doc-heading">
          {t('file.selected')}
        </h2>
        <p className="file-name">{file.name}</p>
        <dl className="doc-meta">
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
      </div>
      <div className="actions doc-actions">
        {onAnalyze && (
          <button
            type="button"
            className="button button--primary button--large"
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
