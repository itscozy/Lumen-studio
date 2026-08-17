import type { BrushLayer } from '../../types';

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

interface BrushSettings {
  size: number; // 0..100, relative to canvas width
  feather: number; // 0..100
  flow: number; // 0..100, opacity of a single stamp
  density: number; // 0..100, ceiling a single stroke pass can build toward
}

/**
 * Paints brush strokes onto an offscreen 2D canvas as a grayscale mask
 * (white = full adjustment strength). Uses 'lighter' (additive) blending so
 * repeated passes over the same area build up naturally toward full effect,
 * the way brushing in a real editor accumulates.
 */
class BrushMaskPainter {
  private ctx: CanvasRenderingContext2D;

  constructor(
    private width: number,
    private height: number
  ) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('2D canvas context unavailable for brush mask painting.');
    this.ctx = ctx;
    this.ctx.globalCompositeOperation = 'lighter';
  }

  private stampPoint(xNorm: number, yNorm: number, settings: BrushSettings) {
    const x = xNorm * this.width;
    const y = yNorm * this.height;
    const radius = Math.max(2, (settings.size / 100) * this.width * 0.5);
    const featherFrac = clamp(settings.feather / 100, 0, 0.95);
    const innerRadius = radius * (1 - featherFrac);
    const alpha = clamp(settings.flow / 100, 0, 1) * clamp(0.05 + settings.density / 100, 0.05, 1);

    const gradient = this.ctx.createRadialGradient(x, y, Math.max(0, innerRadius), x, y, radius);
    gradient.addColorStop(0, `rgba(255,255,255,${alpha})`);
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    this.ctx.fillStyle = gradient;
    this.ctx.beginPath();
    this.ctx.arc(x, y, radius, 0, Math.PI * 2);
    this.ctx.fill();
  }

  strokeBetween(x0: number, y0: number, x1: number, y1: number, settings: BrushSettings) {
    const distPx = Math.hypot((x1 - x0) * this.width, (y1 - y0) * this.height);
    const spacing = Math.max(2, (settings.size / 100) * this.width * 0.5 * 0.22);
    const steps = Math.max(1, Math.ceil(distPx / spacing));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      this.stampPoint(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, settings);
    }
  }

  getImageData(): ImageData {
    return this.ctx.getImageData(0, 0, this.width, this.height);
  }
}

/** Replays every stroke in a brush layer from scratch, so the mask always matches the current data model exactly. */
export function renderBrushMask(width: number, height: number, layer: BrushLayer): ImageData {
  const painter = new BrushMaskPainter(Math.max(1, width), Math.max(1, height));
  const settings: BrushSettings = { size: layer.size, feather: layer.feather, flow: layer.flow, density: layer.density };
  for (const stroke of layer.strokes) {
    for (let i = 0; i < stroke.points.length; i++) {
      const p = stroke.points[i];
      if (i === 0) {
        painter.strokeBetween(p.x, p.y, p.x, p.y, settings);
      } else {
        const prev = stroke.points[i - 1];
        painter.strokeBetween(prev.x, prev.y, p.x, p.y, settings);
      }
    }
  }
  return painter.getImageData();
}
