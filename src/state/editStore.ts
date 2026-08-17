import { create } from 'zustand';
import type { EditParams, EditSection, LocalAdjustLayer } from '../types';
import { createDefaultEditParams, cloneEditParams } from '../image-engine/adjustments/defaults';
import { database } from '../db/database';
import { useHistoryStore } from './historyStore';

interface EditState {
  photoId: string | null;
  params: EditParams;
  isLoading: boolean;

  loadForPhoto: (photoId: string) => Promise<void>;
  /** Live update (no history entry) — bind to a slider's onChange. */
  setParams: (updater: (prev: EditParams) => EditParams, opts?: { commitLabel?: string }) => void;
  updateSection: <K extends keyof EditParams>(section: K, value: Partial<EditParams[K]>, commitLabel?: string) => void;
  addLocalAdjustment: (layer: LocalAdjustLayer) => void;
  updateLocalAdjustment: (id: string, partial: Partial<LocalAdjustLayer>, commitLabel?: string) => void;
  removeLocalAdjustment: (id: string) => void;
  resetSection: (section: EditSection) => void;
  resetAll: () => void;
  applyFullParams: (next: EditParams, commitLabel: string) => void;
  /** Restores a snapshot FROM the history store — must never itself push a new history entry. */
  applyFromHistory: (params: EditParams) => void;
  persist: () => void;
}

let persistTimer: ReturnType<typeof setTimeout> | null = null;

export const useEditStore = create<EditState>((set, get) => ({
  photoId: null,
  params: createDefaultEditParams(),
  isLoading: false,

  loadForPhoto: async (photoId) => {
    set({ isLoading: true });
    const existing = await database.getEdit(photoId);
    const params = existing ?? createDefaultEditParams();
    set({ photoId, params, isLoading: false });
    await useHistoryStore.getState().loadForPhoto(photoId, params);
  },

  setParams: (updater, opts) => {
    const next = updater(get().params);
    set({ params: next });
    get().persist();
    if (opts?.commitLabel) {
      const { photoId } = get();
      if (photoId) useHistoryStore.getState().commit(photoId, opts.commitLabel, next);
    }
  },

  updateSection: (section, value, commitLabel) => {
    get().setParams((prev) => ({ ...prev, [section]: { ...prev[section], ...value } }), { commitLabel });
  },

  addLocalAdjustment: (layer) => {
    get().setParams((prev) => ({ ...prev, localAdjustments: [...prev.localAdjustments, layer] }), {
      commitLabel: `Add ${layer.type} adjustment`,
    });
  },

  updateLocalAdjustment: (id, partial, commitLabel) => {
    get().setParams(
      (prev) => ({
        ...prev,
        localAdjustments: prev.localAdjustments.map((l) => (l.id === id ? ({ ...l, ...partial } as LocalAdjustLayer) : l)),
      }),
      { commitLabel }
    );
  },

  removeLocalAdjustment: (id) => {
    get().setParams((prev) => ({ ...prev, localAdjustments: prev.localAdjustments.filter((l) => l.id !== id) }), {
      commitLabel: 'Remove local adjustment',
    });
  },

  resetSection: (section) => {
    const fresh = createDefaultEditParams();
    get().setParams((prev) => ({ ...prev, [section]: fresh[section] }), { commitLabel: `Reset ${section}` });
  },

  resetAll: () => {
    const fresh = createDefaultEditParams();
    get().setParams((prev) => ({ ...fresh, crop: prev.crop }), { commitLabel: 'Reset all' });
  },

  applyFullParams: (next, commitLabel) => {
    set({ params: next });
    get().persist();
    const { photoId } = get();
    if (photoId) useHistoryStore.getState().commit(photoId, commitLabel, next);
  },

  applyFromHistory: (params) => {
    set({ params });
    get().persist();
  },

  persist: () => {
    const { photoId, params } = get();
    if (!photoId) return;
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
      database.putEdit(photoId, cloneEditParams(params));
    }, 300);
  },
}));
