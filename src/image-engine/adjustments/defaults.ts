import type {
  BasicAdjustments,
  CalibrationAdjustments,
  ColorGrading,
  ColorMixer,
  CropState,
  DetailAdjustments,
  EditParams,
  EffectsAdjustments,
  HslBand,
  OpticsAdjustments,
  ToneCurve,
} from '../../types';
import { HSL_BANDS } from '../../types';

export const DEFAULT_BASIC: BasicAdjustments = {
  exposure: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  whites: 0,
  blacks: 0,
  temperature: 0,
  tint: 0,
  vibrance: 0,
  saturation: 0,
};

export const DEFAULT_CURVE: ToneCurve = {
  master: [
    { x: 0, y: 0 },
    { x: 1, y: 1 },
  ],
  red: [
    { x: 0, y: 0 },
    { x: 1, y: 1 },
  ],
  green: [
    { x: 0, y: 0 },
    { x: 1, y: 1 },
  ],
  blue: [
    { x: 0, y: 0 },
    { x: 1, y: 1 },
  ],
};

export function defaultHslMixer(): ColorMixer {
  const mixer = {} as ColorMixer;
  for (const band of HSL_BANDS) {
    mixer[band as HslBand] = { hue: 0, saturation: 0, luminance: 0 };
  }
  return mixer;
}

export const DEFAULT_GRADING: ColorGrading = {
  shadows: { hue: 220, saturation: 0 },
  midtones: { hue: 220, saturation: 0 },
  highlights: { hue: 45, saturation: 0 },
  global: { hue: 0, saturation: 0 },
  blending: 50,
  balance: 0,
};

export const DEFAULT_DETAIL: DetailAdjustments = {
  sharpenAmount: 40,
  sharpenRadius: 1,
  sharpenDetail: 25,
  sharpenMasking: 0,
  noiseReduction: 0,
  colorNoiseReduction: 25,
};

export const DEFAULT_OPTICS: OpticsAdjustments = {
  removeChromaticAberration: false,
  chromaticAberrationAmount: 30,
  lensCorrectionsEnabled: false,
};

export const DEFAULT_EFFECTS: EffectsAdjustments = {
  texture: 0,
  clarity: 0,
  dehaze: 0,
  vignetteAmount: 0,
  vignetteMidpoint: 50,
  vignetteFeather: 50,
  grain: 0,
  grainSize: 25,
};

export const DEFAULT_CALIBRATION: CalibrationAdjustments = {
  redHue: 0,
  redSaturation: 0,
  greenHue: 0,
  greenSaturation: 0,
  blueHue: 0,
  blueSaturation: 0,
  shadowTintHue: 220,
  shadowTintAmount: 0,
};

export const DEFAULT_CROP: CropState = {
  x: 0,
  y: 0,
  width: 1,
  height: 1,
  aspect: 'original',
  rotation: 0,
  flipHorizontal: false,
  flipVertical: false,
};

export function createDefaultEditParams(): EditParams {
  return {
    basic: { ...DEFAULT_BASIC },
    curve: structuredClone(DEFAULT_CURVE),
    hsl: defaultHslMixer(),
    grading: structuredClone(DEFAULT_GRADING),
    detail: { ...DEFAULT_DETAIL },
    optics: { ...DEFAULT_OPTICS },
    effects: { ...DEFAULT_EFFECTS },
    calibration: { ...DEFAULT_CALIBRATION },
    crop: { ...DEFAULT_CROP },
    localAdjustments: [],
  };
}

export function cloneEditParams(params: EditParams): EditParams {
  return structuredClone(params);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** True when a photo's edit state has no adjustments away from defaults (used to grey out "Reset"). */
export function isAtDefaults(params: EditParams): boolean {
  const fresh = createDefaultEditParams();
  return (
    JSON.stringify({ ...params, crop: fresh.crop }) === JSON.stringify({ ...fresh, crop: fresh.crop })
  );
}
