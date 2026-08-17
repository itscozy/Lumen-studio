import { useEffect } from 'react';
import { X, AlertCircle, Info } from 'lucide-react';
import { useLibraryStore } from './state/libraryStore';
import { usePresetStore } from './state/presetStore';
import { useUIStore } from './state/uiStore';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { AppShell } from './components/Shell/AppShell';
import { ImportScreen } from './components/Import/ImportScreen';
import { LibraryView } from './components/Library/LibraryView';
import { DevelopView } from './components/Develop/DevelopView';
import { ExportDialog } from './components/Export/ExportDialog';

function ToastStack() {
  const toasts = useUIStore((s) => s.toasts);
  const dismissToast = useUIStore((s) => s.dismissToast);
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 max-w-sm">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="flex items-start gap-2 rounded-sm border border-border-strong bg-surface px-3 py-2.5 text-2xs text-ink-primary shadow-pop"
        >
          {toast.tone === 'error' ? (
            <AlertCircle size={13} className="text-danger shrink-0 mt-0.5" />
          ) : (
            <Info size={13} className="text-accent shrink-0 mt-0.5" />
          )}
          <span className="flex-1">{toast.message}</span>
          <button type="button" onClick={() => dismissToast(toast.id)} className="text-ink-muted hover:text-ink-primary">
            <X size={12} />
          </button>
        </div>
      ))}
    </div>
  );
}

export default function App() {
  const hydrated = useLibraryStore((s) => s.hydrated);
  const hydrateLibrary = useLibraryStore((s) => s.hydrate);
  const photoCount = useLibraryStore((s) => s.photos.length);
  const hydratePresets = usePresetStore((s) => s.hydrate);
  const activeSection = useUIStore((s) => s.activeSection);

  useKeyboardShortcuts();

  useEffect(() => {
    hydrateLibrary();
    hydratePresets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!hydrated) {
    return <div className="flex h-full items-center justify-center bg-base text-2xs text-ink-muted">Loading Lumen Studio…</div>;
  }

  if (photoCount === 0) {
    return (
      <>
        <ImportScreen />
        <ToastStack />
      </>
    );
  }

  return (
    <>
      <AppShell>{activeSection === 'library' || activeSection === 'collections' ? <LibraryView /> : <DevelopView />}</AppShell>
      <ExportDialog />
      <ToastStack />
    </>
  );
}
