import { useCallback, useRef } from 'react';
import { useEditStore } from '../../state/editStore';
import { useUIStore } from '../../state/uiStore';
import type { LinearGradientLayer, Photo, RadialGradientLayer } from '../../types';

export function GradientTool({ photo, tool }: { photo: Photo; tool: 'linear' | 'radial' }) {
  const layers = useEditStore((s) => s.params.localAdjustments);
  const updateLocalAdjustment = useEditStore((s) => s.updateLocalAdjustment);
  const selectedId = useUIStore((s) => s.selectedLocalLayerId);
  const containerRef = useRef<HTMLDivElement>(null);
  const dragHandle = useRef<string | null>(null);

  const layer = layers.find((l) => l.id === selectedId && l.type === tool) as
    | LinearGradientLayer
    | RadialGradientLayer
    | undefined;

  function toNorm(clientX: number, clientY: number) {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: (clientX - rect.left) / rect.width, y: (clientY - rect.top) / rect.height };
  }

  const startDrag = (handle: string) => (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.target as Element).setPointerCapture(e.pointerId);
    dragHandle.current = handle;
  };

  const handleMove = useCallback(
    (e: React.PointerEvent) => {
      if (!dragHandle.current || !layer) return;
      const norm = toNorm(e.clientX, e.clientY);
      if (layer.type === 'linear') {
        if (dragHandle.current === 'start') updateLocalAdjustment(layer.id, { start: norm });
        else if (dragHandle.current === 'end') updateLocalAdjustment(layer.id, { end: norm });
      } else if (dragHandle.current === 'center') {
        updateLocalAdjustment(layer.id, { center: norm });
      } else if (dragHandle.current === 'radius') {
        const dx = Math.abs(norm.x - layer.center.x);
        const dy = Math.abs(norm.y - layer.center.y);
        updateLocalAdjustment(layer.id, { radiusX: Math.max(0.02, dx), radiusY: Math.max(0.02, dy) });
      }
    },
    [layer, updateLocalAdjustment]
  );

  const handleUp = useCallback(
    (e: React.PointerEvent) => {
      if (dragHandle.current && layer) updateLocalAdjustment(layer.id, {}, `Edit ${layer.type} adjustment`);
      dragHandle.current = null;
      (e.target as Element).releasePointerCapture?.(e.pointerId);
    },
    [layer, updateLocalAdjustment]
  );

  if (!layer) {
    return (
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <p className="rounded bg-overlay px-3 py-1.5 text-2xs text-ink-secondary text-center max-w-[220px]">
          Add a {tool === 'linear' ? 'linear' : 'radial'} gradient from the panel on the right, then drag its handles here.
        </p>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="absolute inset-0" onPointerMove={handleMove} onPointerUp={handleUp}>
      {layer.type === 'linear' ? (
        <>
          <svg className="absolute inset-0 h-full w-full pointer-events-none">
            <line
              x1={`${layer.start.x * 100}%`}
              y1={`${layer.start.y * 100}%`}
              x2={`${layer.end.x * 100}%`}
              y2={`${layer.end.y * 100}%`}
              stroke="#c9974a"
              strokeWidth={2}
              strokeDasharray="4 3"
            />
          </svg>
          <div
            className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-accent bg-base cursor-move"
            style={{ left: `${layer.start.x * 100}%`, top: `${layer.start.y * 100}%` }}
            onPointerDown={startDrag('start')}
          />
          <div
            className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-accent bg-accent cursor-move"
            style={{ left: `${layer.end.x * 100}%`, top: `${layer.end.y * 100}%` }}
            onPointerDown={startDrag('end')}
          />
        </>
      ) : (
        <>
          <div
            className="absolute rounded-full border-2 border-dashed border-accent pointer-events-none"
            style={{
              left: `${layer.center.x * 100}%`,
              top: `${layer.center.y * 100}%`,
              width: `${layer.radiusX * 2 * 100}%`,
              height: `${layer.radiusY * 2 * 100}%`,
              transform: `translate(-50%, -50%) rotate(${layer.rotation}deg)`,
            }}
          />
          <div
            className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-accent bg-base cursor-move"
            style={{ left: `${layer.center.x * 100}%`, top: `${layer.center.y * 100}%` }}
            onPointerDown={startDrag('center')}
          />
          <div
            className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-accent bg-accent cursor-ew-resize"
            style={{ left: `${(layer.center.x + layer.radiusX) * 100}%`, top: `${layer.center.y * 100}%` }}
            onPointerDown={startDrag('radius')}
          />
        </>
      )}
    </div>
  );
}
