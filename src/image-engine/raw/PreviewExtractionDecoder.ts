import exifr from 'exifr';
import type { RawDecoder, RawDecodeResult, RawMetadata } from './RawDecoder';
import { RawDecodeError } from './RawDecoder';

// TIFF-based RAW containers. CR2 is the primary target here; the others ride
// along for free since they use the same embedded-preview mechanism.
const RAW_EXTENSIONS: Record<string, string> = {
  cr2: 'CR2',
  cr3: 'CR3',
  nef: 'NEF',
  nrw: 'NRW',
  arw: 'ARW',
  srf: 'SRF',
  sr2: 'SR2',
  orf: 'ORF',
  raf: 'RAF',
  rw2: 'RW2',
  dng: 'DNG',
  pef: 'PEF',
  srw: 'SRW',
};

const FULL_PREVIEW_THRESHOLD = 1000; // px on the long edge

function extensionOf(filename: string): string {
  return filename.split('.').pop()?.toLowerCase() ?? '';
}

/** CR2 (and TIFF-based RAW generally) starts with a standard TIFF header: 'II*\0' or 'MM\0*'. */
async function looksLikeTiff(file: File): Promise<boolean> {
  const header = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  const little = header[0] === 0x49 && header[1] === 0x49 && header[2] === 0x2a && header[3] === 0x00;
  const big = header[0] === 0x4d && header[1] === 0x4d && header[2] === 0x00 && header[3] === 0x2a;
  return little || big;
}

function formatShutterSpeed(exposureTime?: number): string | undefined {
  if (!exposureTime) return undefined;
  return exposureTime >= 1 ? `${exposureTime}s` : `1/${Math.round(1 / exposureTime)}s`;
}

function toMetadata(tags: Record<string, unknown> | undefined): RawMetadata {
  if (!tags) return {};
  const dateTaken = tags.DateTimeOriginal;
  return {
    make: typeof tags.Make === 'string' ? tags.Make.trim() : undefined,
    model: typeof tags.Model === 'string' ? tags.Model.trim() : undefined,
    lens: typeof tags.LensModel === 'string' ? tags.LensModel : undefined,
    iso: typeof tags.ISO === 'number' ? tags.ISO : undefined,
    aperture: typeof tags.FNumber === 'number' ? tags.FNumber : undefined,
    shutterSpeed: formatShutterSpeed(typeof tags.ExposureTime === 'number' ? tags.ExposureTime : undefined),
    focalLength: typeof tags.FocalLength === 'number' ? `${Math.round(tags.FocalLength)}mm` : undefined,
    dateTaken: dateTaken instanceof Date ? dateTaken.toISOString() : undefined,
    whiteBalance: typeof tags.WhiteBalance === 'string' ? tags.WhiteBalance : undefined,
  };
}

/**
 * Decodes CR2 and other TIFF-based RAW files by extracting the JPEG preview
 * the camera itself embedded in the file, plus EXIF metadata — both via
 * `exifr`, a mature pure-JS library with explicit RAW-format support.
 *
 * This is deliberately NOT sensor demosaicing. Every RAW file's embedded
 * preview is a real, camera-rendered JPEG of the actual shot — this is the
 * same mechanism OS-level thumbnailers and most photo browsers use for fast
 * RAW previews — but it is not the full-resolution sensor data, and it can't
 * be pushed as hard editorially (highlight recovery in particular will be
 * more limited than working from the raw sensor values). We surface that
 * honestly via `isFullSizePreview` and the Photo.isRawPreview flag rather
 * than quietly presenting a JPEG conversion as if it were the full RAW.
 */
export class PreviewExtractionDecoder implements RawDecoder {
  readonly name = 'PreviewExtractionDecoder';

  async canDecode(file: File): Promise<boolean> {
    const ext = extensionOf(file.name);
    if (!(ext in RAW_EXTENSIONS)) return false;
    return looksLikeTiff(file);
  }

  async decode(file: File): Promise<RawDecodeResult> {
    const ext = extensionOf(file.name);
    const format = RAW_EXTENSIONS[ext] ?? ext.toUpperCase();

    if (!(await looksLikeTiff(file))) {
      throw new RawDecodeError(
        `"${file.name}" has a .${ext} extension but its header doesn't match a TIFF-based RAW file, so Lumen Studio won't guess at it.`
      );
    }

    let thumbBytes: Uint8Array | undefined;
    let tags: Record<string, unknown> | undefined;
    try {
      const [thumb, parsedTags] = await Promise.all([
        exifr.thumbnail(file).catch(() => undefined),
        exifr.parse(file, true).catch(() => undefined),
      ]);
      thumbBytes = thumb;
      tags = parsedTags as Record<string, unknown> | undefined;
    } catch {
      // Falls through to the check below, which throws a descriptive error.
    }

    if (!thumbBytes || thumbBytes.length === 0) {
      throw new RawDecodeError(
        `Couldn't find an embedded preview inside "${file.name}". Lumen Studio reads the JPEG preview ${format} files carry rather than decoding sensor data directly, and this file doesn't appear to expose one.`
      );
    }

    const blob = new Blob([new Uint8Array(thumbBytes)], { type: 'image/jpeg' });
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(blob);
    } catch {
      throw new RawDecodeError(`The embedded preview inside "${file.name}" couldn't be decoded as a JPEG.`);
    }

    return {
      bitmap,
      width: bitmap.width,
      height: bitmap.height,
      isFullSizePreview: Math.max(bitmap.width, bitmap.height) >= FULL_PREVIEW_THRESHOLD,
      format,
      metadata: toMetadata(tags),
    };
  }
}

export function isRawFilename(filename: string): boolean {
  return extensionOf(filename) in RAW_EXTENSIONS;
}
