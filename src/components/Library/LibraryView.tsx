import { useRef } from 'react';
import { Search, Grid3x3, Rows, Heart, Upload, Image as ImageIcon } from 'lucide-react';
import { useLibraryStore } from '../../state/libraryStore';
import { useUIStore } from '../../state/uiStore';
import type { LibrarySortKey } from '../../types';
import { PhotoCard } from './PhotoCard';
import { CollectionsSidebar } from './CollectionsSidebar';
import { ACCEPTED_FILE_EXTENSIONS } from '../../utils/fileType';
import { EmptyState } from '../common';

export function LibraryView() {
  const photos = useLibraryStore((s) => s.visiblePhotos());
  const selectedPhotoId = useLibraryStore((s) => s.selectedPhotoId);
  const selectPhoto = useLibraryStore((s) => s.selectPhoto);
  const sortKey = useLibraryStore((s) => s.sortKey);
  const setSort = useLibraryStore((s) => s.setSort);
  const viewMode = useLibraryStore((s) => s.viewMode);
  const setViewMode = useLibraryStore((s) => s.setViewMode);
  const searchQuery = useLibraryStore((s) => s.searchQuery);
  const setSearchQuery = useLibraryStore((s) => s.setSearchQuery);
  const filterFavoriteOnly = useLibraryStore((s) => s.filterFavoriteOnly);
  const setFilterFavoriteOnly = useLibraryStore((s) => s.setFilterFavoriteOnly);
  const importFiles = useLibraryStore((s) => s.importFiles);
  const setSection = useUIStore((s) => s.setSection);
  const inputRef = useRef<HTMLInputElement>(null);

  function openPhoto(id: string) {
    selectPhoto(id);
    setSection('develop');
  }

  return (
    <div className="flex flex-1 min-h-0">
      <div className="flex flex-1 flex-col min-w-0">
        <div className="flex items-center gap-3 border-b border-border bg-surface px-4 py-2.5">
          <div className="flex items-center gap-1.5 flex-1 max-w-xs rounded-sm border border-border bg-elevated px-2 py-1.5">
            <Search size={13} className="text-ink-muted" />
            <input
              className="flex-1 bg-transparent text-2xs text-ink-primary placeholder:text-ink-muted outline-none"
              placeholder="Search by filename"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <select
            className="rounded-sm border border-border bg-elevated px-2 py-1.5 text-2xs text-ink-primary outline-none"
            value={sortKey}
            onChange={(e) => setSort(e.target.value as LibrarySortKey)}
          >
            <option value="date">Date</option>
            <option value="filename">Filename</option>
            <option value="rating">Rating</option>
          </select>
          <button
            type="button"
            className={`flex h-7 w-7 items-center justify-center rounded-sm border ${
              filterFavoriteOnly ? 'border-accent text-accent bg-accent-wash' : 'border-border text-ink-secondary hover:text-ink-primary'
            }`}
            onClick={() => setFilterFavoriteOnly(!filterFavoriteOnly)}
          >
            <Heart size={13} fill={filterFavoriteOnly ? 'currentColor' : 'none'} />
          </button>
          <div className="flex rounded-sm border border-border overflow-hidden">
            <button
              type="button"
              className={`flex h-7 w-7 items-center justify-center ${
                viewMode === 'grid' ? 'bg-accent-wash text-accent' : 'text-ink-secondary hover:text-ink-primary'
              }`}
              onClick={() => setViewMode('grid')}
            >
              <Grid3x3 size={13} />
            </button>
            <button
              type="button"
              className={`flex h-7 w-7 items-center justify-center ${
                viewMode === 'large' ? 'bg-accent-wash text-accent' : 'text-ink-secondary hover:text-ink-primary'
              }`}
              onClick={() => setViewMode('large')}
            >
              <Rows size={13} />
            </button>
          </div>
          <button
            type="button"
            className="flex items-center gap-1.5 rounded-sm bg-accent px-3 py-1.5 text-2xs font-medium text-base hover:bg-accent-hover"
            onClick={() => inputRef.current?.click()}
          >
            <Upload size={12} /> Import
          </button>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={ACCEPTED_FILE_EXTENSIONS}
            className="hidden"
            onChange={(e) => e.target.files && importFiles(Array.from(e.target.files))}
          />
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {photos.length === 0 ? (
            <EmptyState icon={<ImageIcon size={28} strokeWidth={1.25} />} title="No photos match" description="Try clearing filters or search." />
          ) : (
            <div
              className={`grid gap-3 ${
                viewMode === 'grid' ? 'grid-cols-[repeat(auto-fill,minmax(180px,1fr))]' : 'grid-cols-[repeat(auto-fill,minmax(320px,1fr))]'
              }`}
            >
              {photos.map((photo) => (
                <PhotoCard
                  key={photo.id}
                  photo={photo}
                  selected={photo.id === selectedPhotoId}
                  onSelect={() => selectPhoto(photo.id)}
                  onOpen={() => openPhoto(photo.id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
      <CollectionsSidebar />
    </div>
  );
}
