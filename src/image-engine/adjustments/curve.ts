import type { CurvePoint, ToneCurve } from '../../types';
import { clamp } from './defaults';

function sortAndDedupe(points: CurvePoint[]): CurvePoint[] {
  const sorted = [...points].sort((a, b) => a.x - b.x);
  const out: CurvePoint[] = [];
  for (const p of sorted) {
    if (out.length && Math.abs(out[out.length - 1].x - p.x) < 1e-6) {
      out[out.length - 1] = p;
    } else {
      out.push(p);
    }
  }
  return out;
}

/**
 * Fritsch–Carlson monotone cubic Hermite interpolation. Chosen over a plain
 * Catmull-Rom spline because a tone curve must never overshoot and invert
 * (darken where the user meant to brighten) between control points.
 */
export function buildMonotoneSpline(rawPoints: CurvePoint[]): (x: number) => number {
  const pts = sortAndDedupe(rawPoints);
  const n = pts.length;
  if (n === 0) return (x) => x;
  if (n === 1) return () => pts[0].y;

  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const segments = n - 1;
  const d: number[] = new Array(segments);
  for (let k = 0; k < segments; k++) {
    const dx = xs[k + 1] - xs[k];
    d[k] = dx === 0 ? 0 : (ys[k + 1] - ys[k]) / dx;
  }

  const m: number[] = new Array(n);
  m[0] = d[0];
  m[n - 1] = d[segments - 1];
  for (let k = 1; k < n - 1; k++) {
    if (d[k - 1] === 0 || d[k] === 0 || d[k - 1] > 0 !== d[k] > 0) {
      m[k] = 0;
    } else {
      m[k] = (d[k - 1] + d[k]) / 2;
    }
  }
  for (let k = 0; k < segments; k++) {
    if (d[k] === 0) {
      m[k] = 0;
      m[k + 1] = 0;
      continue;
    }
    const alpha = m[k] / d[k];
    const beta = m[k + 1] / d[k];
    const s = alpha * alpha + beta * beta;
    if (s > 9) {
      const tau = 3 / Math.sqrt(s);
      m[k] = tau * alpha * d[k];
      m[k + 1] = tau * beta * d[k];
    }
  }

  return (x: number) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let lo = 0;
    let hi = segments - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (xs[mid + 1] < x) lo = mid + 1;
      else hi = mid;
    }
    const k = lo;
    const x0 = xs[k];
    const x1 = xs[k + 1];
    const y0 = ys[k];
    const y1 = ys[k + 1];
    const h = x1 - x0;
    if (h === 0) return y0;
    const t = (x - x0) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    return h00 * y0 + h10 * h * m[k] + h01 * y1 + h11 * h * m[k + 1];
  };
}

export function sampleCurveLUT(points: CurvePoint[], samples = 256): Float32Array {
  const evaluate = buildMonotoneSpline(points);
  const lut = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    lut[i] = clamp(evaluate(i / (samples - 1)), 0, 1);
  }
  return lut;
}

/** Packs all four curve channels into one RGBA8 texture: R/G/B = per-channel curves, A = master curve. */
export function packCurveLUTTexture(curve: ToneCurve, samples = 256): Uint8Array {
  const master = sampleCurveLUT(curve.master, samples);
  const red = sampleCurveLUT(curve.red, samples);
  const green = sampleCurveLUT(curve.green, samples);
  const blue = sampleCurveLUT(curve.blue, samples);
  const out = new Uint8Array(samples * 4);
  for (let i = 0; i < samples; i++) {
    out[i * 4 + 0] = Math.round(red[i] * 255);
    out[i * 4 + 1] = Math.round(green[i] * 255);
    out[i * 4 + 2] = Math.round(blue[i] * 255);
    out[i * 4 + 3] = Math.round(master[i] * 255);
  }
  return out;
}

const MIN_SPACING = 0.02;

export function addCurvePoint(points: CurvePoint[], x: number, y: number): CurvePoint[] {
  const filtered = points.filter((p) => Math.abs(p.x - x) > MIN_SPACING);
  return sortAndDedupe([...filtered, { x: clamp(x, 0, 1), y: clamp(y, 0, 1) }]);
}

export function moveCurvePoint(points: CurvePoint[], index: number, x: number, y: number): CurvePoint[] {
  const sorted = sortAndDedupe(points);
  const isEndpoint = index === 0 || index === sorted.length - 1;
  const prevX = index > 0 ? sorted[index - 1].x + 0.005 : 0;
  const nextX = index < sorted.length - 1 ? sorted[index + 1].x - 0.005 : 1;
  const nextPoints = [...sorted];
  nextPoints[index] = {
    x: isEndpoint ? sorted[index].x : clamp(x, Math.max(0, prevX), Math.min(1, nextX)),
    y: clamp(y, 0, 1),
  };
  return nextPoints;
}

export function removeCurvePoint(points: CurvePoint[], index: number): CurvePoint[] {
  if (index === 0 || index === points.length - 1) return points; // endpoints are permanent
  return points.filter((_, i) => i !== index);
}
