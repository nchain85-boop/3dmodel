import { create } from 'zustand';
import type { ExhibitId, StopId } from '../content/schema.ts';

export type Panel = 'closed' | 'summary' | 'expanded';

interface AppState {
  stop: StopId;
  panel: Panel;
  /** Goes up each time the user asks for the starting view again. */
  resetCount: number;
  goTo: (stop: StopId) => void;
  openExhibit: (id: ExhibitId) => void;
  setPanel: (panel: Panel) => void;
  /** From the expanded view to the summary, then to a closed panel. */
  stepBack: () => void;
  reset: () => void;
}

export const useApp = create<AppState>()((set) => ({
  stop: 'overview',
  panel: 'closed',
  resetCount: 0,
  goTo: (stop) => set((s) => (s.stop === stop ? s : { stop, panel: 'closed' })),
  openExhibit: (id) => set({ stop: id, panel: 'summary' }),
  setPanel: (panel) => set({ panel }),
  stepBack: () => set((s) => ({ panel: s.panel === 'expanded' ? 'summary' : 'closed' })),
  reset: () => set((s) => ({ resetCount: s.resetCount + 1 })),
}));
