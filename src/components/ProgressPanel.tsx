import { useEffect, useState } from 'react';
import { formatSeconds } from '../lib/format';
import { useI18n, type MessageKey } from '../lib/i18n';
import type { Stage } from '../lib/useAnalysis';

const STAGES: { id: Stage | 'complete'; label: MessageKey }[] = [
  { id: 'reading', label: 'stage.reading' },
  { id: 'analyzing', label: 'stage.analyzing' },
  { id: 'validating', label: 'stage.validating' },
  { id: 'complete', label: 'stage.complete' },
];

interface Props {
  stage: Stage;
  startedAt: number;
  onCancel: () => void;
}

/**
 * The real stages set like a table of contents, with a real elapsed timer; no invented
 * percentage for model progress.
 */
export function ProgressPanel({ stage, startedAt, onCancel }: Props) {
  const { t, locale } = useI18n();
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(performance.now()), 250);
    return () => window.clearInterval(id);
  }, []);
  const currentIndex = STAGES.findIndex((s) => s.id === stage);

  return (
    <section className="progress-panel" aria-labelledby="progress-heading">
      <h3 id="progress-heading" className="section-heading">
        {t('progress.title')}
      </h3>
      <ol className="stages">
        {STAGES.map((item, index) => {
          const status =
            index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'todo';
          return (
            <li
              key={item.id}
              className={`stage stage--${status}`}
              aria-current={status === 'current' ? 'step' : undefined}
            >
              <span className="stage-name">{t(item.label)}</span>
              <span className="stage-leader" aria-hidden="true" />
              <span className="stage-status">
                {status === 'current'
                  ? t('stage.current')
                  : status === 'done'
                    ? t('stage.done')
                    : ''}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="progress-foot">
        <p className="elapsed" aria-hidden="true">
          {t('progress.elapsed', { seconds: formatSeconds(Math.max(0, now - startedAt), locale) })}
        </p>
        <p className="visually-hidden" role="status">
          {t(STAGES[currentIndex]?.label ?? 'stage.reading')}
        </p>
        <button type="button" className="button" onClick={onCancel} data-autofocus>
          {t('actions.cancel')}
        </button>
      </div>
    </section>
  );
}
