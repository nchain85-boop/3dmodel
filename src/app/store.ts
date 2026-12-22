import { create } from 'zustand';
import type { StopId } from '../content/schema.ts';

interface AppState {
  stop: StopId;
  /** Goes up each time the user asks for the starting view again. */
  resetCount: number;
  goTo: (stop: StopId) => void;
  reset: () => void;
}

export const useApp = create<AppState>()((set) => ({
  stop: 'overview',
  resetCount: 0,
  goTo: (stop) => set({ stop }),
  reset: () => set((s) => ({ resetCount: s.resetCount + 1 })),
}));
