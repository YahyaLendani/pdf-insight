import { useI18n, type MessageKey } from '../lib/i18n';
import { Icon } from './Icon';

export type StepStatus = 'todo' | 'current' | 'done' | 'failed';

interface Props {
  upload: StepStatus;
  analyze: StepStatus;
  results: StepStatus;
}

const STEPS: { id: keyof Props; label: MessageKey }[] = [
  { id: 'upload', label: 'flow.upload' },
  { id: 'analyze', label: 'flow.analyze' },
  { id: 'results', label: 'flow.results' },
];

/** Upload → Analyze → Results, driven only by the real application phase (no invented progress). */
export function FlowSteps(props: Props) {
  const { t } = useI18n();
  return (
    <ol className="flow" aria-label={t('flow.label')}>
      {STEPS.map((step, index) => {
        const status = props[step.id];
        return (
          <li
            key={step.id}
            className={`flow-step flow-step--${status}`}
            aria-current={status === 'current' ? 'step' : undefined}
          >
            <span className="flow-marker" aria-hidden="true">
              {status === 'done' ? (
                <Icon name="check" />
              ) : status === 'failed' ? (
                <Icon name="x" />
              ) : (
                index + 1
              )}
            </span>
            <span className="flow-label">{t(step.label)}</span>
            {status !== 'todo' && (
              <span className="visually-hidden">
                {' '}
                (
                {status === 'done'
                  ? t('stage.done')
                  : status === 'failed'
                    ? t('flow.failed')
                    : t('stage.current')}
                )
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
