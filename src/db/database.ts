import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Photo, Preset, Collection, EditParams, HistoryEntry } from '../types';

interface LumenDB extends DBSchema {
  photos: { key: string; value: Photo; indexes: { byImportedAt: number } };
  photoBlobs: { key: string; value: { id: string; blob: Blob } };
  edits: { key: string; value: { photoId: string; params: EditParams } };
  history: { key: string; value: { photoId: string; entries: HistoryEntry[] } };
  presets: { key: string; value: Preset };
  collections: { key: string; value: Collection };
}

const DB_NAME = 'lumen-studio';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<LumenDB>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<LumenDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const photos = db.createObjectStore('photos', { keyPath: 'id' });
        photos.createIndex('byImportedAt', 'importedAt');
        db.createObjectStore('photoBlobs', { keyPath: 'id' });
        db.createObjectStore('edits', { keyPath: 'photoId' });
        db.createObjectStore('history', { keyPath: 'photoId' });
        db.createObjectStore('presets', { keyPath: 'id' });
        db.createObjectStore('collections', { keyPath: 'id' });
      },
    });
  }
  return dbPromise;
}

/** Thin persistence layer. Everything here survives a refresh — see App.tsx for the hydration-on-load call. */
export const database = {
  async getAllPhotos(): Promise<Photo[]> {
    return (await getDb()).getAll('photos');
  },
  async putPhoto(photo: Photo): Promise<void> {
    await (await getDb()).put('photos', photo);
  },
  async deletePhoto(id: string): Promise<void> {
    const db = await getDb();
    await Promise.all([db.delete('photos', id), db.delete('photoBlobs', id), db.delete('edits', id), db.delete('history', id)]);
  },
  async putPhotoBlob(id: string, blob: Blob): Promise<void> {
    await (await getDb()).put('photoBlobs', { id, blob });
  },
  async getPhotoBlob(id: string): Promise<Blob | undefined> {
    return (await (await getDb()).get('photoBlobs', id))?.blob;
  },
  async getEdit(photoId: string): Promise<EditParams | undefined> {
    return (await (await getDb()).get('edits', photoId))?.params;
  },
  async putEdit(photoId: string, params: EditParams): Promise<void> {
    await (await getDb()).put('edits', { photoId, params });
  },
  async getHistory(photoId: string): Promise<HistoryEntry[]> {
    return (await (await getDb()).get('history', photoId))?.entries ?? [];
  },
  async putHistory(photoId: string, entries: HistoryEntry[]): Promise<void> {
    await (await getDb()).put('history', { photoId, entries });
  },
  async getAllPresets(): Promise<Preset[]> {
    return (await getDb()).getAll('presets');
  },
  async putPreset(preset: Preset): Promise<void> {
    await (await getDb()).put('presets', preset);
  },
  async deletePreset(id: string): Promise<void> {
    await (await getDb()).delete('presets', id);
  },
  async getAllCollections(): Promise<Collection[]> {
    return (await getDb()).getAll('collections');
  },
  async putCollection(collection: Collection): Promise<void> {
    await (await getDb()).put('collections', collection);
  },
  async deleteCollection(id: string): Promise<void> {
    await (await getDb()).delete('collections', id);
  },
};
