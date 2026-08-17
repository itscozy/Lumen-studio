// Every numeric range below is documented because it is the contract between
// the UI sliders and the WebGL shader uniforms — the two must always agree.

export interface BasicAdjustments {
  exposure: number; // stops, -5..5
  contrast: number; // -100..100
  highlights: number; // -100..100
  shadows: number; // -100..100
  whites: number; // -100..100
  blacks: number; // -100..100
  temperature: number; // -100..100 (warm/cool)
  tint: number; // -100..100 (green/magenta)
  vibrance: number; // -100..100
  saturation: number; // -100..100
}

export interface CurvePoint {
  x: number; // 0..1 input
  y: number; // 0..1 output
}

export type CurveChannel = 'master' | 'red' | 'green' | 'blue';

export interface ToneCurve {
  master: CurvePoint[];
  red: CurvePoint[];
  green: CurvePoint[];
  blue: CurvePoint[];
}

export const HSL_BANDS = ['red', 'orange', 'yellow', 'green', 'aqua', 'blue', 'purple', 'magenta'] as const;
export type HslBand = (typeof HSL_BANDS)[number];

export interface ColorMixerBand {
  hue: number; // -100..100
  saturation: number; // -100..100
  luminance: number; // -100..100
}

export type ColorMixer = Record<HslBand, ColorMixerBand>;
export type ColorMixerChannel = 'hue' | 'saturation' | 'luminance';

export interface GradeWheel {
  hue: number; // 0..360
  saturation: number; // 0..100
}

export interface ColorGrading {
  shadows: GradeWheel;
  midtones: GradeWheel;
  highlights: GradeWheel;
  global: GradeWheel;
  blending: number; // 0..100
  balance: number; // -100..100
}

export interface DetailAdjustments {
  sharpenAmount: number; // 0..150
  sharpenRadius: number; // 0.5..3 (px-ish, mapped to blur sigma)
  sharpenDetail: number; // 0..100
  sharpenMasking: number; // 0..100
  noiseReduction: number; // 0..100
  colorNoiseReduction: number; // 0..100
}

export interface OpticsAdjustments {
  removeChromaticAberration: boolean;
  chromaticAberrationAmount: number; // 0..100, only applied when enabled
  /**
   * Architected but intentionally inert in this build: correct geometric lens
   * correction requires a per-lens distortion/vignetting profile database we
   * do not ship. Exposed disabled in the UI rather than pretending to work.
   */
  lensCorrectionsEnabled: boolean;
}

export interface EffectsAdjustments {
  texture: number; // -100..100
  clarity: number; // -100..100
  dehaze: number; // -100..100
  vignetteAmount: number; // -100..100
  vignetteMidpoint: number; // 0..100
  vignetteFeather: number; // 0..100
  grain: number; // 0..100
  grainSize: number; // 0..100
}

export interface CalibrationAdjustments {
  redHue: number; // -100..100
  redSaturation: number; // -100..100
  greenHue: number;
  greenSaturation: number;
  blueHue: number;
  blueSaturation: number;
  shadowTintHue: number; // 0..360
  shadowTintAmount: number; // 0..100
}

export type AspectRatioId = 'free' | 'original' | '1:1' | '4:5' | '3:2' | '4:3' | '16:9' | '9:16';

export interface CropState {
  x: number; // normalized 0..1, relative to the source image
  y: number;
  width: number;
  height: number;
  aspect: AspectRatioId;
  rotation: number; // degrees, straighten, -45..45
  flipHorizontal: boolean;
  flipVertical: boolean;
}

export interface LocalAdjustParams {
  exposure: number;
  contrast: number;
  highlights: number;
  shadows: number;
  temperature: number;
  saturation: number;
  clarity: number;
  sharpness: number;
}

interface LocalLayerBase {
  id: string;
  name: string;
  enabled: boolean;
  invert: boolean;
  params: LocalAdjustParams;
}

export interface LinearGradientLayer extends LocalLayerBase {
  type: 'linear';
  start: { x: number; y: number }; // normalized 0..1
  end: { x: number; y: number };
}

export interface RadialGradientLayer extends LocalLayerBase {
  type: 'radial';
  center: { x: number; y: number };
  radiusX: number; // normalized to image width
  radiusY: number; // normalized to image height
  rotation: number; // degrees
  feather: number; // 0..100
}

export interface BrushStroke {
  points: { x: number; y: number }[]; // normalized 0..1
}

export interface BrushLayer extends LocalLayerBase {
  type: 'brush';
  strokes: BrushStroke[];
  size: number; // 0..100, normalized brush radius
  feather: number; // 0..100
  flow: number; // 0..100
  density: number; // 0..100
}

export type LocalAdjustLayer = LinearGradientLayer | RadialGradientLayer | BrushLayer;

export interface EditParams {
  basic: BasicAdjustments;
  curve: ToneCurve;
  hsl: ColorMixer;
  grading: ColorGrading;
  detail: DetailAdjustments;
  optics: OpticsAdjustments;
  effects: EffectsAdjustments;
  calibration: CalibrationAdjustments;
  crop: CropState;
  localAdjustments: LocalAdjustLayer[];
}

export type EditSection =
  | 'basic'
  | 'curve'
  | 'hsl'
  | 'grading'
  | 'detail'
  | 'optics'
  | 'effects'
  | 'calibration';
