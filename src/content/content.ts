import exhibitsJson from '../data/exhibits.json';
import sourcesJson from '../data/sources.json';
import timelineJson from '../data/timeline.json';
import exhibitTextJson from '../text/en/exhibits.json';
import timelineTextJson from '../text/en/timeline.json';
import uiJson from '../text/en/ui.json';
import type { BuildingPart, Exhibit, ExhibitId, ExhibitText, Fact, Source, StopId, TimelineEntry } from './schema.ts';

// scripts/check-content.ts checks these files against the schema before every build.
export const exhibits = (exhibitsJson as Exhibit[]).toSorted((a, b) => a.order - b.order);
export const exhibitText = exhibitTextJson as Record<ExhibitId, ExhibitText>;
export const sources = new Map((sourcesJson as Source[]).map((s) => [s.id, s]));
export const timeline = timelineJson as TimelineEntry[];
export const timelineText = timelineTextJson as Record<string, { name: string; note: string }>;
export const ui = uiJson;
export const partText = uiJson.build.parts as Record<BuildingPart, Fact & { name: string; material: string }>;

/** The exhibit at a stop, if its text is complete enough to open. */
export const openableExhibit = (id: StopId) => exhibits.find((e) => e.id === id && exhibitText[e.id].expanded);

/** The overview opens a panel about the building itself. */
export const hasPanel = (id: StopId) => id === 'overview' || openableExhibit(id) !== undefined;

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
