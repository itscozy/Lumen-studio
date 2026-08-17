import type { ColorMixer, HslBand, Preset } from '../types';
import { defaultHslMixer } from '../image-engine/adjustments/defaults';
import { generateId } from '../utils/misc';

function hsl(overrides: Partial<Record<HslBand, Partial<{ hue: number; saturation: number; luminance: number }>>>): ColorMixer {
  const base = defaultHslMixer();
  for (const band of Object.keys(overrides) as HslBand[]) {
    base[band] = { ...base[band], ...overrides[band] };
  }
  return base;
}

const now = () => Date.now();

export const BUILT_IN_PRESETS: Preset[] = [
  {
    id: generateId('preset'),
    name: 'Cinematic',
    builtIn: true,
    createdAt: now(),
    params: {
      basic: { exposure: 0, contrast: 8, highlights: -15, shadows: 10, whites: -5, blacks: 8, temperature: 0, tint: 0, vibrance: 0, saturation: -12 },
      grading: {
        shadows: { hue: 195, saturation: 28 },
        midtones: { hue: 210, saturation: 6 },
        highlights: { hue: 35, saturation: 22 },
        global: { hue: 0, saturation: 0 },
        blending: 55,
        balance: -10,
      },
      effects: { texture: 0, clarity: 8, dehaze: 5, vignetteAmount: -18, vignetteMidpoint: 45, vignetteFeather: 60, grain: 12, grainSize: 30 },
    },
  },
  {
    id: generateId('preset'),
    name: 'Warm Film',
    builtIn: true,
    createdAt: now(),
    params: {
      basic: { exposure: 0, contrast: -6, highlights: -10, shadows: 5, whites: 0, blacks: 12, temperature: 22, tint: 4, vibrance: 8, saturation: 0 },
      curve: {
        master: [
          { x: 0, y: 0.04 },
          { x: 0.25, y: 0.28 },
          { x: 0.75, y: 0.78 },
          { x: 1, y: 0.97 },
        ],
        red: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
        green: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
        blue: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
      },
      effects: { texture: 5, clarity: 0, dehaze: 0, vignetteAmount: 0, vignetteMidpoint: 50, vignetteFeather: 50, grain: 18, grainSize: 35 },
    },
  },
  {
    id: generateId('preset'),
    name: 'Cool Film',
    builtIn: true,
    createdAt: now(),
    params: {
      basic: { exposure: 0, contrast: 10, highlights: 0, shadows: 0, whites: 0, blacks: -6, temperature: -18, tint: -2, vibrance: 0, saturation: -8 },
      hsl: hsl({ red: { saturation: -15 }, orange: { saturation: -20 } }),
      effects: { texture: 0, clarity: 10, dehaze: 0, vignetteAmount: 0, vignetteMidpoint: 50, vignetteFeather: 50, grain: 10, grainSize: 25 },
    },
  },
  {
    id: generateId('preset'),
    name: 'Black & White',
    builtIn: true,
    createdAt: now(),
    // NOTE: desaturation is done per-HSL-band (saturation:-100 on every band), NOT via basic.saturation.
    // applyHslMixer() in the shader computes hue-weighted luminance shifts from the pixel's ORIGINAL hue
    // in the same pass it zeroes saturation, so this is what makes it a real channel-mixer-style B&W
    // conversion (yellows/oranges brighten, blues darken) instead of a flat, uncontrollable gray.
    params: {
      basic: { exposure: 0, contrast: 12, highlights: -8, shadows: 6, whites: 0, blacks: 0, temperature: 0, tint: 0, vibrance: 0, saturation: 0 },
      hsl: hsl({
        red: { saturation: -100, luminance: 8 },
        orange: { saturation: -100, luminance: 20 },
        yellow: { saturation: -100, luminance: 25 },
        green: { saturation: -100, luminance: -5 },
        aqua: { saturation: -100, luminance: -15 },
        blue: { saturation: -100, luminance: -25 },
        purple: { saturation: -100, luminance: -10 },
        magenta: { saturation: -100, luminance: 0 },
      }),
      effects: { texture: 0, clarity: 12, dehaze: 0, vignetteAmount: 0, vignetteMidpoint: 50, vignetteFeather: 50, grain: 8, grainSize: 25 },
    },
  },
  {
    id: generateId('preset'),
    name: 'High Contrast',
    builtIn: true,
    createdAt: now(),
    params: {
      basic: { exposure: 0, contrast: 30, highlights: -5, shadows: -3, whites: 15, blacks: -12, temperature: 0, tint: 0, vibrance: 5, saturation: 0 },
      curve: {
        master: [
          { x: 0, y: 0 },
          { x: 0.25, y: 0.18 },
          { x: 0.75, y: 0.85 },
          { x: 1, y: 1 },
        ],
        red: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
        green: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
        blue: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
      },
      effects: { texture: 10, clarity: 20, dehaze: 0, vignetteAmount: 0, vignetteMidpoint: 50, vignetteFeather: 50, grain: 0, grainSize: 25 },
    },
  },
  {
    id: generateId('preset'),
    name: 'Soft Portrait',
    builtIn: true,
    createdAt: now(),
    params: {
      basic: { exposure: 0, contrast: -8, highlights: -10, shadows: 15, whites: 0, blacks: 0, temperature: 6, tint: 0, vibrance: 10, saturation: 0 },
      hsl: hsl({ orange: { saturation: -8, luminance: 5 }, red: { saturation: -5 } }),
      effects: { texture: -10, clarity: -15, dehaze: 0, vignetteAmount: -10, vignetteMidpoint: 55, vignetteFeather: 70, grain: 0, grainSize: 25 },
    },
  },
  {
    id: generateId('preset'),
    name: 'Moody',
    builtIn: true,
    createdAt: now(),
    params: {
      basic: { exposure: -0.3, contrast: 12, highlights: -20, shadows: -10, whites: 0, blacks: -15, temperature: 0, tint: 0, vibrance: 0, saturation: -20 },
      grading: {
        shadows: { hue: 200, saturation: 25 },
        midtones: { hue: 210, saturation: 8 },
        highlights: { hue: 45, saturation: 0 },
        global: { hue: 0, saturation: 0 },
        blending: 60,
        balance: 5,
      },
      effects: { texture: 0, clarity: 5, dehaze: 0, vignetteAmount: -25, vignetteMidpoint: 40, vignetteFeather: 55, grain: 15, grainSize: 25 },
    },
  },
  {
    id: generateId('preset'),
    name: 'Vintage',
    builtIn: true,
    createdAt: now(),
    params: {
      basic: { exposure: 0, contrast: -15, highlights: 0, shadows: 0, whites: -10, blacks: 20, temperature: 12, tint: -6, vibrance: 0, saturation: -18 },
      curve: {
        master: [
          { x: 0, y: 0.08 },
          { x: 1, y: 0.94 },
        ],
        red: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
        green: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
        blue: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
      },
      calibration: { redHue: 0, redSaturation: 0, greenHue: 0, greenSaturation: 0, blueHue: 0, blueSaturation: 0, shadowTintHue: 70, shadowTintAmount: 15 },
      effects: { texture: 0, clarity: 0, dehaze: 0, vignetteAmount: -12, vignetteMidpoint: 50, vignetteFeather: 50, grain: 25, grainSize: 45 },
    },
  },
];
