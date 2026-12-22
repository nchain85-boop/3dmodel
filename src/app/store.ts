import { create } from 'zustand';
import { hasPanel } from '../content/content.ts';
import { type BuildingPart, STOP_IDS, type StopId } from '../content/schema.ts';

export type Mode = 'student' | 'teacher';
export type Screen = 'timeline' | 'sources' | 'hall';
export type Panel = 'closed' | 'summary' | 'expanded';

/** The part of the state that an address describes. */
export interface Place {
  screen: Screen;
  mode: Mode;
  stop: StopId;
  panel: Panel;
}

interface AppState extends Place {
  /** Labels above the exhibits. */
  labels: boolean;
  /** The teacher's script. It shows in teacher mode only. */
  script: boolean;
  /** How far the hall is pulled apart, from 0 to 1. */
  apart: number;
  hiddenParts: BuildingPart[];
  /** Goes up each time the user asks for the starting view again. */
  resetCount: number;
  showTimeline: () => void;
  showSources: () => void;
  /** Starts at the overview. */
  enter: (mode: Mode) => void;
  /** Changes mode without leaving the stop or closing its panel. */
  setMode: (mode: Mode) => void;
  /** Along the teaching route: 1 for the next stop and -1 for the one before. */
  step: (by: 1 | -1) => void;
  toggleScript: () => void;
  goTo: (stop: StopId) => void;
  /** Goes to a stop and opens its panel. */
  open: (stop: StopId) => void;
  setPlace: (place: Place) => void;
  setPanel: (panel: Panel) => void;
  /** From the expanded view to the summary, then to a closed panel. */
  stepBack: () => void;
  toggleLabels: () => void;
  setApart: (apart: number) => void;
  togglePart: (part: BuildingPart) => void;
  reset: () => void;
}

/** Teachers choose when to point things out, so their labels start hidden. */
const modeStart = (mode: Mode) => ({ mode, labels: mode === 'student' });
const WHOLE = { apart: 0, hiddenParts: [] as BuildingPart[] };

export const useApp = create<AppState>()((set, get) => ({
  screen: 'timeline',
  ...modeStart('student'),
  script: true,
  stop: 'overview',
  panel: 'closed',
  ...WHOLE,
  resetCount: 0,
  showTimeline: () => set({ screen: 'timeline', stop: 'overview', panel: 'closed', ...WHOLE }),
  showSources: () => set({ screen: 'sources', stop: 'overview', panel: 'closed', ...WHOLE }),
  enter: (mode) => set({ ...modeStart(mode), screen: 'hall', stop: 'overview', panel: 'closed', ...WHOLE }),
  setMode: (mode) => set(modeStart(mode)),
  step: (by) => {
    const next = STOP_IDS[STOP_IDS.indexOf(get().stop) + by];
    if (next) get().goTo(next);
  },
  toggleScript: () => set((s) => ({ script: !s.script })),
  goTo: (stop) =>
    set((s) => {
      if (s.screen === 'hall' && s.stop === stop) return s;
      // In teacher mode each explanation opens by itself.
      const panel = s.mode === 'teacher' && stop !== 'overview' && hasPanel(stop) ? 'summary' : 'closed';
      return { screen: 'hall', stop, panel, ...WHOLE };
    }),
  open: (stop) => set({ screen: 'hall', stop, panel: 'summary', ...WHOLE }),
  setPlace: (place) => set((s) => ({ ...(place.mode === s.mode ? {} : modeStart(place.mode)), ...place, ...WHOLE })),
  setPanel: (panel) => set(panel === 'closed' ? { panel, ...WHOLE } : { panel }),
  stepBack: () => set((s) => (s.panel === 'expanded' ? { panel: 'summary' } : { panel: 'closed', ...WHOLE })),
  toggleLabels: () => set((s) => ({ labels: !s.labels })),
  setApart: (apart) => set({ apart }),
  togglePart: (part) =>
    set((s) => ({
      hiddenParts: s.hiddenParts.includes(part) ? s.hiddenParts.filter((p) => p !== part) : [...s.hiddenParts, part],
    })),
  reset: () => set((s) => ({ resetCount: s.resetCount + 1, ...WHOLE })),
}));

/** The overview's panel shows the hall from outside, so that it can be pulled apart. */
export const isBuildView = (s: Place) => s.stop === 'overview' && s.panel !== 'closed';
