import { useEffect, useRef, useState, useCallback } from 'react';
import { useGLRenderer } from '../../hooks/useGLRenderer';
import { useEditStore } from '../../state/editStore';
import { useLibraryStore } from '../../state/libraryStore';
import { useUIStore, type ZoomLevel } from '../../state/uiStore';
import { useRendererStore } from '../../state/rendererStore';
import { database } from '../../db/database';
import { rawDecoder } from '../../image-engine/raw';
import { createDefaultEditParams } from '../../image-engine/adjustments/defaults';
import type { EditParams, Photo } from '../../types';
import { CropOverlay } from '../Crop/CropOverlay';
import { GradientTool } from '../LocalAdjust/GradientTool';
import { BrushTool } from '../LocalAdjust/BrushTool';

function computeWrapperSize(
  containerW: number,
  containerH: number,
  contentW: number,
  contentH: number,
  zoom: ZoomLevel
): { width: number; height: number } {
  const aspect = contentW / Math.max(1, contentH);
  if (zoom === 'fit' || containerW === 0 || containerH === 0) {
    const containerAspect = containerW / Math.max(1, containerH);
    if (aspect > containerAspect) return { width: containerW, height: containerW / aspect };
    return { width: containerH * aspect, height: containerH };
  }
  const scale = zoom / 100;
  return { width: contentW * scale, height: contentH * scale };
}

interface CanvasProps {
  interactive?: boolean;
  paramsOverride?: EditParams;
  photoOverride?: Photo;
}

export function Canvas({ interactive = true, paramsOverride, photoOverride }: CanvasProps) {
  const selectedPhotoId = useLibraryStore((s) => s.selectedPhotoId);
  const storePhoto = useLibraryStore((s) => s.photos.find((p) => p.id === selectedPhotoId));
  const photo = photoOverride ?? storePhoto;
  const liveParams = useEditStore((s) => s.params);
  const beforeAfterMode = interactive ? useUIStore((s) => s.beforeAfterMode) : 'off';
  const holdingCompare = interactive && beforeAfterMode === 'holdCompare';
  const params = paramsOverride ?? (holdingCompare ? { ...createDefaultEditParams(), crop: liveParams.crop } : liveParams);
  const cropping = useUIStore((s) => s.isCropping);
  const isCropping = interactive && cropping;
  const zoom = useUIStore((s) => s.zoom);
  const localTool = useUIStore((s) => s.activeLocalTool);
  const activeLocalTool = interactive ? localTool : 'none';
  const isSpaceHeld = useUIStore((s) => s.isSpaceHeld);
  const pushToast = useUIStore((s) => s.pushToast);

  const { canvasRef, renderer, requestRender, isReady, error, renderVersion } = useGLRenderer();
  const setSharedRenderer = useRendererStore((s) => s.setRenderer);
  const bumpSharedVersion = useRendererStore((s) => s.bumpVersion);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const [sourceLoaded, setSourceLoaded] = useState(false);
  const panState = useRef<{ x: number; y: number; scrollLeft: number; scrollTop: number } | null>(null);
  const [isPanning, setIsPanning] = useState(false);

  useEffect(() => {
    if (error) pushToast(error, 'error');
  }, [error, pushToast]);

  useEffect(() => {
    if (!interactive) return;
    setSharedRenderer(renderer);
    return () => setSharedRenderer(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactive, renderer]);

  useEffect(() => {
    if (interactive) bumpSharedVersion();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [renderVersion, interactive]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setContainerSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!photo || !renderer) return;
    let cancelled = false;
    setSourceLoaded(false);
    (async () => {
      try {
        const blob = await database.getPhotoBlob(photo.id);
        if (!blob || cancelled) return;
        let bitmap: ImageBitmap;
        if (photo.fileType === 'raw') {
          const file = new File([blob], photo.filename, { type: blob.type });
          const decoded = await rawDecoder.decode(file);
          bitmap = decoded.bitmap;
        } else {
          bitmap = await createImageBitmap(blob);
        }
        if (cancelled) return;
        await renderer.setSourceImage(bitmap);
        bitmap.close();
        if (!cancelled) setSourceLoaded(true);
      } catch (err) {
        if (!cancelled) pushToast(`Couldn't load "${photo.filename}": ${(err as Error).message}`, 'error');
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photo?.id, renderer]);

  const contentWidth = photo ? (isCropping ? photo.width : Math.max(1, photo.width * params.crop.width)) : 0;
  const contentHeight = photo ? (isCropping ? photo.height : Math.max(1, photo.height * params.crop.height)) : 0;
  const wrapperSize = computeWrapperSize(containerSize.width, containerSize.height, contentWidth, contentHeight, zoom);

  useEffect(() => {
    if (!sourceLoaded || !photo || wrapperSize.width === 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(wrapperSize.width * dpr));
    const h = Math.max(1, Math.round(wrapperSize.height * dpr));
    const effectiveParams: EditParams = isCropping
      ? { ...params, crop: { ...params.crop, x: 0, y: 0, width: 1, height: 1 } }
      : params;
    requestRender(effectiveParams, w, h);
  }, [sourceLoaded, photo, params, wrapperSize.width, wrapperSize.height, isCropping, requestRender]);

  const canPan = interactive && !isCropping && activeLocalTool === 'none';

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!canPan || !scrollRef.current) return;
      (e.target as Element).setPointerCapture(e.pointerId);
      panState.current = { x: e.clientX, y: e.clientY, scrollLeft: scrollRef.current.scrollLeft, scrollTop: scrollRef.current.scrollTop };
      setIsPanning(true);
    },
    [canPan]
  );

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!panState.current || !scrollRef.current) return;
    const dx = e.clientX - panState.current.x;
    const dy = e.clientY - panState.current.y;
    scrollRef.current.scrollLeft = panState.current.scrollLeft - dx;
    scrollRef.current.scrollTop = panState.current.scrollTop - dy;
  }, []);

  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    panState.current = null;
    setIsPanning(false);
    (e.target as Element).releasePointerCapture?.(e.pointerId);
  }, []);

  if (!photo) return null;

  return (
    <div
      ref={scrollRef}
      className={`relative flex h-full w-full flex-1 items-center justify-center overflow-auto bg-inset ${
        canPan ? (isPanning ? 'cursor-grabbing' : isSpaceHeld ? 'cursor-grab' : 'cursor-default') : ''
      }`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onDoubleClick={() => interactive && useUIStore.getState().setZoom('fit')}
    >
      <div
        className="relative shrink-0 bg-checker shadow-panel"
        style={{ width: wrapperSize.width || undefined, height: wrapperSize.height || undefined }}
      >
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
        {!isReady && !error && (
          <div className="absolute inset-0 flex items-center justify-center text-2xs text-ink-muted">Starting renderer…</div>
        )}
        {interactive && isCropping && <CropOverlay photo={photo} />}
        {interactive && !isCropping && activeLocalTool === 'brush' && renderer && <BrushTool photo={photo} renderer={renderer} />}
        {interactive && !isCropping && (activeLocalTool === 'linear' || activeLocalTool === 'radial') && (
          <GradientTool photo={photo} tool={activeLocalTool} />
        )}
      </div>
    </div>
  );
}
