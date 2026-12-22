import exhibitsJson from '../data/exhibits.json';
import reactionsJson from '../data/reactions.json';
import sourcesJson from '../data/sources.json';
import timelineJson from '../data/timeline.json';
import exhibitTextJson from '../text/en/exhibits.json';
import reactionTextJson from '../text/en/reactions.json';
import timelineTextJson from '../text/en/timeline.json';
import uiJson from '../text/en/ui.json';
import zhExhibitTextJson from '../text-trial/zh/exhibits.json';
import zhUiJson from '../text-trial/zh/ui.json';
import { language, overlay } from './language.ts';
import type { BuildingPart, Exhibit, ExhibitId, ExhibitText, Fact, Reaction, Source, StopId, TimelineEntry } from './schema.ts';

// scripts/check-content.ts checks these files against the schema before every build.
export const exhibits = (exhibitsJson as Exhibit[]).toSorted((a, b) => a.order - b.order);
const isChinese = language === 'zh';
export const exhibitText = overlay(exhibitTextJson, isChinese ? zhExhibitTextJson : undefined) as Record<ExhibitId, ExhibitText>;
export const sources = new Map((sourcesJson as Source[]).map((s) => [s.id, s]));
export const reactions = reactionsJson as Reaction[];
export const reactionText = reactionTextJson as Record<string, string>;
export const timeline = timelineJson as TimelineEntry[];
export const timelineText = timelineTextJson as Record<string, { name: string; note: string }>;
export const ui = overlay(uiJson, isChinese ? zhUiJson : undefined);
export const partText = ui.build.parts as Record<BuildingPart, Fact & { name: string; material: string }>;

/** The exhibit at a stop, if its text is complete enough to open. */
export const openableExhibit = (id: StopId) => exhibits.find((e) => e.id === id && exhibitText[e.id].expanded);

/** The overview opens a panel about the building, and the reading stand one with reactions. */
export const hasPanel = (id: StopId) => id === 'overview' || id === 'reactions' || openableExhibit(id) !== undefined;

/** What the teacher says at a stop. */
export const scriptFor = (id: StopId) =>
  id === 'overview' || id === 'reactions' ? ui.scripts[id] : exhibitText[id].teacherScript;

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
