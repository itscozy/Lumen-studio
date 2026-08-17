import { useEffect, useRef, useState, useCallback } from 'react';
import { GLRenderer } from '../image-engine/pipeline/GLRenderer';
import type { EditParams } from '../types';

/**
 * Owns a GLRenderer instance tied to a <canvas>. Call `requestRender(params, w, h)`
 * to schedule a render — calls are coalesced onto requestAnimationFrame so rapid
 * slider drags never queue up more than one render per frame (this, plus the
 * capped working resolution inside GLRenderer, is what satisfies the spec's
 * "preview resolution while dragging / responsive UI" requirement without
 * needing a separate low-res/high-res render path).
 */
export function useGLRenderer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<GLRenderer | null>(null);
  const rafRef = useRef<number | null>(null);
  const pendingRef = useRef<{ params: EditParams; w: number; h: number } | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [renderVersion, setRenderVersion] = useState(0);

  useEffect(() => {
    if (!canvasRef.current) return;
    let renderer: GLRenderer | null = null;
    try {
      renderer = new GLRenderer(canvasRef.current);
      rendererRef.current = renderer;
      setIsReady(true);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
    return () => {
      renderer?.dispose();
      rendererRef.current = null;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const requestRender = useCallback((params: EditParams, w: number, h: number) => {
    pendingRef.current = { params, w, h };
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const pending = pendingRef.current;
      if (pending && rendererRef.current && pending.w > 0 && pending.h > 0) {
        try {
          rendererRef.current.render(pending.params, pending.w, pending.h);
          setRenderVersion((v) => v + 1);
        } catch (err) {
          setError((err as Error).message);
        }
      }
    });
  }, []);

  return { canvasRef, renderer: rendererRef.current, isReady, error, requestRender, renderVersion };
}
