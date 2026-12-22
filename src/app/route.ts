import { hasPanel, openableExhibit } from '../content/content.ts';
import { STOP_IDS, type StopId } from '../content/schema.ts';
import { type Mode, type Panel, type Place, useApp } from './store.ts';

const ADDRESS = /^#\/great-exhibition\/(student|teacher)\/([^/]+)(?:\/(\w+))?$/;
const PANEL_WORDS: Record<Panel, string> = { closed: '', summary: '/read', expanded: '/more' };

export function toHash({ screen, mode, stop, panel }: Place): string {
  if (screen !== 'hall') return screen === 'sources' ? '#/sources' : '#/';
  return `#/great-exhibition/${mode}/${stop}${PANEL_WORDS[panel]}`;
}

/** Anything that is not a known address leads to the timeline. */
export function fromHash(hash: string): Place {
  const timeline: Place = { screen: 'timeline', mode: 'student', stop: 'overview', panel: 'closed' };
  if (hash === '#/sources') return { ...timeline, screen: 'sources' };
  const [, mode, id, word] = ADDRESS.exec(hash) ?? [];
  const stop = STOP_IDS.find((s) => s === id) as StopId | undefined;
  if (!stop) return timeline;
  const panel: Panel = word === 'read' ? 'summary' : word === 'more' ? 'expanded' : 'closed';
  const canOpen = panel === 'expanded' ? openableExhibit(stop) : hasPanel(stop);
  return { screen: 'hall', mode: mode as Mode, stop, panel: canOpen ? panel : 'closed' };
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
