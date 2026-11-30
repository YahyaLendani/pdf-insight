// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { ErrorPanel } from '../src/components/ErrorPanel';
import { HistoryPanel } from '../src/components/HistoryPanel';
import { ResultView } from '../src/components/ResultView';
import { UploadZone } from '../src/components/UploadZone';
import { useRestoreLostFocus } from '../src/lib/focus';
import { loadHistory, setHistoryEnabled } from '../src/lib/history';
import { I18nContext, createTranslator } from '../src/lib/i18n';
import type { UiLanguage } from '../src/lib/settings';
import { MemoryStorage, sampleResult } from './fixtures';

afterEach(cleanup);

function withLanguage(ui: UiLanguage, node: React.ReactNode) {
  return <I18nContext.Provider value={createTranslator(ui)}>{node}</I18nContext.Provider>;
}

const payload = '<img src=x onerror="window.__pwned=1"><script>window.__pwned=2</script>';

describe('ResultView', () => {
  it('renders document-derived HTML as inert text', () => {
    const result = sampleResult({
      summary: `Summary with markup ${payload}. Second sentence here. Third one.`,
      keyPoints: [payload, 'b', 'c'],
      keywords: [payload],
      entities: { organizations: [payload], people: [] },
    });
    const { container } = render(
      withLanguage(
        'en',
        <ResultView
          result={result}
          elapsedMs={4200}
          fromHistory={false}
          staleLanguage={false}
          onReanalyze={null}
          onNewDocument={() => {}}
        />,
      ),
    );
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('script')).toBeNull();
    expect(screen.getAllByText(payload).length).toBeGreaterThan(0);
    expect((window as unknown as { __pwned?: number }).__pwned).toBeUndefined();
  });

  it('shows elapsed time, amounts and a coverage warning', () => {
    const result = sampleResult({
      warnings: [{ code: 'PAGES_NOT_ANALYZED', pages: [11], message: 'Pages not analyzed: 11' }],
    });
    render(
      withLanguage(
        'en',
        <ResultView
          result={result}
          elapsedMs={4200}
          fromHistory={false}
          staleLanguage={false}
          onReanalyze={null}
          onNewDocument={() => {}}
        />,
      ),
    );
    expect(screen.getByText(/Completed in 4\.2 s/)).toBeInTheDocument();
    expect(screen.getByText(/Pages: 11/)).toBeInTheDocument();
    const table = screen.getByRole('region', { name: 'Amounts' });
    expect(within(table).getByText('Total net fee')).toBeInTheDocument();
  });

  it('switches to the JSON tab with copy and download actions', async () => {
    render(
      withLanguage(
        'en',
        <ResultView
          result={sampleResult()}
          elapsedMs={null}
          fromHistory={false}
          staleLanguage={false}
          onReanalyze={null}
          onNewDocument={() => {}}
        />,
      ),
    );
    await userEvent.click(screen.getByRole('tab', { name: 'JSON' }));
    expect(screen.getByRole('button', { name: 'Download JSON' })).toBeInTheDocument();
    expect(document.querySelector('pre.json-view')?.textContent).toContain(
      '"fileName": "umowa.pdf"',
    );
  });

  it('shows the stale-language notice with a re-analyze action', async () => {
    let clicked = 0;
    render(
      withLanguage(
        'en',
        <ResultView
          result={sampleResult()}
          elapsedMs={null}
          fromHistory={false}
          staleLanguage
          onNewDocument={() => {}}
          onReanalyze={() => {
            clicked += 1;
          }}
        />,
      ),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Analyze again' }));
    expect(clicked).toBe(1);
  });

  it('renders the Polish interface', () => {
    render(
      withLanguage(
        'pl',
        <ResultView
          result={sampleResult()}
          elapsedMs={1000}
          fromHistory={false}
          staleLanguage={false}
          onReanalyze={null}
          onNewDocument={() => {}}
        />,
      ),
    );
    expect(screen.queryByText('Summary')).toBeNull();
    expect(screen.getByRole('tab', { name: 'JSON' })).toBeInTheDocument();
  });
});

describe('useRestoreLostFocus', () => {
  function Phases() {
    const [phase, setPhase] = useState<'empty' | 'ready'>('empty');
    useRestoreLostFocus(phase);
    return phase === 'empty' ? (
      <button type="button" data-autofocus onClick={() => setPhase('ready')}>
        Pick
      </button>
    ) : (
      <>
        <button type="button" data-autofocus>
          Analyze
        </button>
        <button type="button" onClick={() => setPhase('empty')}>
          Choose another
        </button>
      </>
    );
  }

  it('leaves focus alone on first render', () => {
    render(<Phases />);
    expect(document.activeElement).toBe(document.body);
  });

  it('moves focus to the new main control when the focused one disappears', async () => {
    const user = userEvent.setup();
    render(<Phases />);
    await user.click(screen.getByRole('button', { name: 'Pick' }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Analyze' }));
    await user.click(screen.getByRole('button', { name: 'Choose another' }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Pick' }));
  });
});

describe('UploadZone', () => {
  it('passes a chosen file through the real file input', async () => {
    const chosen: File[] = [];
    const { container } = render(
      withLanguage('en', <UploadZone disabled={false} onFile={(file) => chosen.push(file)} />),
    );
    const input = container.querySelector<HTMLInputElement>('input[type="file"]');
    expect(input?.accept).toContain('application/pdf');
    const file = new File(['%PDF-1.7'], 'a.pdf', { type: 'application/pdf' });
    if (input) await userEvent.upload(input, file);
    expect(chosen).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Choose file' })).toBeEnabled();
  });
});

describe('ErrorPanel', () => {
  it('announces the error, focuses it and offers retry', async () => {
    let retried = false;
    render(
      withLanguage(
        'en',
        <ErrorPanel
          code="AI_TIMEOUT"
          canRetry
          onRetry={() => {
            retried = true;
          }}
          onChooseAnother={() => undefined}
        />,
      ),
    );
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(document.activeElement?.id).toBe('error-heading');
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retried).toBe(true);
  });
});

describe('HistoryPanel', () => {
  it('renders valid entries and skips malformed stored timestamps when history is enabled', () => {
    const storage = new MemoryStorage();
    setHistoryEnabled(true, storage);
    const valid = sampleResult({
      document: { ...sampleResult().document, fileName: 'kept.pdf' },
    });
    const invalid = sampleResult({
      document: { ...sampleResult().document, fileName: 'skipped.pdf' },
    });
    storage.setItem(
      'pdf-insight:history:v1',
      JSON.stringify([
        { id: 'bad', savedAt: 'not-a-timestamp', result: invalid },
        { id: 'good', savedAt: '2026-11-30T12:00:00.000Z', result: valid },
      ]),
    );
    const entries = loadHistory(storage);
    render(
      withLanguage(
        'en',
        <HistoryPanel
          enabled
          entries={entries}
          onToggle={() => undefined}
          onOpen={() => undefined}
          onDelete={() => undefined}
          onClear={() => undefined}
        />,
      ),
    );
    expect(screen.getByText('kept.pdf')).toBeInTheDocument();
    expect(screen.queryByText('skipped.pdf')).toBeNull();
  });

  it('does not crash if an entry with an invalid savedAt reaches HistoryPanel directly', () => {
    render(
      withLanguage(
        'en',
        <HistoryPanel
          enabled
          entries={[{ id: 'x', savedAt: 'invalid-date', result: sampleResult() }]}
          onToggle={() => undefined}
          onOpen={() => undefined}
          onDelete={() => undefined}
          onClear={() => undefined}
        />,
      ),
    );
    expect(screen.getByText('umowa.pdf')).toBeInTheDocument();
  });
});
