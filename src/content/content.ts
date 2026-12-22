import exhibitsJson from '../data/exhibits.json';
import sourcesJson from '../data/sources.json';
import exhibitTextJson from '../text/en/exhibits.json';
import ui from '../text/en/ui.json';
import type { Exhibit, ExhibitId, ExhibitText, Source, StopId } from './schema.ts';

// scripts/check-content.ts checks these files against the schema before every build.
export const exhibits = (exhibitsJson as Exhibit[]).toSorted((a, b) => a.order - b.order);
export const exhibitText = exhibitTextJson as Record<ExhibitId, ExhibitText>;
export const sources = new Map((sourcesJson as Source[]).map((s) => [s.id, s]));
export { ui };

/** The exhibit at a stop, if its text is complete enough to open. */
export const openableExhibit = (id: StopId) => exhibits.find((e) => e.id === id && exhibitText[e.id].expanded);

export interface StopLabel {
  /** Short name for the toolbar. */
  short: string;
  name: string;
  detail: string;
}

export function stopLabel(id: StopId): StopLabel {
  if (id === 'overview' || id === 'reactions') return { short: ui.stops[id], ...ui.captions[id] };
  const { name, maker } = exhibitText[id];
  const { category, order } = exhibits.find((e) => e.id === id)!;
  return { short: `${order} ${ui.categories[category]}`, name, detail: maker };
}
