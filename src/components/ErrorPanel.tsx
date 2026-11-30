import { useEffect, useRef } from 'react';
import type { ErrorCode } from '../lib/errors';
import { useI18n } from '../lib/i18n';
import { Icon } from './Icon';

interface Props {
  code: ErrorCode;
  retryAfterSeconds?: number;
  canRetry: boolean;
  onRetry: () => void;
  onChooseAnother: () => void;
}

/** Moves focus to the error so keyboard and screen-reader users land on it. */
export function ErrorPanel({ code, retryAfterSeconds, canRetry, onRetry, onChooseAnother }: Props) {
  const { t, error } = useI18n();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, [code]);

  return (
    <section className="error-panel" role="alert" aria-labelledby="error-heading">
      <h2 id="error-heading" className="panel-heading" ref={headingRef} tabIndex={-1}>
        <Icon name="alert" />
        {t('error.title')}
      </h2>
      <p>{error(code)}</p>
      {retryAfterSeconds !== undefined && retryAfterSeconds > 0 && (
        <p className="hint">≈ {retryAfterSeconds} s</p>
      )}
      <p className="hint mono">{code}</p>
      <div className="actions">
        {canRetry && (
          <button type="button" className="button button--primary" onClick={onRetry}>
            {t('actions.retry')}
          </button>
        )}
        <button type="button" className="button" onClick={onChooseAnother}>
          {t('actions.chooseAnother')}
        </button>
      </div>
    </section>
  );
}
