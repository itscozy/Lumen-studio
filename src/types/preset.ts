import type { EditParams } from './edit';

/** Presets capture a "look" — tonal and color settings — not photo-specific geometry. */
export type PresetParams = Partial<
  Pick<EditParams, 'basic' | 'curve' | 'hsl' | 'grading' | 'detail' | 'effects' | 'calibration' | 'optics'>
>;

export interface Preset {
  id: string;
  name: string;
  builtIn: boolean;
  createdAt: number;
  params: PresetParams;
}

export interface HistoryEntry {
  id: string;
  label: string;
  timestamp: number;
  params: EditParams;
}
