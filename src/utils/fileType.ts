import { isRawFilename } from '../image-engine/raw';
import type { SourceFileType } from '../types';

const MIME_MAP: Record<string, SourceFileType> = {
  'image/jpeg': 'jpeg',
  'image/jpg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/tiff': 'tiff',
};

export function detectFileType(file: File): SourceFileType {
  if (isRawFilename(file.name)) return 'raw';
  if (MIME_MAP[file.type]) return MIME_MAP[file.type];
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg') return 'jpeg';
  if (ext === 'png') return 'png';
  if (ext === 'webp') return 'webp';
  if (ext === 'tif' || ext === 'tiff') return 'tiff';
  return 'unknown';
}

export function isSupportedFile(file: File): boolean {
  return detectFileType(file) !== 'unknown';
}

export const ACCEPTED_FILE_EXTENSIONS =
  '.jpg,.jpeg,.png,.webp,.tif,.tiff,.cr2,.cr3,.nef,.nrw,.arw,.srf,.sr2,.orf,.raf,.rw2,.dng,.pef,.srw';
