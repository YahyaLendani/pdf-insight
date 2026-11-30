import { Component, type ErrorInfo, type ReactNode } from 'react';
import { createTranslator } from '../lib/i18n';
import { readSettings } from '../lib/settings';

interface State {
  failed: boolean;
}

/** Last line of defence: a rendering bug shows a recoverable message instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  override state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('UI error', error.name, info.componentStack?.split('\n')[1]?.trim());
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    const { t } = createTranslator(readSettings(window.location.search).ui);
    return (
      <main className="page">
        <section className="card card--error" role="alert">
          <h2>{t('boundary.title')}</h2>
          <p>{t('boundary.body')}</p>
          <button
            type="button"
            className="button button--primary"
            onClick={() => window.location.reload()}
          >
            {t('boundary.reload')}
          </button>
        </section>
      </main>
    );
  }
}
