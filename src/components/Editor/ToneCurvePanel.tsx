import { useRef, useState, useCallback } from 'react';
import { useEditStore } from '../../state/editStore';
import { addCurvePoint, moveCurvePoint, removeCurvePoint, buildMonotoneSpline } from '../../image-engine/adjustments/curve';
import { CollapsibleSection } from '../common';
import type { CurveChannel, ToneCurve } from '../../types';

const CHANNEL_COLORS: Record<CurveChannel, string> = {
  master: '#e9e7e3',
  red: '#e0665f',
  green: '#6bbf7b',
  blue: '#5f9ee0',
};
const CHANNEL_LABELS: Record<CurveChannel, string> = { master: 'RGB', red: 'Red', green: 'Green', blue: 'Blue' };
const CHANNELS: CurveChannel[] = ['master', 'red', 'green', 'blue'];
const SIZE = 232;

export function ToneCurvePanel() {
  const curve = useEditStore((s) => s.params.curve);
  const updateSection = useEditStore((s) => s.updateSection);
  const resetSection = useEditStore((s) => s.resetSection);
  const [channel, setChannel] = useState<CurveChannel>('master');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const points = curve[channel];
  const evaluate = buildMonotoneSpline(points);

  function toNorm(clientX: number, clientY: number) {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, 1 - (clientY - rect.top) / rect.height)),
    };
  }

  function commit(next: typeof points, label?: string) {
    updateSection('curve', { [channel]: next } as Partial<ToneCurve>, label);
  }

  function handleSvgClick(e: React.MouseEvent) {
    if (dragIndex !== null) return;
    const norm = toNorm(e.clientX, e.clientY);
    commit(addCurvePoint(points, norm.x, norm.y), `${CHANNEL_LABELS[channel]} curve point`);
  }

  const handlePointDown = (index: number) => (e: React.MouseEvent) => {
    e.stopPropagation();
    setDragIndex(index);
  };

  const handleMove = useCallback(
    (e: React.MouseEvent) => {
      if (dragIndex === null) return;
      const norm = toNorm(e.clientX, e.clientY);
      commit(moveCurvePoint(points, dragIndex, norm.x, norm.y));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dragIndex, points, channel]
  );

  const handleUp = useCallback(() => {
    if (dragIndex !== null) commit(points, `${CHANNEL_LABELS[channel]} curve`);
    setDragIndex(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragIndex, points, channel]);

  const handleRemove = (index: number) => (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    commit(removeCurvePoint(points, index), 'Remove curve point');
  };

  const pathD = Array.from({ length: 65 }, (_, i) => {
    const x = i / 64;
    const y = Math.min(1, Math.max(0, evaluate(x)));
    return `${i === 0 ? 'M' : 'L'} ${(x * SIZE).toFixed(1)} ${((1 - y) * SIZE).toFixed(1)}`;
  }).join(' ');

  return (
    <CollapsibleSection title="Tone Curve" defaultOpen={false} onReset={() => resetSection('curve')}>
      <div className="mb-2 flex gap-1">
        {CHANNELS.map((c) => (
          <button
            key={c}
            type="button"
            className={`flex-1 rounded-sm py-1 text-2xs ${channel === c ? 'bg-elevated text-ink-primary' : 'text-ink-muted hover:text-ink-secondary'}`}
            style={channel === c ? { boxShadow: `inset 0 -2px 0 0 ${CHANNEL_COLORS[c]}` } : undefined}
            onClick={() => setChannel(c)}
          >
            {CHANNEL_LABELS[c]}
          </button>
        ))}
      </div>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        width="100%"
        height={SIZE}
        className="rounded-sm border border-border bg-inset cursor-crosshair"
        onClick={handleSvgClick}
        onMouseMove={handleMove}
        onMouseUp={handleUp}
        onMouseLeave={handleUp}
      >
        {[0.25, 0.5, 0.75].map((f) => (
          <g key={f}>
            <line x1={f * SIZE} y1={0} x2={f * SIZE} y2={SIZE} stroke="#232323" />
            <line x1={0} y1={f * SIZE} x2={SIZE} y2={f * SIZE} stroke="#232323" />
          </g>
        ))}
        <line x1={0} y1={SIZE} x2={SIZE} y2={0} stroke="#2a2a2a" strokeDasharray="3 3" />
        <path d={pathD} fill="none" stroke={CHANNEL_COLORS[channel]} strokeWidth={1.5} />
        {points.map((p, i) => (
          <circle
            key={i}
            cx={p.x * SIZE}
            cy={(1 - p.y) * SIZE}
            r={4}
            fill={dragIndex === i ? CHANNEL_COLORS[channel] : '#111111'}
            stroke={CHANNEL_COLORS[channel]}
            strokeWidth={1.5}
            onMouseDown={handlePointDown(i)}
            onContextMenu={handleRemove(i)}
            onDoubleClick={handleRemove(i)}
          />
        ))}
      </svg>
      <p className="mt-1.5 text-2xs text-ink-muted">Click to add a point · drag to shape · double-click a point to remove it.</p>
    </CollapsibleSection>
  );
}
