import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { AnalysisResult, WarningCode } from '../../shared/schema';
import { formatAmount, formatIsoDate, formatSeconds, languageName } from '../lib/format';
import { useI18n, type MessageKey } from '../lib/i18n';
import { Icon, type IconName } from './Icon';
import { JsonPanel } from './JsonPanel';

interface Props {
  result: AnalysisResult;
  elapsedMs: number | null;
  fromHistory: boolean;
  /** Set when the analysis-language setting no longer matches this result. */
  staleLanguage: boolean;
  onReanalyze: (() => void) | null;
  onNewDocument: () => void;
}

/** All document-derived values are rendered as React text nodes, never as HTML. */
export function ResultView({
  result,
  elapsedMs,
  fromHistory,
  staleLanguage,
  onReanalyze,
  onNewDocument,
}: Props) {
  const { t, locale, documentType } = useI18n();
  const [tab, setTab] = useState<'overview' | 'json'>('overview');
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, [result]);
  const doc = result.document;

  return (
    <section className="result" aria-labelledby="result-heading">
      <header className="article-head">
        {/* The document's own title is the headline; the section is still the analysis result. */}
        <h2 id="result-heading" ref={headingRef} tabIndex={-1}>
          <span className="visually-hidden">{t('result.title')}: </span>
          <span lang={doc.title ? result.outputLanguage : undefined}>
            {doc.title ?? doc.fileName}
          </span>
        </h2>
        <p className="byline">
          <span className="byline-file">{doc.fileName}</span>
          <span>{documentType(doc.type)}</span>
          {doc.date && <span>{formatIsoDate(doc.date, locale)}</span>}
        </p>
        <div className="article-tools">
          {elapsedMs !== null && (
            <p className="status-line" role="status">
              {t('result.completedIn', { seconds: formatSeconds(elapsedMs, locale) })}
            </p>
          )}
          {fromHistory && <p className="status-line">{t('result.fromHistory')}</p>}
          <div className="tools-row">
            <div className="tabs" role="tablist" aria-label={t('result.title')}>
              <TabButton
                id="overview"
                active={tab === 'overview'}
                onSelect={() => setTab('overview')}
              >
                {t('result.tabOverview')}
              </TabButton>
              <TabButton id="json" active={tab === 'json'} onSelect={() => setTab('json')}>
                {t('result.tabJson')}
              </TabButton>
            </div>
            <button type="button" className="button button--text" onClick={onNewDocument}>
              {t('actions.newDocument')}
            </button>
          </div>
        </div>
      </header>

      {staleLanguage && (
        <div className="notice">
          <p>
            {t('result.staleLanguage', { language: languageName(result.outputLanguage, locale) })}
          </p>
          {onReanalyze && (
            <button type="button" className="button" onClick={onReanalyze}>
              {t('actions.reanalyze')}
            </button>
          )}
        </div>
      )}

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'overview' ? <Overview result={result} /> : <JsonPanel result={result} />}
      </div>
    </section>
  );
}

function TabButton(props: {
  id: string;
  active: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      id={`tab-${props.id}`}
      aria-selected={props.active}
      aria-controls={`panel-${props.id}`}
      className={`tab${props.active ? ' tab--active' : ''}`}
      onClick={props.onSelect}
    >
      {props.children}
    </button>
  );
}

type Severity = 'partial' | 'verify' | 'note';

/** How much each warning limits trust in the result: wording, icon and colour all follow this. */
const SEVERITY: Record<WarningCode, Severity> = {
  PAGES_NOT_ANALYZED: 'partial',
  SCANNED_PAGES_READ_VISUALLY: 'verify',
  AMOUNT_NOT_LOCATED_IN_TEXT: 'verify',
  BLANK_PAGES: 'note',
  INSTRUCTION_LIKE_TEXT_EXCLUDED: 'note',
};
const SEVERITY_ORDER: Severity[] = ['partial', 'verify', 'note'];
const SEVERITY_ICON: Record<Severity, IconName> = {
  partial: 'octagon',
  verify: 'search',
  note: 'info',
};

function SectionHeading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h3 id={id} className="section-heading">
      {children}
    </h3>
  );
}

function Overview({ result }: { result: AnalysisResult }) {
  const { t, locale, documentType, warning } = useI18n();
  const { document: doc, processing } = result;
  const unknown = t('field.unknown');

  const details: [MessageKey, string][] = [
    ['field.fileName', doc.fileName],
    ['field.pages', String(doc.pages)],
    ['field.type', `${documentType(doc.type)} (${doc.type})`],
    ['field.title', doc.title ?? unknown],
    ...(doc.originalTitle && doc.originalTitle !== doc.title
      ? ([['field.originalTitle', doc.originalTitle]] as [MessageKey, string][])
      : []),
    ['field.date', doc.date ? `${formatIsoDate(doc.date, locale)} (${doc.date})` : unknown],
    ['field.language', doc.language ? languageName(doc.language, locale) : unknown],
    ['field.outputLanguage', languageName(result.outputLanguage, locale)],
    ['field.method', t(`method.${processing.method}`)],
    ['field.coverage', t(`coverage.${processing.coverage}`)],
    ['field.model', `${processing.model} · ${processing.modelCalls}×`],
  ];

  const warnings = [...result.warnings].sort(
    (a, b) => SEVERITY_ORDER.indexOf(SEVERITY[a.code]) - SEVERITY_ORDER.indexOf(SEVERITY[b.code]),
  );

  return (
    <div className="overview">
      {warnings.length > 0 && (
        <section aria-labelledby="warnings-heading" className="warnings">
          <SectionHeading id="warnings-heading">{t('section.warnings')}</SectionHeading>
          <ul>
            {warnings.map((item) => {
              const severity = SEVERITY[item.code];
              return (
                <li key={item.code} className={`warning warning--${severity}`}>
                  <span className="warning-label">
                    <Icon name={SEVERITY_ICON[severity]} />
                    {t(`severity.${severity}`)}
                  </span>
                  <span className="warning-text">
                    {warning(item.code)}
                    {item.pages.length > 0 && (
                      <span className="warning-pages">
                        {' '}
                        {t('pages.list', { pages: item.pages.join(', ') })}
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="article-body">
        <section aria-labelledby="summary-heading" className="abstract">
          <SectionHeading id="summary-heading">{t('section.summary')}</SectionHeading>
          <p className="summary" lang={result.outputLanguage}>
            {result.summary}
          </p>
          <section aria-labelledby="keywords-heading" className="keywords">
            <h4 id="keywords-heading">{t('section.keywords')}</h4>
            {result.keywords.length === 0 ? (
              <p className="none">{t('section.none')}</p>
            ) : (
              <ul lang={result.outputLanguage}>
                {result.keywords.map((keyword) => (
                  <li key={keyword}>{keyword}</li>
                ))}
              </ul>
            )}
          </section>
        </section>

        <section aria-labelledby="keypoints-heading" className="keypoints">
          <SectionHeading id="keypoints-heading">{t('section.keyPoints')}</SectionHeading>
          {/* Numbered for reference only: nothing here marks an AI-generated point as verified. */}
          <ol className="points" lang={result.outputLanguage}>
            {result.keyPoints.map((point, index) => (
              <li key={index}>{point}</li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="entities-heading" className="entities">
          <SectionHeading id="entities-heading">{t('section.entities')}</SectionHeading>
          <NamedList title={t('section.organizations')} items={result.entities.organizations} />
          <NamedList title={t('section.people')} items={result.entities.people} />
        </section>
      </div>

      <div className="article-margin">
        <section aria-labelledby="details-heading" className="details-section">
          <SectionHeading id="details-heading">{t('section.details')}</SectionHeading>
          <dl className="details">
            {details.map(([label, value]) => (
              <div key={label}>
                <dt>{t(label)}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <div className="article-tables">
        <section className="table-section">
          <SectionHeading id="amounts-heading">{t('section.amounts')}</SectionHeading>
          {result.amounts.length === 0 ? (
            <p className="none">{t('section.none')}</p>
          ) : (
            <div
              className="table-wrap"
              tabIndex={0}
              role="region"
              aria-labelledby="amounts-heading"
            >
              <table>
                <thead>
                  <tr>
                    <th scope="col" className="num">
                      {t('table.value')}
                    </th>
                    <th scope="col">{t('table.context')}</th>
                    <th scope="col" className="page-col">
                      {t('table.page')}
                    </th>
                  </tr>
                </thead>
                <tbody lang={result.outputLanguage}>
                  {result.amounts.map((amount, index) => (
                    <tr key={index}>
                      <td className="num amount">
                        {formatAmount(amount.value, amount.currency, locale)}
                      </td>
                      <td>{amount.context}</td>
                      <td className="page-col">
                        <PageRef page={amount.sourcePage} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="table-section">
          <SectionHeading id="dates-heading">{t('section.dates')}</SectionHeading>
          {result.dates.length === 0 ? (
            <p className="none">{t('section.none')}</p>
          ) : (
            <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="dates-heading">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{t('table.date')}</th>
                    <th scope="col">{t('table.context')}</th>
                    <th scope="col" className="page-col">
                      {t('table.page')}
                    </th>
                  </tr>
                </thead>
                <tbody lang={result.outputLanguage}>
                  {result.dates.map((entry, index) => (
                    <tr key={index}>
                      <td className="date">
                        <time dateTime={entry.date}>{entry.date}</time>
                      </td>
                      <td>{entry.context}</td>
                      <td className="page-col">
                        <PageRef page={entry.sourcePage} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <p className="ai-notice">
        <Icon name="info" />
        <span>{t('result.aiNotice')}</span>
      </p>
    </div>
  );
}

/** A source page reference in plain text ("p. 2"); a missing page keeps the en dash. */
function PageRef({ page }: { page: number | null | undefined }) {
  const { t } = useI18n();
  return page == null ? <span>–</span> : <span>{t('table.pageRef', { page })}</span>;
}

function NamedList({ title, items }: { title: string; items: string[] }) {
  const { t } = useI18n();
  return (
    <div className="named-list">
      <h4>{title}</h4>
      {items.length === 0 ? (
        <p className="none">{t('section.none')}</p>
      ) : (
        <ul>
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
