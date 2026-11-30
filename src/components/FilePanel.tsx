import type { ReactNode } from 'react';
import { formatBytes } from '../lib/format';
import { useI18n } from '../lib/i18n';

interface Props {
  file: File;
  pageCount: number | null;
  onAnalyze: (() => void) | null;
  onChooseAnother: () => void;
  /** Progress for this file, set on the same page while it is being analyzed. */
  children?: ReactNode;
}

/** The selected PDF as a title page: its name, size and pages, then the next action. */
export function FilePanel({ file, pageCount, onAnalyze, onChooseAnother, children }: Props) {
  const { t, locale } = useI18n();
  return (
    <section className="file-page" aria-labelledby="file-heading">
      <h2 id="file-heading" className="display display--small">
        {t('file.selected')}
      </h2>
      <div className="sheet">
        <p className="file-name">{file.name}</p>
        <dl className="file-meta">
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
        {children}
        {(onAnalyze || !children) && (
          <div className="actions">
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
            <button type="button" className="button button--text" onClick={onChooseAnother}>
              {t('actions.chooseAnother')}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
