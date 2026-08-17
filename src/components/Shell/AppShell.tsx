import { Image, SlidersHorizontal, Crop, Sparkles, History, Folder, Download } from 'lucide-react';
import { useUIStore, type SidebarSection } from '../../state/uiStore';
import { useLibraryStore } from '../../state/libraryStore';
import { Tooltip } from '../common';

const NAV_ITEMS: { id: SidebarSection; label: string; icon: typeof Image; shortcut?: string }[] = [
  { id: 'library', label: 'Library', icon: Image, shortcut: 'L' },
  { id: 'develop', label: 'Develop', icon: SlidersHorizontal, shortcut: 'D' },
  { id: 'crop', label: 'Crop', icon: Crop, shortcut: 'R' },
  { id: 'presets', label: 'Presets', icon: Sparkles },
  { id: 'history', label: 'History', icon: History },
  { id: 'collections', label: 'Collections', icon: Folder },
];

export function Sidebar() {
  const activeSection = useUIStore((s) => s.activeSection);
  const setSection = useUIStore((s) => s.setSection);
  const setCropping = useUIStore((s) => s.setCropping);
  const setExportDialogOpen = useUIStore((s) => s.setExportDialogOpen);
  const selectedPhotoId = useLibraryStore((s) => s.selectedPhotoId);

  return (
    <nav className="flex flex-col items-center gap-1 border-r border-border bg-surface py-3 w-14 shrink-0">
      {NAV_ITEMS.map(({ id, label, icon: Icon, shortcut }) => {
        const active = activeSection === id || (id === 'crop' && activeSection === 'crop');
        return (
          <Tooltip key={id} label={shortcut ? `${label} (${shortcut})` : label}>
            <button
              type="button"
              className={`flex h-10 w-10 items-center justify-center rounded transition-colors duration-150 ease-editorial ${
                active ? 'bg-accent-wash text-accent' : 'text-ink-secondary hover:text-ink-primary hover:bg-elevated'
              }`}
              onClick={() => {
                setSection(id);
                setCropping(id === 'crop');
              }}
            >
              <Icon size={18} strokeWidth={1.75} />
            </button>
          </Tooltip>
        );
      })}
      <div className="flex-1" />
      <Tooltip label="Export">
        <button
          type="button"
          disabled={!selectedPhotoId}
          className="flex h-10 w-10 items-center justify-center rounded text-ink-secondary hover:text-ink-primary hover:bg-elevated disabled:opacity-30 disabled:pointer-events-none"
          onClick={() => setExportDialogOpen(true)}
        >
          <Download size={18} strokeWidth={1.75} />
        </button>
      </Tooltip>
    </nav>
  );
}

export function TopBar() {
  const selectedPhotoId = useLibraryStore((s) => s.selectedPhotoId);
  const photo = useLibraryStore((s) => s.photos.find((p) => p.id === selectedPhotoId));
  return (
    <header className="flex h-11 shrink-0 items-center justify-between border-b border-border bg-surface px-4">
      <div className="flex items-center gap-2.5">
        <div className="h-4 w-4 rounded-full border-2 border-accent" />
        <span className="text-2xs font-semibold tracking-[0.2em] text-ink-primary">LUMEN STUDIO</span>
      </div>
      {photo && <span className="text-2xs text-ink-secondary truncate max-w-xs">{photo.filename}</span>}
    </header>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col bg-base">
      <TopBar />
      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <div className="flex-1 min-w-0 flex">{children}</div>
      </div>
    </div>
  );
}
