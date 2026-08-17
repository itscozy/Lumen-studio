import { create } from 'zustand';
import type { GLRenderer } from '../image-engine/pipeline/GLRenderer';

interface RendererState {
  renderer: GLRenderer | null;
  version: number;
  setRenderer: (r: GLRenderer | null) => void;
  bumpVersion: () => void;
}

/** Only the main interactive Canvas registers here — the static "before" pane in side-by-side/split modes never does. */
export const useRendererStore = create<RendererState>((set) => ({
  renderer: null,
  version: 0,
  setRenderer: (renderer) => set({ renderer }),
  bumpVersion: () => set((s) => ({ version: s.version + 1 })),
}));
