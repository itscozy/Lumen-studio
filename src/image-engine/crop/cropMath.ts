import type { AspectRatioId, CropState } from '../../types';

export const ASPECT_RATIO_VALUES: Partial<Record<AspectRatioId, number>> = {
  '1:1': 1,
  '4:5': 4 / 5,
  '3:2': 3 / 2,
  '4:3': 4 / 3,
  '16:9': 16 / 9,
  '9:16': 9 / 16,
};

export const ASPECT_RATIO_LABELS: { id: AspectRatioId; label: string }[] = [
  { id: 'free', label: 'Free' },
  { id: 'original', label: 'Original' },
  { id: '1:1', label: '1:1' },
  { id: '4:5', label: '4:5' },
  { id: '3:2', label: '3:2' },
  { id: '4:3', label: '4:3' },
  { id: '16:9', label: '16:9' },
  { id: '9:16', label: '9:16' },
];

/** Resolves an aspect ratio id to a numeric width/height ratio, or null for a freeform crop. */
export function resolveAspectRatio(aspect: AspectRatioId, imageWidth: number, imageHeight: number): number | null {
  if (aspect === 'original') return imageWidth / Math.max(1, imageHeight);
  if (aspect === 'free') return null;
  return ASPECT_RATIO_VALUES[aspect] ?? null;
}

/** Largest centered rect (normalized 0..1, DOM y-down) matching `ratio` that fits inside the full image. */
export function centeredCropForAspect(aspect: AspectRatioId, imageWidth: number, imageHeight: number): CropState {
  const ratio = resolveAspectRatio(aspect, imageWidth, imageHeight);
  const base = { aspect, rotation: 0, flipHorizontal: false, flipVertical: false };
  if (!ratio) return { x: 0, y: 0, width: 1, height: 1, ...base };

  const imageRatio = imageWidth / imageHeight;
  let width: number;
  let height: number;
  if (ratio > imageRatio) {
    width = 1;
    height = imageWidth / ratio / imageHeight;
  } else {
    height = 1;
    width = (imageHeight * ratio) / imageWidth;
  }
  return { x: (1 - width) / 2, y: (1 - height) / 2, width, height, ...base };
}

export function clampCropToBounds(crop: CropState): CropState {
  const width = Math.min(1, Math.max(0.02, crop.width));
  const height = Math.min(1, Math.max(0.02, crop.height));
  const x = Math.min(1 - width, Math.max(0, crop.x));
  const y = Math.min(1 - height, Math.max(0, crop.y));
  return { ...crop, x, y, width, height };
}
