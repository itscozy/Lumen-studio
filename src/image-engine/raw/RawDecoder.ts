export interface RawMetadata {
  make?: string;
  model?: string;
  lens?: string;
  iso?: number;
  aperture?: number;
  shutterSpeed?: string;
  focalLength?: string;
  dateTaken?: string;
  whiteBalance?: string;
}

export interface RawDecodeResult {
  bitmap: ImageBitmap;
  width: number;
  height: number;
  /** Heuristic: true when the extracted preview is large enough to be a genuine editing-quality image. */
  isFullSizePreview: boolean;
  format: string; // e.g. "CR2"
  metadata: RawMetadata;
}

/**
 * A RawDecoder turns a RAW camera file into something the develop pipeline
 * can edit. This build ships one implementation — PreviewExtractionDecoder —
 * which reads the JPEG preview embedded in the RAW container rather than
 * demosaicing sensor data (see that file's docstring for why). A future
 * decoder — e.g. a WASM build of LibRaw doing true sensor demosaicing — can
 * implement this exact interface and be swapped in without touching the
 * Import screen, the Photo type, or GLRenderer: none of them know or care
 * how the bitmap was produced, only that they get one back.
 */
export interface RawDecoder {
  readonly name: string;
  canDecode(file: File): Promise<boolean>;
  decode(file: File): Promise<RawDecodeResult>;
}

export class RawDecodeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RawDecodeError';
  }
}
