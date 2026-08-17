export type SourceFileType = 'jpeg' | 'png' | 'webp' | 'tiff' | 'raw' | 'unknown';

export type ColorLabel = 'red' | 'yellow' | 'green' | 'blue' | 'purple';

export interface PhotoMetadata {
  make?: string;
  model?: string;
  lens?: string;
  iso?: number;
  aperture?: number;
  shutterSpeed?: string;
  focalLength?: string;
  dateTaken?: string;
  whiteBalance?: string;
  rawFormat?: string; // e.g. "CR2", "NEF" — only set when fileType === 'raw'
}

export interface Photo {
  id: string;
  filename: string;
  fileType: SourceFileType;
  mimeType: string;
  width: number;
  height: number;
  importedAt: number;
  sizeBytes: number;
  rating: 0 | 1 | 2 | 3 | 4 | 5;
  colorLabel: ColorLabel | null;
  favorite: boolean;
  collectionIds: string[];
  isDemo?: boolean;
  /** True when the working image is a preview extracted from a RAW container rather than a directly-decoded image. */
  isRawPreview?: boolean;
  /** Heuristic: whether the extracted RAW preview looks large enough to be a genuine editing-quality preview. */
  rawPreviewIsFullSize?: boolean;
  metadata: PhotoMetadata;
}

export interface Collection {
  id: string;
  name: string;
  createdAt: number;
  photoIds: string[];
}

export type LibrarySortKey = 'filename' | 'date' | 'rating';
export type LibraryViewMode = 'grid' | 'large';
