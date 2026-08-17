export * from './RawDecoder';
export * from './PreviewExtractionDecoder';

import { PreviewExtractionDecoder } from './PreviewExtractionDecoder';

/** Singleton RAW decoder used throughout the app (see RawDecoder.ts for why this is an interface). */
export const rawDecoder = new PreviewExtractionDecoder();
