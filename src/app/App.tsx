import { lazy, Suspense, useEffect, useState } from 'react';
import { exhibits, exhibitText, hasPanel, openableExhibit, stopLabel, ui } from '../content/content.ts';
import { BuildPanel } from './BuildPanel.tsx';
import { ExhibitPanel } from './ExhibitPanel.tsx';
import { Hotspots } from './Hotspots.tsx';
import { PartLabels } from './PartLabels.tsx';
import { useApp } from './store.ts';
import { Timeline } from './Timeline.tsx';
import { Toolbar } from './Toolbar.tsx';

const Scene = lazy(() => import('../scene/Scene.tsx').then((m) => ({ default: m.Scene })));

function hasWebGL() {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null;
  } catch {
    return false;
  }
}

function Header() {
  return (
    <header>
      <h1>{ui.title}</h1>
      <p>{ui.subtitle}</p>
    </header>
  );
}

function PlainList() {
  return (
    <>
      <Header />
      <main className="plain">
        <p>{ui.noWebgl}</p>
        <ol>
          {exhibits.map(({ id }) => (
            <li key={id}>
              <h2>{exhibitText[id].name}</h2>
              <p>{exhibitText[id].maker}</p>
              <p>{exhibitText[id].dateAndPlace}</p>
              <p>{exhibitText[id].keyIdea}</p>
            </li>
          ))}
        </ol>
      </main>
    </>
  );
}

function Caption() {
  const { stop, setPanel } = useApp();
  const { name, detail } = stopLabel(stop);
  const scale = exhibits.find((e) => e.id === stop)?.displayScale ?? 1;
  return (
    <section className="caption" aria-live="polite">
      <h2>{name}</h2>
      <p>{detail}</p>
      {scale > 1 && <p className="note">{ui.shownLarger.replace('{scale}', String(scale))}</p>}
      {stop === 'overview' && <p className="note">{ui.simplified}</p>}
      {hasPanel(stop) && (
        <button type="button" id="open-panel" onClick={() => setPanel('summary')}>
          {stop === 'overview' ? ui.build.open : ui.readAbout}
        </button>
      )}
    </section>
  );
}

function HallScreen() {
  const [canDraw] = useState(hasWebGL);
  const { stop, panel, stepBack } = useApp();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && stepBack();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stepBack]);

  if (!canDraw) return <PlainList />;
  const isOpen = panel !== 'closed';
  const exhibit = openableExhibit(stop);
  return (
    <div className={isOpen ? 'app with-panel' : 'app'}>
      <div className="stage">
        <Suspense fallback={<p className="loading">{ui.loading}</p>}>
          <Scene />
        </Suspense>
        <Hotspots />
        <PartLabels />
      </div>
      <Header />
      <p className="help">{ui.help}</p>
      <output id="fps" />
      {isOpen && (exhibit ? <ExhibitPanel exhibit={exhibit} /> : <BuildPanel />)}
      <div className="foot">
        {!isOpen && <Caption />}
        <Toolbar />
      </div>
    </div>
  );
}

export function App() {
  const screen = useApp((s) => s.screen);
  return screen === 'timeline' ? <Timeline /> : <HallScreen />;
}
