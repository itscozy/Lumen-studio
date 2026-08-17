import { useMemo } from 'react';
import { useRendererStore } from '../../state/rendererStore';

const WIDTH = 260;
const HEIGHT = 90;

function pathFor(bucket: Uint32Array, maxCount: number): string {
  if (maxCount === 0) return '';
  let d = `M 0 ${HEIGHT}`;
  for (let i = 0; i < bucket.length; i++) {
    const x = (i / (bucket.length - 1)) * WIDTH;
    // sqrt compresses spikes so the overall distribution shape stays legible.
    const y = HEIGHT - Math.sqrt(bucket[i] / maxCount) * HEIGHT;
    d += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  d += ` L ${WIDTH} ${HEIGHT} Z`;
  return d;
}

export function HistogramView() {
  const version = useRendererStore((s) => s.version);
  const renderer = useRendererStore((s) => s.renderer);
  const histogram = useMemo(() => renderer?.getHistogram() ?? null, [renderer, version]);

  if (!histogram) {
    return <div style={{ height: HEIGHT }} className="rounded-sm border border-border bg-inset" />;
  }

  let maxCount = 1;
  for (const bucket of [histogram.luminance, histogram.red, histogram.green, histogram.blue]) {
    for (let i = 0; i < bucket.length; i++) if (bucket[i] > maxCount) maxCount = bucket[i];
  }

  return (
    <div className="relative rounded-sm border border-border bg-inset overflow-hidden">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} width="100%" height={HEIGHT} preserveAspectRatio="none">
        <path d={pathFor(histogram.luminance, maxCount)} fill="rgba(233,231,227,0.18)" />
        <path d={pathFor(histogram.red, maxCount)} fill="none" stroke="#e0665f" strokeWidth={1} opacity={0.85} />
        <path d={pathFor(histogram.green, maxCount)} fill="none" stroke="#6bbf7b" strokeWidth={1} opacity={0.85} />
        <path d={pathFor(histogram.blue, maxCount)} fill="none" stroke="#5f9ee0" strokeWidth={1} opacity={0.85} />
      </svg>
      {histogram.clippedBlacks > 0.001 && (
        <span className="absolute top-1 left-1.5 rounded-sm border border-border-strong bg-black px-1 py-0.5 text-2xs text-white">
          Blacks clipped
        </span>
      )}
      {histogram.clippedWhites > 0.001 && (
        <span className="absolute top-1 right-1.5 rounded-sm border border-border-strong bg-white px-1 py-0.5 text-2xs text-black">
          Whites clipped
        </span>
      )}
    </div>
  );
}
