import { lazy, Suspense, useState } from 'react';
import { exhibits, exhibitText, stopLabel, ui } from '../content/content.ts';
import { STOP_IDS } from '../content/schema.ts';
import { useApp } from './store.ts';

const Scene = lazy(() => import('../scene/Scene.tsx').then((m) => ({ default: m.Scene })));

function hasWebGL() {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null;
  } catch {
    return false;
  }
}

function PlainList() {
  return (
    <main className="plain">
      <p>{ui.noWebgl}</p>
      <ol>
        {exhibits.map(({ id }) => (
          <li key={id}>
            <h2>{exhibitText[id].name}</h2>
            <p>{exhibitText[id].maker}</p>
            <p>{exhibitText[id].dateAndPlace}</p>
          </li>
        ))}
      </ol>
    </main>
  );
}

function Caption() {
  const stop = useApp((s) => s.stop);
  const { name, detail } = stopLabel(stop);
  const scale = exhibits.find((e) => e.id === stop)?.displayScale ?? 1;
  return (
    <section className="caption" aria-live="polite">
      <h2>{name}</h2>
      <p>{detail}</p>
      {scale > 1 && <p className="note">{ui.shownLarger.replace('{scale}', String(scale))}</p>}
      {stop === 'overview' && <p className="note">{ui.simplified}</p>}
    </section>
  );
}

function Toolbar() {
  const { stop, goTo, reset } = useApp();
  return (
    <nav aria-label={ui.stopListLabel}>
      {STOP_IDS.map((id) => (
        <button key={id} type="button" aria-current={stop === id ? 'location' : undefined} onClick={() => goTo(id)}>
          {stopLabel(id).short}
        </button>
      ))}
      <button type="button" className="reset" onClick={reset}>
        {ui.resetView}
      </button>
    </nav>
  );
}

export function App() {
  const [canDraw] = useState(hasWebGL);
  const header = (
    <header>
      <h1>{ui.title}</h1>
      <p>{ui.subtitle}</p>
    </header>
  );
  if (!canDraw)
    return (
      <>
        {header}
        <PlainList />
      </>
    );
  return (
    <>
      <div className="stage">
        <Suspense fallback={<p className="loading">{ui.loading}</p>}>
          <Scene />
        </Suspense>
      </div>
      {header}
      <p className="help">{ui.help}</p>
      <output id="fps" />
      <div className="foot">
        <Caption />
        <Toolbar />
      </div>
    </>
  );
}
