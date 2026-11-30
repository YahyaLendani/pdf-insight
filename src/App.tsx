import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AnalysisResult, OutputLanguageMode } from '../shared/schema';
import { ErrorPanel } from './components/ErrorPanel';
import { FilePanel } from './components/FilePanel';
import { FlowSteps, type StepStatus } from './components/FlowSteps';
import { HistoryPanel } from './components/HistoryPanel';
import { Icon } from './components/Icon';
import { ProgressPanel } from './components/ProgressPanel';
import { ResultView } from './components/ResultView';
import { SettingsBar } from './components/SettingsBar';
import { UploadZone } from './components/UploadZone';
import { getApiUrl } from './config';
import { isFileError } from './lib/errors';
import {
  clearHistory,
  deleteFromHistory,
  isHistoryEnabled,
  loadHistory,
  saveToHistory,
  setHistoryEnabled,
  type HistoryEntry,
} from './lib/history';
import { useRestoreLostFocus } from './lib/focus';
import { I18nContext, createTranslator } from './lib/i18n';
import { readSettings, settingsToSearch, type Settings } from './lib/settings';
import { useAnalysis, type AnalysisState } from './lib/useAnalysis';

const apiUrl = getApiUrl();

type Steps = { upload: StepStatus; analyze: StepStatus; results: StepStatus };

/** Maps the real analysis phase onto the three visible steps; nothing here is estimated. */
function flowSteps(state: AnalysisState): Steps {
  switch (state.phase) {
    case 'empty':
    case 'opening':
      return { upload: 'current', analyze: 'todo', results: 'todo' };
    case 'ready':
    case 'processing':
      return { upload: 'done', analyze: 'current', results: 'todo' };
    case 'error':
      return isFileError(state.code)
        ? { upload: 'failed', analyze: 'todo', results: 'todo' }
        : { upload: 'done', analyze: 'failed', results: 'todo' };
    case 'done':
      // A result reopened from local history was not uploaded or analyzed in this visit.
      return state.fromHistory
        ? { upload: 'todo', analyze: 'todo', results: 'current' }
        : { upload: 'done', analyze: 'done', results: 'current' };
  }
}

export function App() {
  const [settings, setSettings] = useState<Settings>(() => readSettings(window.location.search));
  const translator = useMemo(() => createTranslator(settings.ui), [settings.ui]);
  const { t } = translator;

  const [historyEnabled, setHistoryEnabledState] = useState(() => isHistoryEnabled());
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>(() =>
    isHistoryEnabled() ? loadHistory() : [],
  );
  /** Output-language mode the current result was produced with (null for history entries). */
  const [resultMode, setResultMode] = useState<OutputLanguageMode | null>(null);

  const onComplete = useCallback(
    (result: AnalysisResult) => {
      if (historyEnabled) setHistoryEntries(saveToHistory(result));
    },
    [historyEnabled],
  );
  const { state, selectFile, analyze, cancel, reset, showSavedResult, hasDocument } = useAnalysis(
    apiUrl,
    onComplete,
  );

  useEffect(() => {
    document.documentElement.lang = settings.ui;
  }, [settings.ui]);

  useRestoreLostFocus(state.phase);

  const updateSettings = (next: Settings) => {
    setSettings(next);
    // Only the query string changes, so the Pages base path survives and nothing is re-sent.
    const search = settingsToSearch(window.location.search, next);
    window.history.replaceState(null, '', `${window.location.pathname}${search}`);
  };

  const runAnalysis = (file: File) => {
    setResultMode(settings.output);
    void analyze(file, settings.output);
  };

  const toggleHistory = (enabled: boolean) => {
    setHistoryEnabled(enabled);
    setHistoryEnabledState(enabled);
    setHistoryEntries(enabled ? loadHistory() : []);
  };

  const busy = state.phase === 'opening' || state.phase === 'processing';
  const showUpload = state.phase === 'empty' || state.phase === 'opening';
  const steps = flowSteps(state);

  return (
    <I18nContext.Provider value={translator}>
      <a className="skip-link" href="#main">
        {t('upload.title')}
      </a>
      <header className="app-header">
        <div className="page app-header-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <Icon name="document" />
            </span>
            <div>
              <h1>{t('appName')}</h1>
              <p className="tagline">{t('tagline')}</p>
            </div>
          </div>
          <SettingsBar settings={settings} onChange={updateSettings} />
        </div>
      </header>

      <main id="main" className="page">
        <FlowSteps {...steps} />

        <section className="privacy" aria-labelledby="privacy-heading">
          <span className="privacy-icon" aria-hidden="true">
            <Icon name="shield" />
          </span>
          <div>
            <h2 id="privacy-heading">{t('privacy.title')}</h2>
            <p>{t('privacy.body')}</p>
          </div>
        </section>

        {showUpload && (
          <section className="upload-panel" aria-labelledby="upload-heading">
            <UploadZone disabled={busy} onFile={(file) => void selectFile(file)} />
            {state.phase === 'empty' && (
              <div className="empty">
                <p className="empty-title">{t('empty.title')}</p>
                <p>{t('empty.body')}</p>
              </div>
            )}
          </section>
        )}

        {state.phase === 'opening' && (
          <FilePanel file={state.file} pageCount={null} onAnalyze={null} onChooseAnother={reset} />
        )}

        {state.phase === 'ready' && (
          <FilePanel
            file={state.file}
            pageCount={state.pageCount}
            onAnalyze={() => runAnalysis(state.file)}
            onChooseAnother={reset}
          />
        )}

        {state.phase === 'processing' && (
          <>
            <FilePanel
              file={state.file}
              pageCount={state.pageCount}
              onAnalyze={null}
              onChooseAnother={reset}
            />
            <ProgressPanel stage={state.stage} startedAt={state.startedAt} onCancel={cancel} />
          </>
        )}

        {state.phase === 'error' && (
          <ErrorPanel
            code={state.code}
            retryAfterSeconds={state.retryAfterSeconds}
            canRetry={state.file !== null && hasDocument() && !isFileError(state.code)}
            onRetry={() => {
              if (state.file) runAnalysis(state.file);
            }}
            onChooseAnother={reset}
          />
        )}

        {state.phase === 'done' && (
          <>
            <ResultView
              result={state.result}
              elapsedMs={state.elapsedMs}
              fromHistory={state.fromHistory}
              staleLanguage={
                !state.fromHistory && resultMode !== null && resultMode !== settings.output
              }
              onReanalyze={
                state.file && hasDocument()
                  ? () => {
                      if (state.file) runAnalysis(state.file);
                    }
                  : null
              }
            />
            <div className="actions actions--page">
              <button type="button" className="button" onClick={reset}>
                {t('actions.newDocument')}
              </button>
            </div>
          </>
        )}

        <HistoryPanel
          enabled={historyEnabled}
          entries={historyEntries}
          onToggle={toggleHistory}
          onOpen={(result) => {
            setResultMode(null);
            showSavedResult(result);
          }}
          onDelete={(id) => setHistoryEntries(deleteFromHistory(id))}
          onClear={() => setHistoryEntries(clearHistory())}
        />
      </main>
    </I18nContext.Provider>
  );
}
