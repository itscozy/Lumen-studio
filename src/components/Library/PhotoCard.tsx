import { useEffect, useState } from 'react';
import { Star, Heart } from 'lucide-react';
import type { ColorLabel, Photo } from '../../types';
import { database } from '../../db/database';
import { Badge } from '../common';
import { useLibraryStore } from '../../state/libraryStore';

const COLOR_LABEL_HEX: Record<ColorLabel, string> = {
  red: '#c1544c',
  yellow: '#d4b74c',
  green: '#6bbf7b',
  blue: '#5f9ee0',
  purple: '#a480d9',
};

interface PhotoCardProps {
  photo: Photo;
  selected: boolean;
  onOpen: () => void;
  onSelect: () => void;
}

export function PhotoCard({ photo, selected, onOpen, onSelect }: PhotoCardProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const setRating = useLibraryStore((s) => s.setRating);
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);

  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    database.getPhotoBlob(photo.id).then((blob) => {
      if (cancelled || !blob) return;
      url = URL.createObjectURL(blob);
      setObjectUrl(url);
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [photo.id]);

  return (
    <div
      className={`group relative flex flex-col rounded-sm overflow-hidden border cursor-pointer transition-colors duration-150 ease-editorial ${
        selected ? 'border-accent' : 'border-border hover:border-border-strong'
      }`}
      onClick={onSelect}
      onDoubleClick={onOpen}
    >
      <div className="relative aspect-[3/2] bg-inset bg-checker">
        {objectUrl && <img src={objectUrl} alt={photo.filename} className="h-full w-full object-cover" />}
        {photo.isRawPreview && (
          <div className="absolute top-1.5 left-1.5 flex flex-col items-start gap-1">
            <Badge tone="accent">{photo.metadata.rawFormat ?? 'RAW'} PREVIEW</Badge>
            {!photo.rawPreviewIsFullSize && <Badge tone="warning">Low-res</Badge>}
          </div>
        )}
        <button
          type="button"
          className={`absolute top-1.5 right-1.5 rounded-full p-1 backdrop-blur-sm transition-colors ${
            photo.favorite ? 'text-accent bg-overlay' : 'text-ink-primary/0 group-hover:text-ink-primary bg-overlay/0 group-hover:bg-overlay'
          }`}
          onClick={(e) => {
            e.stopPropagation();
            toggleFavorite(photo.id);
          }}
        >
          <Heart size={13} fill={photo.favorite ? 'currentColor' : 'none'} />
        </button>
        {photo.colorLabel && (
          <div className="absolute bottom-1.5 left-1.5 h-2 w-2 rounded-full" style={{ background: COLOR_LABEL_HEX[photo.colorLabel] }} />
        )}
      </div>
      <div className="flex flex-col gap-1 px-2 py-1.5 bg-surface">
        <p className="truncate text-2xs text-ink-primary">{photo.filename}</p>
        <div className="flex items-center justify-between">
          <span className="text-2xs text-ink-muted font-mono">
            {photo.width}×{photo.height} · {photo.fileType.toUpperCase()}
          </span>
          <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setRating(photo.id, (photo.rating === n ? 0 : n) as Photo['rating']);
                }}
              >
                <Star size={9} className={n <= photo.rating ? 'text-accent' : 'text-ink-muted'} fill={n <= photo.rating ? 'currentColor' : 'none'} />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
