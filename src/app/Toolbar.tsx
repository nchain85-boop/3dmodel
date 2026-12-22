import { useSyncExternalStore } from 'react';
import { stopLabel, ui } from '../content/content.ts';
import { STOP_IDS } from '../content/schema.ts';
import { useApp } from './store.ts';

const onFullScreenChange = (tell: () => void) => {
  document.addEventListener('fullscreenchange', tell);
  return () => document.removeEventListener('fullscreenchange', tell);
};

function FullScreenButton() {
  const isFull = useSyncExternalStore(onFullScreenChange, () => document.fullscreenElement !== null);
  if (!document.fullscreenEnabled) return null;
  const toggle = () => {
    // The browser may refuse, for example inside another page. The hall still works at its normal size.
    const change = isFull ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    change.catch(() => undefined);
  };
  return (
    <button type="button" aria-pressed={isFull} onClick={toggle}>
      {ui.fullScreen}
    </button>
  );
}

export function Toolbar() {
  const { stop, labels, goTo, reset, showTimeline, toggleLabels } = useApp();
  return (
    <nav aria-label={ui.stopListLabel}>
      <button type="button" onClick={showTimeline}>
        {ui.timeline}
      </button>
      {STOP_IDS.map((id) => (
        <button key={id} type="button" aria-current={stop === id ? 'location' : undefined} onClick={() => goTo(id)}>
          {stopLabel(id).short}
        </button>
      ))}
      <button type="button" className="first-tool" aria-pressed={labels} onClick={toggleLabels}>
        {ui.labels}
      </button>
      <FullScreenButton />
      <button type="button" className="reset" onClick={reset}>
        {ui.resetView}
      </button>
    </nav>
  );
}
