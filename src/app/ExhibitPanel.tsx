import { useEffect, useRef } from 'react';
import { exhibitText, openableExhibit, sources, ui } from '../content/content.ts';
import type { ExhibitText } from '../content/schema.ts';
import { useApp } from './store.ts';

const SECTIONS = ['materialsAndProcess', 'historicalBackground', 'socialImpact', 'earlierLink', 'laterLink'] as const;
type Fact = NonNullable<ExhibitText['expanded']>[(typeof SECTIONS)[number]];

/** Says how far a statement can be trusted, and where it comes from. */
function Evidence({ status, sourceIds }: Pick<Fact, 'status' | 'sourceIds'>) {
  return (
    <p className="evidence">
      <b className={status}>{ui.status[status]}</b>
      {sourceIds.map((id) => {
        const { author, title, url } = sources.get(id)!;
        return (
          <span key={id}>
            {'. '}
            {ui.source}:{' '}
            <a href={url} target="_blank" rel="noreferrer">
              {author}, {title}
            </a>
          </span>
        );
      })}
    </p>
  );
}

export function ExhibitPanel() {
  const { stop, panel, setPanel } = useApp();
  const heading = useRef<HTMLHeadingElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    heading.current?.focus();
    // The caption button comes back when the panel closes, and keyboard users continue from there.
    return () => void setTimeout(() => document.getElementById('read-about')?.focus());
  }, []);

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [stop, panel]);

  const exhibit = openableExhibit(stop);
  if (!exhibit) return null;
  const { name, dateAndPlace, maker, keywords, keyIdea, expanded } = exhibitText[exhibit.id];
  const size = exhibit.actualSizeCm;

  return (
    <aside className="panel" aria-labelledby="panel-name">
      <div className="panel-scroll" ref={scroller}>
        <h2 id="panel-name" ref={heading} tabIndex={-1}>
          {name}
        </h2>
        <div id="summary">
          <dl className="facts">
            <div>
              <dt>{ui.panel.dateAndPlace}</dt>
              <dd>{dateAndPlace}</dd>
            </div>
            <div>
              <dt>{ui.panel.maker}</dt>
              <dd>{maker}</dd>
            </div>
            <div className="wide">
              <dt>{ui.panel.keywords}</dt>
              <dd>{keywords?.join(', ')}</dd>
            </div>
          </dl>
          <div className="key-idea">
            <h3>{ui.panel.keyIdea}</h3>
            <p>{keyIdea}</p>
          </div>
        </div>

        {panel === 'expanded' && expanded && (
          <>
            {SECTIONS.map((key) => (
              <section key={key}>
                <h3>{ui.panel[key]}</h3>
                <p>{expanded[key].text}</p>
                <Evidence {...expanded[key]} />
              </section>
            ))}
            {size?.width && (
              <section>
                <h3>{ui.panel.actualSize}</h3>
                <p>{ui.size.replace('{width}', String(size.width)).replace('{height}', String(size.height))}</p>
              </section>
            )}
            <section className="key-idea">
              <h3>{ui.panel.discussionQuestion}</h3>
              <p>{expanded.discussionQuestion}</p>
            </section>
          </>
        )}

        <div className="actions">
          <button type="button" onClick={() => setPanel(panel === 'expanded' ? 'summary' : 'expanded')}>
            {panel === 'expanded' ? ui.backToSummary : ui.readMore}
          </button>
          <button type="button" className="quiet" onClick={() => setPanel('closed')}>
            {ui.close}
          </button>
        </div>
      </div>
    </aside>
  );
}
