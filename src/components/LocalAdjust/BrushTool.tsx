import { useCallback, useRef } from 'react';
import { useEditStore } from '../../state/editStore';
import { useUIStore } from '../../state/uiStore';
import { renderBrushMask } from '../../image-engine/masks/brushMask';
import type { BrushLayer, Photo } from '../../types';
import type { GLRenderer } from '../../image-engine/pipeline/GLRenderer';

const MASK_RESOLUTION = 1024;

export function BrushTool({ photo, renderer }: { photo: Photo; renderer: GLRenderer }) {
  const layers = useEditStore((s) => s.params.localAdjustments);
  const updateLocalAdjustment = useEditStore((s) => s.updateLocalAdjustment);
  const selectedId = useUIStore((s) => s.selectedLocalLayerId);
  const containerRef = useRef<HTMLDivElement>(null);
  const isPainting = useRef(false);

  const layer = layers.find((l) => l.id === selectedId && l.type === 'brush') as BrushLayer | undefined;

  function toNorm(clientX: number, clientY: number) {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (clientY - rect.top) / rect.height)),
    };
  }

  function repaint(nextLayer: BrushLayer) {
    const maskHeight = Math.max(1, Math.round(MASK_RESOLUTION * (photo.height / photo.width)));
    const imageData = renderBrushMask(MASK_RESOLUTION, maskHeight, nextLayer);
    renderer.setBrushMask(nextLayer.id, imageData);
  }

  const handleDown = useCallback(
    (e: React.PointerEvent) => {
      if (!layer) return;
      (e.target as Element).setPointerCapture(e.pointerId);
      isPainting.current = true;
      const point = toNorm(e.clientX, e.clientY);
      const strokes = [...layer.strokes, { points: [point] }];
      updateLocalAdjustment(layer.id, { strokes });
      repaint({ ...layer, strokes });
    },
    [layer, updateLocalAdjustment]
  );

  const handleMove = useCallback(
    (e: React.PointerEvent) => {
      if (!isPainting.current || !layer) return;
      const point = toNorm(e.clientX, e.clientY);
      const strokes = [...layer.strokes];
      const last = strokes[strokes.length - 1];
      strokes[strokes.length - 1] = { points: [...last.points, point] };
      updateLocalAdjustment(layer.id, { strokes });
      repaint({ ...layer, strokes });
    },
    [layer, updateLocalAdjustment]
  );

  const handleUp = useCallback(
    (e: React.PointerEvent) => {
      if (isPainting.current && layer) updateLocalAdjustment(layer.id, {}, 'Brush stroke');
      isPainting.current = false;
      (e.target as Element).releasePointerCapture?.(e.pointerId);
    },
    [layer, updateLocalAdjustment]
  );

  if (!layer) {
    return (
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <p className="rounded bg-overlay px-3 py-1.5 text-2xs text-ink-secondary text-center max-w-[220px]">
          Add a brush adjustment from the panel on the right, then paint here.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 cursor-crosshair"
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
    />
  );
}
