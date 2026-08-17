import { useEffect } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { useLibraryStore } from '../../state/libraryStore';
import { useEditStore } from '../../state/editStore';
import { useUIStore } from '../../state/uiStore';
import { createDefaultEditParams } from '../../image-engine/adjustments/defaults';
import { Canvas } from './Canvas';
import { Toolbar } from './Toolbar';
import { EditorPanel } from '../Editor/EditorPanel';
import { PresetsPanel } from '../Presets/PresetsPanel';
import { HistoryPanel } from '../History/HistoryPanel';
import { EmptyState } from '../common';

export function DevelopView() {
  const photoId = useLibraryStore((s) => s.selectedPhotoId);
  const photo = useLibraryStore((s) => s.photos.find((p) => p.id === photoId));
  const loadForPhoto = useEditStore((s) => s.loadForPhoto);
  const params = useEditStore((s) => s.params);
  const activeSection = useUIStore((s) => s.activeSection);
  const beforeAfterMode = useUIStore((s) => s.beforeAfterMode);

  useEffect(() => {
    if (photoId) loadForPhoto(photoId);
  }, [photoId, loadForPhoto]);

  if (!photo) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <EmptyState
          icon={<ImageIcon size={28} strokeWidth={1.25} />}
          title="No photo open"
          description="Select a photo from the Library to start editing."
        />
      </div>
    );
  }

  const beforeParams = { ...createDefaultEditParams(), crop: params.crop };

  return (
    <div className="flex flex-1 min-h-0">
      <div className="flex flex-1 min-w-0 flex-col">
        <Toolbar />
        {beforeAfterMode === 'sideBySide' ? (
          <div className="flex flex-1 min-h-0">
            <div className="flex-1 min-w-0 border-r border-border">
              <Canvas interactive={false} paramsOverride={beforeParams} photoOverride={photo} />
            </div>
            <div className="flex-1 min-w-0">
              <Canvas />
            </div>
          </div>
        ) : beforeAfterMode === 'split' ? (
          <div className="relative flex-1 min-h-0">
            <div className="absolute inset-0" style={{ clipPath: 'inset(0 50% 0 0)' }}>
              <Canvas interactive={false} paramsOverride={beforeParams} photoOverride={photo} />
            </div>
            <div className="absolute inset-0" style={{ clipPath: 'inset(0 0 0 50%)' }}>
              <Canvas />
            </div>
            <div className="absolute inset-y-0 left-1/2 w-px bg-accent pointer-events-none" />
          </div>
        ) : (
          <Canvas />
        )}
      </div>
      {activeSection === 'presets' ? <PresetsPanel /> : activeSection === 'history' ? <HistoryPanel /> : <EditorPanel />}
    </div>
  );
}
