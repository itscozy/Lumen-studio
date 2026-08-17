import { Undo2, Redo2, FlipHorizontal, FlipVertical, Check } from 'lucide-react';
import { useUIStore } from '../../state/uiStore';
import { useEditStore } from '../../state/editStore';
import { useHistoryStore } from '../../state/historyStore';
import { useLibraryStore } from '../../state/libraryStore';
import { ASPECT_RATIO_LABELS } from '../../image-engine/crop/cropMath';
import { Button } from '../common';
import { ZoomControl } from './ZoomControl';
import { BeforeAfterControl } from '../BeforeAfter/BeforeAfterControl';
import type { AspectRatioId } from '../../types';

export function Toolbar() {
  const isCropping = useUIStore((s) => s.isCropping);
  const setCropping = useUIStore((s) => s.setCropping);
  const setSection = useUIStore((s) => s.setSection);
  const crop = useEditStore((s) => s.params.crop);
  const updateSection = useEditStore((s) => s.updateSection);
  const photoId = useLibraryStore((s) => s.selectedPhotoId);
  const canUndo = useHistoryStore((s) => (photoId ? s.canUndo(photoId) : false));
  const canRedo = useHistoryStore((s) => (photoId ? s.canRedo(photoId) : false));

  function undo() {
    if (!photoId) return;
    const params = useHistoryStore.getState().undo(photoId);
    if (params) useEditStore.getState().applyFromHistory(params);
  }
  function redo() {
    if (!photoId) return;
    const params = useHistoryStore.getState().redo(photoId);
    if (params) useEditStore.getState().applyFromHistory(params);
  }

  if (isCropping) {
    return (
      <div className="flex flex-wrap items-center gap-3 border-b border-border bg-surface px-4 py-2">
        <div className="flex items-center gap-1">
          {ASPECT_RATIO_LABELS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              className={`rounded-sm px-2 py-1 text-2xs ${
                crop.aspect === id ? 'bg-accent-wash text-accent' : 'text-ink-secondary hover:text-ink-primary hover:bg-elevated'
              }`}
              onClick={() => updateSection('crop', { aspect: id as AspectRatioId }, `Aspect ${label}`)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 w-56">
          <span className="text-2xs text-ink-muted whitespace-nowrap">Straighten</span>
          <input
            type="range"
            min={-45}
            max={45}
            step={0.1}
            value={crop.rotation}
            className="slider-track"
            style={{ '--fill': `${((crop.rotation + 45) / 90) * 100}%` } as React.CSSProperties}
            onChange={(e) => updateSection('crop', { rotation: parseFloat(e.target.value) })}
            onMouseUp={(e) => updateSection('crop', { rotation: parseFloat((e.target as HTMLInputElement).value) }, 'Straighten')}
          />
          <span className="text-2xs font-mono text-ink-secondary w-10 text-right">{crop.rotation.toFixed(1)}°</span>
        </div>
        <button
          type="button"
          className="text-ink-secondary hover:text-ink-primary"
          onClick={() => updateSection('crop', { flipHorizontal: !crop.flipHorizontal }, 'Flip horizontal')}
        >
          <FlipHorizontal size={15} />
        </button>
        <button
          type="button"
          className="text-ink-secondary hover:text-ink-primary"
          onClick={() => updateSection('crop', { flipVertical: !crop.flipVertical }, 'Flip vertical')}
        >
          <FlipVertical size={15} />
        </button>
        <div className="flex-1" />
        <Button
          variant="primary"
          onClick={() => {
            setCropping(false);
            setSection('develop');
          }}
        >
          <Check size={12} /> Done
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 border-b border-border bg-surface px-4 py-2">
      <button type="button" disabled={!canUndo} onClick={undo} className="text-ink-secondary hover:text-ink-primary disabled:opacity-30">
        <Undo2 size={15} />
      </button>
      <button type="button" disabled={!canRedo} onClick={redo} className="text-ink-secondary hover:text-ink-primary disabled:opacity-30">
        <Redo2 size={15} />
      </button>
      <div className="flex-1" />
      <BeforeAfterControl />
      <ZoomControl />
    </div>
  );
}
