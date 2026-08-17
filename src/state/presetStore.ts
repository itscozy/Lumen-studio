import { create } from 'zustand';
import type { EditParams, Preset, PresetParams } from '../types';
import { database } from '../db/database';
import { generateId } from '../utils/misc';
import { BUILT_IN_PRESETS } from '../data/defaultPresets';
import {
  DEFAULT_BASIC,
  DEFAULT_CURVE,
  DEFAULT_GRADING,
  DEFAULT_DETAIL,
  DEFAULT_EFFECTS,
  DEFAULT_CALIBRATION,
  DEFAULT_OPTICS,
  defaultHslMixer,
} from '../image-engine/adjustments/defaults';
import { useEditStore } from './editStore';

interface PresetState {
  presets: Preset[];
  hydrate: () => Promise<void>;
  saveFromCurrentEdit: (name: string) => Promise<void>;
  apply: (presetId: string) => void;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
  duplicate: (id: string) => void;
}

/** Reset-then-merge: applying a preset must not leave stray values from whatever was applied before. */
function resolvePresetParams(current: EditParams, preset: PresetParams): EditParams {
  const mergedHsl = defaultHslMixer();
  if (preset.hsl) {
    for (const band of Object.keys(preset.hsl) as (keyof typeof mergedHsl)[]) {
      mergedHsl[band] = { ...mergedHsl[band], ...preset.hsl[band] };
    }
  }
  return {
    ...current,
    basic: { ...DEFAULT_BASIC, ...preset.basic },
    curve: preset.curve ? structuredClone(preset.curve) : structuredClone(DEFAULT_CURVE),
    hsl: mergedHsl,
    grading: { ...DEFAULT_GRADING, ...preset.grading },
    detail: { ...DEFAULT_DETAIL, ...preset.detail },
    effects: { ...DEFAULT_EFFECTS, ...preset.effects },
    calibration: { ...DEFAULT_CALIBRATION, ...preset.calibration },
    optics: { ...DEFAULT_OPTICS, ...preset.optics },
    // crop and localAdjustments are photo-specific geometry — preserved as-is.
  };
}

export const usePresetStore = create<PresetState>((set, get) => ({
  presets: [],

  hydrate: async () => {
    const stored = await database.getAllPresets();
    if (stored.length === 0) {
      for (const p of BUILT_IN_PRESETS) await database.putPreset(p);
      set({ presets: BUILT_IN_PRESETS });
    } else {
      set({ presets: stored });
    }
  },

  saveFromCurrentEdit: async (name) => {
    const params = useEditStore.getState().params;
    const preset: Preset = {
      id: generateId('preset'),
      name,
      builtIn: false,
      createdAt: Date.now(),
      params: {
        basic: { ...params.basic },
        curve: structuredClone(params.curve),
        hsl: structuredClone(params.hsl),
        grading: structuredClone(params.grading),
        detail: { ...params.detail },
        effects: { ...params.effects },
        calibration: { ...params.calibration },
        optics: { ...params.optics },
      },
    };
    await database.putPreset(preset);
    set((state) => ({ presets: [...state.presets, preset] }));
  },

  apply: (presetId) => {
    const preset = get().presets.find((p) => p.id === presetId);
    if (!preset) return;
    const current = useEditStore.getState().params;
    const next = resolvePresetParams(current, preset.params);
    useEditStore.getState().applyFullParams(next, `Preset: ${preset.name}`);
  },

  rename: (id, name) => {
    set((state) => ({ presets: state.presets.map((p) => (p.id === id ? { ...p, name } : p)) }));
    const preset = get().presets.find((p) => p.id === id);
    if (preset) database.putPreset(preset);
  },

  remove: (id) => {
    set((state) => ({ presets: state.presets.filter((p) => p.id !== id) }));
    database.deletePreset(id);
  },

  duplicate: (id) => {
    const preset = get().presets.find((p) => p.id === id);
    if (!preset) return;
    const copy: Preset = { ...preset, id: generateId('preset'), name: `${preset.name} copy`, builtIn: false, createdAt: Date.now() };
    database.putPreset(copy);
    set((state) => ({ presets: [...state.presets, copy] }));
  },
}));
