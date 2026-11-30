import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { AnalysisResult } from '../../shared/schema';
import { formatAmount, formatIsoDate, formatSeconds, languageName } from '../lib/format';
import { useI18n, type MessageKey } from '../lib/i18n';
import { JsonPanel } from './JsonPanel';

interface Props {
  result: AnalysisResult;
  elapsedMs: number | null;
  fromHistory: boolean;
  /** Set when the analysis-language setting no longer matches this result. */
  staleLanguage: boolean;
  onReanalyze: (() => void) | null;
}

/** All document-derived values are rendered as React text nodes, never as HTML. */
export function ResultView({ result, elapsedMs, fromHistory, staleLanguage, onReanalyze }: Props) {
  const { t, locale } = useI18n();
  const [tab, setTab] = useState<'overview' | 'json'>('overview');
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, [result]);

  return (
    <section className="card" aria-labelledby="result-heading">
      <div className="result-header">
        <h2 id="result-heading" ref={headingRef} tabIndex={-1}>
          {t('result.title')}
        </h2>
        {elapsedMs !== null && (
          <p className="hint" role="status">
            {t('result.completedIn', { seconds: formatSeconds(elapsedMs, locale) })}
          </p>
        )}
        {fromHistory && <p className="hint">{t('result.fromHistory')}</p>}
      </div>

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

      <div className="tabs" role="tablist" aria-label={t('result.title')}>
        <TabButton id="overview" active={tab === 'overview'} onSelect={() => setTab('overview')}>
          {t('result.tabOverview')}
        </TabButton>
        <TabButton id="json" active={tab === 'json'} onSelect={() => setTab('json')}>
          {t('result.tabJson')}
        </TabButton>
      </div>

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

  return (
    <div className="overview">
      {result.warnings.length > 0 && (
        <section aria-labelledby="warnings-heading" className="warnings">
          <h3 id="warnings-heading">{t('section.warnings')}</h3>
          <ul>
            {result.warnings.map((item) => (
              <li
                key={item.code}
                className={`warning${item.code === 'PAGES_NOT_ANALYZED' ? ' warning--strong' : ''}`}
              >
                <span>{warning(item.code)}</span>
                {item.pages.length > 0 && (
                  <span className="hint"> {t('pages.list', { pages: item.pages.join(', ') })}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="summary-heading">
        <h3 id="summary-heading">{t('section.summary')}</h3>
        <p className="summary" lang={result.outputLanguage}>
          {result.summary}
        </p>
      </section>

      <section aria-labelledby="keypoints-heading">
        <h3 id="keypoints-heading">{t('section.keyPoints')}</h3>
        <ul className="list" lang={result.outputLanguage}>
          {result.keyPoints.map((point, index) => (
            <li key={index}>{point}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="details-heading">
        <h3 id="details-heading">{t('section.details')}</h3>
        <dl className="details">
          {details.map(([label, value]) => (
            <div key={label}>
              <dt>{t(label)}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="entities-heading">
        <h3 id="entities-heading">{t('section.entities')}</h3>
        <div className="two-col">
          <NamedList title={t('section.organizations')} items={result.entities.organizations} />
          <NamedList title={t('section.people')} items={result.entities.people} />
        </div>
      </section>

      <section>
        <h3 id="amounts-heading">{t('section.amounts')}</h3>
        {result.amounts.length === 0 ? (
          <p className="hint">{t('section.none')}</p>
        ) : (
          <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="amounts-heading">
            <table>
              <thead>
                <tr>
                  <th scope="col" className="num">
                    {t('table.value')}
                  </th>
                  <th scope="col">{t('table.context')}</th>
                  <th scope="col" className="num">
                    {t('table.page')}
                  </th>
                </tr>
              </thead>
              <tbody lang={result.outputLanguage}>
                {result.amounts.map((amount, index) => (
                  <tr key={index}>
                    <td className="num">{formatAmount(amount.value, amount.currency, locale)}</td>
                    <td>{amount.context}</td>
                    <td className="num">{amount.sourcePage ?? '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h3 id="dates-heading">{t('section.dates')}</h3>
        {result.dates.length === 0 ? (
          <p className="hint">{t('section.none')}</p>
        ) : (
          <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="dates-heading">
            <table>
              <thead>
                <tr>
                  <th scope="col">{t('table.date')}</th>
                  <th scope="col">{t('table.context')}</th>
                  <th scope="col" className="num">
                    {t('table.page')}
                  </th>
                </tr>
              </thead>
              <tbody lang={result.outputLanguage}>
                {result.dates.map((entry, index) => (
                  <tr key={index}>
                    <td className="nowrap">
                      <time dateTime={entry.date}>{entry.date}</time>
                    </td>
                    <td>{entry.context}</td>
                    <td className="num">{entry.sourcePage ?? '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="keywords-heading">
        <h3 id="keywords-heading">{t('section.keywords')}</h3>
        {result.keywords.length === 0 ? (
          <p className="hint">{t('section.none')}</p>
        ) : (
          <ul className="chips" lang={result.outputLanguage}>
            {result.keywords.map((keyword) => (
              <li key={keyword}>{keyword}</li>
            ))}
          </ul>
        )}
      </section>

      <p className="hint ai-notice">{t('result.aiNotice')}</p>
    </div>
  );
}

function NamedList({ title, items }: { title: string; items: string[] }) {
  const { t } = useI18n();
  return (
    <div>
      <h4>{title}</h4>
      {items.length === 0 ? (
        <p className="hint">{t('section.none')}</p>
      ) : (
        <ul className="list">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
