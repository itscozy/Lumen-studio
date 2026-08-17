import { useState } from 'react';
import { X, Download } from 'lucide-react';
import { useUIStore } from '../../state/uiStore';
import { useEditStore } from '../../state/editStore';
import { useLibraryStore } from '../../state/libraryStore';
import { useRendererStore } from '../../state/rendererStore';
import { database } from '../../db/database';
import { rawDecoder } from '../../image-engine/raw';
import { downloadBlob, formatBytes } from '../../utils/misc';
import { Button } from '../common';

type Format = 'jpeg' | 'png' | 'webp';
type ResolutionMode = 'original' | '75' | '50' | 'custom';

export function ExportDialog() {
  const isOpen = useUIStore((s) => s.isExportDialogOpen);
  const setOpen = useUIStore((s) => s.setExportDialogOpen);
  const pushToast = useUIStore((s) => s.pushToast);
  const photoId = useLibraryStore((s) => s.selectedPhotoId);
  const photo = useLibraryStore((s) => s.photos.find((p) => p.id === photoId));
  const params = useEditStore((s) => s.params);
  const renderer = useRendererStore((s) => s.renderer);

  const [format, setFormat] = useState<Format>('jpeg');
  const [quality, setQuality] = useState(90);
  const [resolutionMode, setResolutionMode] = useState<ResolutionMode>('original');
  const [customWidth, setCustomWidth] = useState(2000);
  const [customHeight, setCustomHeight] = useState(1333);
  const [filename, setFilename] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  if (!isOpen || !photo) return null;

  const croppedWidth = Math.round(photo.width * params.crop.width);
  const croppedHeight = Math.round(photo.height * params.crop.height);
  const scale = resolutionMode === '75' ? 0.75 : resolutionMode === '50' ? 0.5 : 1;
  const targetWidth = resolutionMode === 'custom' ? customWidth : Math.round(croppedWidth * scale);
  const targetHeight = resolutionMode === 'custom' ? customHeight : Math.round(croppedHeight * scale);
  const bytesPerPixel = format === 'png' ? 1.2 : (quality / 100) * 0.5 + 0.15;
  const estimatedBytes = targetWidth * targetHeight * bytesPerPixel;

  const baseName = photo.filename.replace(/\.[^/.]+$/, '');
  const effectiveFilename = `${filename.trim() || `${baseName}-edited`}.${format === 'jpeg' ? 'jpg' : format}`;

  async function handleExport() {
    if (!renderer) {
      pushToast('Renderer is not ready yet.', 'error');
      return;
    }
    setIsExporting(true);
    try {
      const blob = await database.getPhotoBlob(photo!.id);
      if (!blob) throw new Error('Original file is missing from local storage.');
      let bitmap: ImageBitmap;
      if (photo!.fileType === 'raw') {
        const file = new File([blob], photo!.filename, { type: blob.type });
        const decoded = await rawDecoder.decode(file);
        bitmap = decoded.bitmap;
      } else {
        bitmap = await createImageBitmap(blob);
      }
      // exportImage crops internally, so we hand it the full-frame equivalent of the requested output.
      const fullWidth = Math.round(targetWidth / Math.max(params.crop.width, 0.001));
      const fullHeight = Math.round(targetHeight / Math.max(params.crop.height, 0.001));
      const outputBlob = await renderer.exportImage(params, bitmap, {
        format,
        quality: quality / 100,
        width: fullWidth,
        height: fullHeight,
      });
      bitmap.close();
      downloadBlob(outputBlob, effectiveFilename);
      setOpen(false);
    } catch (err) {
      pushToast(`Export failed: ${(err as Error).message}`, 'error');
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay" onClick={() => !isExporting && setOpen(false)}>
      <div className="w-[420px] rounded-md border border-border-strong bg-surface shadow-pop" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
          <span className="text-2xs font-semibold uppercase tracking-wide text-ink-primary">Export</span>
          <button type="button" onClick={() => setOpen(false)} className="text-ink-muted hover:text-ink-primary">
            <X size={15} />
          </button>
        </div>
        <div className="flex flex-col gap-4 p-4">
          <div>
            <p className="mb-1.5 text-2xs text-ink-secondary">Format</p>
            <div className="flex gap-1.5">
              {(['jpeg', 'png', 'webp'] as Format[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFormat(f)}
                  className={`flex-1 rounded-sm border py-1.5 text-2xs uppercase ${
                    format === f ? 'border-accent bg-accent-wash text-accent' : 'border-border text-ink-secondary'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
          {format !== 'png' && (
            <div>
              <div className="mb-1.5 flex items-center justify-between text-2xs text-ink-secondary">
                <span>Quality</span>
                <span className="font-mono">{quality}</span>
              </div>
              <input
                type="range"
                min={1}
                max={100}
                value={quality}
                className="slider-track"
                style={{ '--fill': `${quality}%` } as React.CSSProperties}
                onChange={(e) => setQuality(parseInt(e.target.value, 10))}
              />
            </div>
          )}
          <div>
            <p className="mb-1.5 text-2xs text-ink-secondary">Resolution</p>
            <div className="flex gap-1.5 mb-1.5">
              {(
                [
                  ['original', 'Original'],
                  ['75', '75%'],
                  ['50', '50%'],
                  ['custom', 'Custom'],
                ] as [ResolutionMode, string][]
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setResolutionMode(mode)}
                  className={`flex-1 rounded-sm border py-1.5 text-2xs ${
                    resolutionMode === mode ? 'border-accent bg-accent-wash text-accent' : 'border-border text-ink-secondary'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {resolutionMode === 'custom' ? (
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  value={customWidth}
                  onChange={(e) => setCustomWidth(parseInt(e.target.value, 10) || 1)}
                  className="w-full rounded-sm border border-border bg-elevated px-2 py-1 text-2xs font-mono text-ink-primary outline-none"
                />
                <span className="text-ink-muted">×</span>
                <input
                  type="number"
                  value={customHeight}
                  onChange={(e) => setCustomHeight(parseInt(e.target.value, 10) || 1)}
                  className="w-full rounded-sm border border-border bg-elevated px-2 py-1 text-2xs font-mono text-ink-primary outline-none"
                />
              </div>
            ) : (
              <p className="font-mono text-2xs text-ink-muted">
                {targetWidth} × {targetHeight}px
              </p>
            )}
          </div>
          <div>
            <p className="mb-1.5 text-2xs text-ink-secondary">Metadata</p>
            <label className="flex items-center gap-2 text-2xs text-ink-muted">
              <input type="checkbox" checked disabled readOnly /> Strip metadata (EXIF preservation isn't implemented in this build)
            </label>
          </div>
          <div>
            <p className="mb-1.5 text-2xs text-ink-secondary">Filename</p>
            <input
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              placeholder={`${baseName}-edited`}
              className="w-full rounded-sm border border-border bg-elevated px-2 py-1.5 text-2xs text-ink-primary outline-none"
            />
          </div>
          <p className="text-2xs text-ink-muted">Estimated size: ~{formatBytes(estimatedBytes)}</p>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-border-subtle px-4 py-3">
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleExport} disabled={isExporting}>
            <Download size={12} /> {isExporting ? 'Rendering…' : 'Export'}
          </Button>
        </div>
      </div>
    </div>
  );
}
