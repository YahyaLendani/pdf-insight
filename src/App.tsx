import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AnalysisResult, OutputLanguageMode } from '../shared/schema';
import { ErrorPanel } from './components/ErrorPanel';
import { FilePanel } from './components/FilePanel';
import { HistoryPanel } from './components/HistoryPanel';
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
import { useAnalysis } from './lib/useAnalysis';

const apiUrl = getApiUrl();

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
  const done = state.phase === 'done';

  return (
    <I18nContext.Provider value={translator}>
      <a className="skip-link" href="#main">
        {t('upload.title')}
      </a>
      <header className="app-header">
        <div className="page app-header-inner">
          <h1 className="wordmark">
            <svg className="wordmark-mark" viewBox="0 0 20 25" aria-hidden="true" focusable="false">
              <path d="M1 1h12l6 6v17H1z" />
              <path className="wordmark-lines" d="M4.5 10h11M4.5 14h11M4.5 18h7" />
            </svg>
            <span>
              PDF <em>Insight</em>
            </span>
          </h1>
          <SettingsBar settings={settings} onChange={updateSettings} />
        </div>
      </header>

      <main id="main" className={`page layout${done ? ' layout--result' : ''}`}>
        <div className="work">
          {showUpload && (
            <section className="title-page" aria-labelledby="upload-heading">
              <h2 id="upload-heading" className="display">
                {t('upload.title')}
              </h2>
              <p className="lede">{t('empty.body')}</p>
              <UploadZone disabled={busy} onFile={(file) => void selectFile(file)} />
            </section>
          )}

          {state.phase === 'opening' && (
            <FilePanel
              file={state.file}
              pageCount={null}
              onAnalyze={null}
              onChooseAnother={reset}
            />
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
            <FilePanel
              file={state.file}
              pageCount={state.pageCount}
              onAnalyze={null}
              onChooseAnother={reset}
            >
              <ProgressPanel stage={state.stage} startedAt={state.startedAt} onCancel={cancel} />
            </FilePanel>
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
              onNewDocument={reset}
            />
          )}
        </div>

        <aside className="margin">
          <section className="privacy" aria-labelledby="privacy-heading">
            <h2 id="privacy-heading">{t('privacy.title')}</h2>
            <p>{t('privacy.body')}</p>
          </section>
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
        </aside>
      </main>
    </I18nContext.Provider>
  );
}
