import { create } from 'zustand';
import type { BuildingPart, StopId } from '../content/schema.ts';

export type Screen = 'timeline' | 'hall';
export type Panel = 'closed' | 'summary' | 'expanded';

/** The part of the state that an address describes. */
export interface Place {
  screen: Screen;
  stop: StopId;
  panel: Panel;
}

interface AppState extends Place {
  /** Labels above the exhibits. */
  labels: boolean;
  /** How far the hall is pulled apart, from 0 to 1. */
  apart: number;
  hiddenParts: BuildingPart[];
  /** Goes up each time the user asks for the starting view again. */
  resetCount: number;
  showTimeline: () => void;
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

const WHOLE = { apart: 0, hiddenParts: [] as BuildingPart[] };

export const useApp = create<AppState>()((set) => ({
  screen: 'timeline',
  stop: 'overview',
  panel: 'closed',
  labels: true,
  ...WHOLE,
  resetCount: 0,
  showTimeline: () => set({ screen: 'timeline', stop: 'overview', panel: 'closed', ...WHOLE }),
  goTo: (stop) =>
    set((s) => (s.screen === 'hall' && s.stop === stop ? s : { screen: 'hall', stop, panel: 'closed', ...WHOLE })),
  open: (stop) => set({ screen: 'hall', stop, panel: 'summary', ...WHOLE }),
  setPlace: (place) => set({ ...place, ...WHOLE }),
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
