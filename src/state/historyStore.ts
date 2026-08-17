import { create } from 'zustand';
import type { EditParams, HistoryEntry } from '../types';
import { generateId } from '../utils/misc';
import { database } from '../db/database';

interface PhotoHistory {
  entries: HistoryEntry[];
  index: number; // points at the currently-active entry
}

interface HistoryState {
  byPhoto: Record<string, PhotoHistory>;
  loadForPhoto: (photoId: string, currentParams: EditParams) => Promise<void>;
  commit: (photoId: string, label: string, params: EditParams) => void;
  undo: (photoId: string) => EditParams | null;
  redo: (photoId: string) => EditParams | null;
  jumpTo: (photoId: string, index: number) => EditParams | null;
  clear: (photoId: string) => void;
  canUndo: (photoId: string) => boolean;
  canRedo: (photoId: string) => boolean;
}

const MAX_ENTRIES = 200;

export const useHistoryStore = create<HistoryState>((set, get) => ({
  byPhoto: {},

  loadForPhoto: async (photoId, currentParams) => {
    if (get().byPhoto[photoId]) return;
    const stored = await database.getHistory(photoId);
    const entries: HistoryEntry[] =
      stored.length > 0 ? stored : [{ id: generateId('hist'), label: 'Import', timestamp: Date.now(), params: currentParams }];
    set((state) => ({ byPhoto: { ...state.byPhoto, [photoId]: { entries, index: entries.length - 1 } } }));
  },

  commit: (photoId, label, params) => {
    set((state) => {
      const current = state.byPhoto[photoId] ?? { entries: [], index: -1 };
      const truncated = current.entries.slice(0, current.index + 1); // drop redo branch
      const entry: HistoryEntry = { id: generateId('hist'), label, timestamp: Date.now(), params };
      let entries = [...truncated, entry];
      if (entries.length > MAX_ENTRIES) entries = entries.slice(entries.length - MAX_ENTRIES);
      const next = { entries, index: entries.length - 1 };
      database.putHistory(photoId, entries);
      return { byPhoto: { ...state.byPhoto, [photoId]: next } };
    });
  },

  undo: (photoId) => {
    const h = get().byPhoto[photoId];
    if (!h || h.index <= 0) return null;
    const index = h.index - 1;
    set((state) => ({ byPhoto: { ...state.byPhoto, [photoId]: { ...h, index } } }));
    return h.entries[index].params;
  },

  redo: (photoId) => {
    const h = get().byPhoto[photoId];
    if (!h || h.index >= h.entries.length - 1) return null;
    const index = h.index + 1;
    set((state) => ({ byPhoto: { ...state.byPhoto, [photoId]: { ...h, index } } }));
    return h.entries[index].params;
  },

  jumpTo: (photoId, index) => {
    const h = get().byPhoto[photoId];
    if (!h || index < 0 || index >= h.entries.length) return null;
    set((state) => ({ byPhoto: { ...state.byPhoto, [photoId]: { ...h, index } } }));
    return h.entries[index].params;
  },

  clear: (photoId) => {
    const h = get().byPhoto[photoId];
    const first = h?.entries[0];
    const entries = first ? [first] : [];
    database.putHistory(photoId, entries);
    set((state) => ({ byPhoto: { ...state.byPhoto, [photoId]: { entries, index: entries.length - 1 } } }));
  },

  canUndo: (photoId) => (get().byPhoto[photoId]?.index ?? 0) > 0,
  canRedo: (photoId) => {
    const h = get().byPhoto[photoId];
    return !!h && h.index < h.entries.length - 1;
  },
}));
