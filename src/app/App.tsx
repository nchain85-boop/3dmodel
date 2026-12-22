import { lazy, Suspense, useEffect, useState } from 'react';
import { exhibits, exhibitText, hasPanel, openableExhibit, stopLabel, ui } from '../content/content.ts';
import { BuildPanel } from './BuildPanel.tsx';
import { ExhibitPanel } from './ExhibitPanel.tsx';
import { Hotspots } from './Hotspots.tsx';
import { ReactionsPanel } from './ReactionsPanel.tsx';
import { PartLabels } from './PartLabels.tsx';
import { SourcesPage } from './SourcesPage.tsx';
import { useApp } from './store.ts';
import { TeacherBar } from './TeacherBar.tsx';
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
          {stop === 'overview' ? ui.build.open : stop === 'reactions' ? ui.reactions.open : ui.readAbout}
        </button>
      )}
    </section>
  );
}

function TopRight() {
  const { mode, setMode } = useApp();
  const other = mode === 'student' ? 'teacher' : 'student';
  return (
    <div className="help">
      {mode === 'student' && <p>{ui.help}</p>}
      <button type="button" className="quiet" onClick={() => setMode(other)}>
        {other === 'teacher' ? ui.teacherMode : ui.studentMode}
      </button>
    </div>
  );
}

/** Next and Back for the arrow keys, and for the page keys that presentation remotes send. */
const STEP_KEYS: Record<string, 1 | -1> = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 };

function onKey(e: KeyboardEvent) {
  const { mode, step, stepBack, toggleScript } = useApp.getState();
  if (e.key === 'Escape') stepBack();
  if (mode !== 'teacher' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key.toLowerCase() === 's') toggleScript();
  // The slider uses the same keys.
  const onSlider = e.target instanceof HTMLInputElement && e.target.type === 'range';
  const by = STEP_KEYS[e.key];
  if (!by || onSlider) return;
  e.preventDefault();
  step(by);
}

function HallScreen() {
  const [canDraw] = useState(hasWebGL);
  const { mode, stop, panel } = useApp();
  useEffect(() => {
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('large-text', mode === 'teacher');
    return () => document.documentElement.classList.remove('large-text');
  }, [mode]);

  if (!canDraw) return <PlainList />;
  const isOpen = panel !== 'closed';
  const exhibit = openableExhibit(stop);
  return (
    <div className={`app ${mode}${isOpen ? ' with-panel' : ''}`}>
      <div className="stage">
        <Suspense fallback={<p className="loading">{ui.loading}</p>}>
          <Scene />
        </Suspense>
        <Hotspots />
        <PartLabels />
        {!isOpen && <Caption />}
      </div>
      <Header />
      <TopRight />
      <output id="fps" />
      {ui.translationNote && <p className="translation-note">{ui.translationNote}</p>}
      {isOpen && exhibit && <ExhibitPanel exhibit={exhibit} />}
      {isOpen && stop === 'overview' && <BuildPanel />}
      {isOpen && stop === 'reactions' && <ReactionsPanel />}
      {mode === 'teacher' && <TeacherBar />}
      <Toolbar />
    </div>
  );
}

export function App() {
  const screen = useApp((s) => s.screen);
  if (screen === 'sources') return <SourcesPage />;
  return screen === 'timeline' ? <Timeline /> : <HallScreen />;
}
