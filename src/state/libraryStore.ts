import { create } from 'zustand';
import type { ColorLabel, Collection, LibrarySortKey, LibraryViewMode, Photo } from '../types';
import { database } from '../db/database';
import { generateId } from '../utils/misc';
import { rawDecoder } from '../image-engine/raw';
import { detectFileType, isSupportedFile } from '../utils/fileType';
import { generateDemoImages } from '../utils/generateDemoImages';

interface ImportProgress {
  total: number;
  completed: number;
  errors: { filename: string; message: string }[];
}

interface LibraryState {
  photos: Photo[];
  collections: Collection[];
  selectedPhotoId: string | null;
  sortKey: LibrarySortKey;
  viewMode: LibraryViewMode;
  searchQuery: string;
  filterFavoriteOnly: boolean;
  filterCollectionId: string | null;
  importProgress: ImportProgress | null;
  hydrated: boolean;

  hydrate: () => Promise<void>;
  importFiles: (files: File[]) => Promise<void>;
  ensureDemoPhotos: () => Promise<void>;
  selectPhoto: (id: string | null) => void;
  deletePhoto: (id: string) => Promise<void>;
  setRating: (id: string, rating: Photo['rating']) => void;
  setColorLabel: (id: string, label: ColorLabel | null) => void;
  toggleFavorite: (id: string) => void;
  setSort: (key: LibrarySortKey) => void;
  setViewMode: (mode: LibraryViewMode) => void;
  setSearchQuery: (q: string) => void;
  setFilterFavoriteOnly: (v: boolean) => void;
  setFilterCollection: (id: string | null) => void;
  createCollection: (name: string) => Promise<string>;
  addToCollection: (photoId: string, collectionId: string) => void;
  removeFromCollection: (photoId: string, collectionId: string) => void;
  deleteCollection: (id: string) => Promise<void>;
  visiblePhotos: () => Photo[];
}

function sortPhotos(photos: Photo[], key: LibrarySortKey): Photo[] {
  const copy = [...photos];
  if (key === 'filename') return copy.sort((a, b) => a.filename.localeCompare(b.filename));
  if (key === 'rating') return copy.sort((a, b) => b.rating - a.rating || b.importedAt - a.importedAt);
  return copy.sort((a, b) => b.importedAt - a.importedAt);
}

export const useLibraryStore = create<LibraryState>((set, get) => ({
  photos: [],
  collections: [],
  selectedPhotoId: null,
  sortKey: 'date',
  viewMode: 'grid',
  searchQuery: '',
  filterFavoriteOnly: false,
  filterCollectionId: null,
  importProgress: null,
  hydrated: false,

  hydrate: async () => {
    const [photos, collections] = await Promise.all([database.getAllPhotos(), database.getAllCollections()]);
    set({ photos, collections });
    if (photos.length === 0) await get().ensureDemoPhotos();
    set({ hydrated: true });
  },

  ensureDemoPhotos: async () => {
    if (get().photos.length > 0) return;
    const demos = await generateDemoImages();
    const files = demos.map((d) => new File([d.blob], d.filename, { type: 'image/jpeg' }));
    await get().importFiles(files);
    const demoNames = new Set(demos.map((d) => d.filename));
    set((state) => ({ photos: state.photos.map((p) => (demoNames.has(p.filename) ? { ...p, isDemo: true } : p)) }));
    for (const p of get().photos) {
      if (p.isDemo) await database.putPhoto(p);
    }
  },

  importFiles: async (files) => {
    const supported = files.filter(isSupportedFile);
    set({ importProgress: { total: supported.length, completed: 0, errors: [] } });

    for (const file of supported) {
      try {
        const fileType = detectFileType(file);
        let bitmap: ImageBitmap;
        let width: number;
        let height: number;
        let isRawPreview = false;
        let rawPreviewIsFullSize = false;
        let rawFormat: string | undefined;
        let metadata: Photo['metadata'] = {};

        if (fileType === 'raw') {
          const decoded = await rawDecoder.decode(file);
          bitmap = decoded.bitmap;
          width = decoded.width;
          height = decoded.height;
          isRawPreview = true;
          rawPreviewIsFullSize = decoded.isFullSizePreview;
          rawFormat = decoded.format;
          metadata = decoded.metadata;
        } else {
          bitmap = await createImageBitmap(file);
          width = bitmap.width;
          height = bitmap.height;
        }
        bitmap.close();

        const id = generateId('photo');
        const photo: Photo = {
          id,
          filename: file.name,
          fileType,
          mimeType: file.type || 'image/jpeg',
          width,
          height,
          importedAt: Date.now(),
          sizeBytes: file.size,
          rating: 0,
          colorLabel: null,
          favorite: false,
          collectionIds: [],
          isRawPreview,
          rawPreviewIsFullSize,
          metadata: { ...metadata, rawFormat },
        };

        await database.putPhoto(photo);
        await database.putPhotoBlob(id, file);
        set((state) => ({
          photos: [...state.photos, photo],
          importProgress: state.importProgress
            ? { ...state.importProgress, completed: state.importProgress.completed + 1 }
            : null,
        }));
      } catch (err) {
        set((state) => ({
          importProgress: state.importProgress
            ? {
                ...state.importProgress,
                completed: state.importProgress.completed + 1,
                errors: [...state.importProgress.errors, { filename: file.name, message: (err as Error).message }],
              }
            : null,
        }));
      }
    }
  },

  selectPhoto: (id) => set({ selectedPhotoId: id }),

  deletePhoto: async (id) => {
    await database.deletePhoto(id);
    set((state) => ({
      photos: state.photos.filter((p) => p.id !== id),
      selectedPhotoId: state.selectedPhotoId === id ? null : state.selectedPhotoId,
    }));
  },

  setRating: (id, rating) => {
    set((state) => ({ photos: state.photos.map((p) => (p.id === id ? { ...p, rating } : p)) }));
    const photo = get().photos.find((p) => p.id === id);
    if (photo) database.putPhoto(photo);
  },

  setColorLabel: (id, colorLabel) => {
    set((state) => ({ photos: state.photos.map((p) => (p.id === id ? { ...p, colorLabel } : p)) }));
    const photo = get().photos.find((p) => p.id === id);
    if (photo) database.putPhoto(photo);
  },

  toggleFavorite: (id) => {
    set((state) => ({ photos: state.photos.map((p) => (p.id === id ? { ...p, favorite: !p.favorite } : p)) }));
    const photo = get().photos.find((p) => p.id === id);
    if (photo) database.putPhoto(photo);
  },

  setSort: (sortKey) => set({ sortKey }),
  setViewMode: (viewMode) => set({ viewMode }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setFilterFavoriteOnly: (filterFavoriteOnly) => set({ filterFavoriteOnly }),
  setFilterCollection: (filterCollectionId) => set({ filterCollectionId }),

  createCollection: async (name) => {
    const collection: Collection = { id: generateId('coll'), name, createdAt: Date.now(), photoIds: [] };
    await database.putCollection(collection);
    set((state) => ({ collections: [...state.collections, collection] }));
    return collection.id;
  },

  addToCollection: (photoId, collectionId) => {
    set((state) => ({
      photos: state.photos.map((p) =>
        p.id === photoId ? { ...p, collectionIds: [...new Set([...p.collectionIds, collectionId])] } : p
      ),
      collections: state.collections.map((c) =>
        c.id === collectionId ? { ...c, photoIds: [...new Set([...c.photoIds, photoId])] } : c
      ),
    }));
    const { photos, collections } = get();
    const photo = photos.find((p) => p.id === photoId);
    const collection = collections.find((c) => c.id === collectionId);
    if (photo) database.putPhoto(photo);
    if (collection) database.putCollection(collection);
  },

  removeFromCollection: (photoId, collectionId) => {
    set((state) => ({
      photos: state.photos.map((p) =>
        p.id === photoId ? { ...p, collectionIds: p.collectionIds.filter((c) => c !== collectionId) } : p
      ),
      collections: state.collections.map((c) =>
        c.id === collectionId ? { ...c, photoIds: c.photoIds.filter((id) => id !== photoId) } : c
      ),
    }));
    const { photos, collections } = get();
    const photo = photos.find((p) => p.id === photoId);
    const collection = collections.find((c) => c.id === collectionId);
    if (photo) database.putPhoto(photo);
    if (collection) database.putCollection(collection);
  },

  deleteCollection: async (id) => {
    await database.deleteCollection(id);
    set((state) => ({
      collections: state.collections.filter((c) => c.id !== id),
      photos: state.photos.map((p) => ({ ...p, collectionIds: p.collectionIds.filter((c) => c !== id) })),
      filterCollectionId: state.filterCollectionId === id ? null : state.filterCollectionId,
    }));
  },

  visiblePhotos: () => {
    const { photos, sortKey, searchQuery, filterFavoriteOnly, filterCollectionId } = get();
    let list = photos;
    if (filterFavoriteOnly) list = list.filter((p) => p.favorite);
    if (filterCollectionId) list = list.filter((p) => p.collectionIds.includes(filterCollectionId));
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter((p) => p.filename.toLowerCase().includes(q));
    }
    return sortPhotos(list, sortKey);
  },
}));
