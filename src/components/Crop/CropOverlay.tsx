import { useCallback, useRef } from 'react';
import { useEditStore } from '../../state/editStore';
import { clampCropToBounds, resolveAspectRatio } from '../../image-engine/crop/cropMath';
import type { CropState, Photo } from '../../types';

type DragMode = 'move' | 'nw' | 'ne' | 'sw' | 'se';

export function CropOverlay({ photo }: { photo: Photo }) {
  const crop = useEditStore((s) => s.params.crop);
  const updateSection = useEditStore((s) => s.updateSection);
  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ mode: DragMode; startX: number; startY: number; startCrop: CropState } | null>(null);

  function setCrop(next: CropState, commit = false) {
    updateSection('crop', next, commit ? 'Crop' : undefined);
  }

  function toNorm(clientX: number, clientY: number) {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: (clientX - rect.left) / rect.width, y: (clientY - rect.top) / rect.height };
  }

  const handlePointerDown = useCallback(
    (mode: DragMode) => (e: React.PointerEvent) => {
      e.stopPropagation();
      (e.target as Element).setPointerCapture(e.pointerId);
      const norm = toNorm(e.clientX, e.clientY);
      dragRef.current = { mode, startX: norm.x, startY: norm.y, startCrop: crop };
    },
    [crop]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const norm = toNorm(e.clientX, e.clientY);
      const dx = norm.x - drag.startX;
      const dy = norm.y - drag.startY;
      const start = drag.startCrop;
      const ratio = resolveAspectRatio(start.aspect, photo.width, photo.height);
      let next: CropState = { ...start };

      if (drag.mode === 'move') {
        next.x = start.x + dx;
        next.y = start.y + dy;
      } else {
        let left = start.x;
        let top = start.y;
        let right = start.x + start.width;
        let bottom = start.y + start.height;
        if (drag.mode === 'nw') {
          left = start.x + dx;
          top = start.y + dy;
        } else if (drag.mode === 'ne') {
          right = start.x + start.width + dx;
          top = start.y + dy;
        } else if (drag.mode === 'sw') {
          left = start.x + dx;
          bottom = start.y + start.height + dy;
        } else if (drag.mode === 'se') {
          right = start.x + start.width + dx;
          bottom = start.y + start.height + dy;
        }
        let width = Math.max(0.05, right - left);
        let height = Math.max(0.05, bottom - top);
        if (ratio) {
          const anchorX = drag.mode === 'nw' || drag.mode === 'sw' ? right : left;
          const anchorY = drag.mode === 'nw' || drag.mode === 'ne' ? bottom : top;
          height = width / ratio;
          if (drag.mode === 'nw') {
            left = anchorX - width;
            top = anchorY - height;
          } else if (drag.mode === 'ne') {
            left = anchorX;
            top = anchorY - height;
          } else if (drag.mode === 'sw') {
            left = anchorX - width;
            top = anchorY;
          } else {
            left = anchorX;
            top = anchorY;
          }
        }
        next = { ...start, x: left, y: top, width, height };
      }
      setCrop(clampCropToBounds(next));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [photo.width, photo.height]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (dragRef.current) setCrop(crop, true);
      dragRef.current = null;
      (e.target as Element).releasePointerCapture?.(e.pointerId);
    },
    [crop]
  );

  const clipPath = `polygon(0% 0%, 0% 100%, ${crop.x * 100}% 100%, ${crop.x * 100}% ${crop.y * 100}%, ${(crop.x + crop.width) * 100}% ${
    crop.y * 100
  }%, ${(crop.x + crop.width) * 100}% ${(crop.y + crop.height) * 100}%, ${crop.x * 100}% ${(crop.y + crop.height) * 100}%, ${
    crop.x * 100
  }% 100%, 100% 100%, 100% 0%)`;

  return (
    <div ref={containerRef} className="absolute inset-0" onPointerMove={handlePointerMove} onPointerUp={handlePointerUp}>
      <div className="absolute inset-0 bg-black/55 pointer-events-none" style={{ clipPath }} />
      <div
        className="absolute border border-accent cursor-move"
        style={{ left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.width * 100}%`, height: `${crop.height * 100}%` }}
        onPointerDown={handlePointerDown('move')}
      >
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/25" />
          <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/25" />
          <div className="absolute top-1/3 left-0 right-0 h-px bg-white/25" />
          <div className="absolute top-2/3 left-0 right-0 h-px bg-white/25" />
        </div>
        {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
          <div
            key={corner}
            onPointerDown={handlePointerDown(corner)}
            className={`absolute h-3 w-3 border-2 border-accent bg-base ${
              corner === 'nw'
                ? '-left-1.5 -top-1.5 cursor-nwse-resize'
                : corner === 'ne'
                  ? '-right-1.5 -top-1.5 cursor-nesw-resize'
                  : corner === 'sw'
                    ? '-left-1.5 -bottom-1.5 cursor-nesw-resize'
                    : '-right-1.5 -bottom-1.5 cursor-nwse-resize'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
