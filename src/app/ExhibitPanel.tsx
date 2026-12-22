import { exhibitText, ui } from '../content/content.ts';
import type { Exhibit } from '../content/schema.ts';
import { Evidence } from './Evidence.tsx';
import { PanelFrame } from './PanelFrame.tsx';
import { useApp } from './store.ts';

const SECTIONS = ['materialsAndProcess', 'historicalBackground', 'socialImpact', 'earlierLink', 'laterLink'] as const;

function sizeText({ actualSizeCm: size }: Exhibit) {
  if (!size) return null;
  const words = size.width ? ui.size : ui.heightOnly;
  return words.replace('{width}', String(size.width)).replace('{height}', String(size.height));
}

/** The text of one exhibit, also used where there is no 3D. */
export function ExhibitBody({ exhibit, isExpanded }: { exhibit: Exhibit; isExpanded: boolean }) {
  const { dateAndPlace, maker, keywords, keyIdea, expanded } = exhibitText[exhibit.id];
  const size = sizeText(exhibit);
  return (
    <>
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

      {isExpanded && expanded && (
        <>
          {SECTIONS.map((key) => (
            <section key={key}>
              <h3>{ui.panel[key]}</h3>
              <p>{expanded[key].text}</p>
              <Evidence {...expanded[key]} />
            </section>
          ))}
          {size && (
            <section>
              <h3>{ui.panel.actualSize}</h3>
              <p>{size}</p>
            </section>
          )}
          <section className="key-idea">
            <h3>{ui.panel.discussionQuestion}</h3>
            <p>{expanded.discussionQuestion}</p>
          </section>
        </>
      )}
    </>
  );
}

export function ExhibitPanel({ exhibit }: { exhibit: Exhibit }) {
  const { panel, setPanel } = useApp();
  const isExpanded = panel === 'expanded';
  return (
    <PanelFrame
      title={exhibitText[exhibit.id].name}
      actions={
        <button type="button" onClick={() => setPanel(isExpanded ? 'summary' : 'expanded')}>
          {isExpanded ? ui.backToSummary : ui.readMore}
        </button>
      }
    >
      <ExhibitBody exhibit={exhibit} isExpanded={isExpanded} />
    </PanelFrame>
  );
}
