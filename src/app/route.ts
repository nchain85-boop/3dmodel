import { hasPanel, openableExhibit } from '../content/content.ts';
import { STOP_IDS, type StopId } from '../content/schema.ts';
import { type Panel, type Place, useApp } from './store.ts';

const HALL = '#/great-exhibition/student/';
const PANEL_WORDS: Record<Panel, string> = { closed: '', summary: '/read', expanded: '/more' };

export function toHash({ screen, stop, panel }: Place): string {
  return screen === 'timeline' ? '#/' : `${HALL}${stop}${PANEL_WORDS[panel]}`;
}

/** Anything that is not a known address leads to the timeline. */
export function fromHash(hash: string): Place {
  const timeline: Place = { screen: 'timeline', stop: 'overview', panel: 'closed' };
  if (!hash.startsWith(HALL)) return timeline;
  const [id, word] = hash.slice(HALL.length).split('/');
  const stop = STOP_IDS.find((s) => s === id) as StopId | undefined;
  if (!stop) return timeline;
  const panel: Panel = word === 'read' ? 'summary' : word === 'more' ? 'expanded' : 'closed';
  const canOpen = panel === 'expanded' ? openableExhibit(stop) : hasPanel(stop);
  return { screen: 'hall', stop, panel: canOpen ? panel : 'closed' };
}

/** Keeps the address and the app in step. Call once, before the first render. */
export function startRouting() {
  useApp.getState().setPlace(fromHash(location.hash));
  useApp.subscribe((now, before) => {
    const hash = toHash(now);
    if (hash === toHash(before) || hash === location.hash) return;
    // The Back button returns to the last place, not to each opening and closing of a panel.
    const moved = now.stop !== before.stop || now.screen !== before.screen;
    history[moved ? 'pushState' : 'replaceState'](null, '', hash);
  });
  window.addEventListener('popstate', () => useApp.getState().setPlace(fromHash(location.hash)));
}
