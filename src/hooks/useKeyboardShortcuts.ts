import { useEffect } from 'react';
import { useEditStore } from '../state/editStore';
import { useHistoryStore } from '../state/historyStore';
import { useUIStore } from '../state/uiStore';

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable;
}

/** Mount once near the app root. Reads store state directly rather than via props/selectors, since this never re-renders anything itself. */
export function useKeyboardShortcuts() {
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (isTypingTarget(e.target)) return;
      const ui = useUIStore.getState();
      const edit = useEditStore.getState();
      const history = useHistoryStore.getState();
      const mod = e.metaKey || e.ctrlKey;

      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (!edit.photoId) return;
        const params = e.shiftKey ? history.redo(edit.photoId) : history.undo(edit.photoId);
        if (params) edit.applyFromHistory(params);
        return;
      }

      switch (e.key) {
        case 'r':
        case 'R':
          ui.setSection('crop');
          ui.setCropping(true);
          break;
        case 'g':
        case 'G':
          ui.setSection('develop');
          ui.setLocalTool('linear');
          break;
        case 'b':
        case 'B':
          ui.setSection('develop');
          ui.setLocalTool('brush');
          break;
        case 'd':
        case 'D':
          ui.setSection('develop');
          break;
        case 'l':
        case 'L':
          ui.setSection('library');
          break;
        case 'f':
        case 'F':
          ui.setFullscreen(!ui.isFullscreen);
          break;
        case '\\':
          ui.setBeforeAfterMode('holdCompare');
          break;
        case '0':
          ui.setZoom('fit');
          break;
        case '1':
          ui.setZoom(100);
          break;
        case ' ':
          if (!ui.isSpaceHeld) ui.setSpaceHeld(true);
          e.preventDefault();
          break;
        default:
          break;
      }
    }

    function handleKeyUp(e: KeyboardEvent) {
      if (isTypingTarget(e.target)) return;
      const ui = useUIStore.getState();
      if (e.key === '\\' && ui.beforeAfterMode === 'holdCompare') ui.setBeforeAfterMode('off');
      if (e.key === ' ') ui.setSpaceHeld(false);
    }

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);
}
