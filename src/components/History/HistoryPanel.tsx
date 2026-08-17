import { Trash2 } from 'lucide-react';
import { useHistoryStore } from '../../state/historyStore';
import { useEditStore } from '../../state/editStore';
import { useLibraryStore } from '../../state/libraryStore';
import { formatRelativeTime } from '../../utils/misc';
import { Button } from '../common';

export function HistoryPanel() {
  const photoId = useLibraryStore((s) => s.selectedPhotoId);
  const history = useHistoryStore((s) => (photoId ? s.byPhoto[photoId] : undefined));
  const jumpTo = useHistoryStore((s) => s.jumpTo);
  const clear = useHistoryStore((s) => s.clear);
  const applyFromHistory = useEditStore((s) => s.applyFromHistory);

  if (!photoId || !history) {
    return <aside className="w-80 shrink-0 border-l border-border bg-surface" />;
  }

  return (
    <aside className="w-80 shrink-0 border-l border-border bg-surface flex flex-col">
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-border-subtle">
        <span className="text-2xs font-semibold uppercase tracking-wide text-ink-secondary">History</span>
        <Button variant="ghost" onClick={() => clear(photoId)}>
          <Trash2 size={11} /> Clear
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto p-1.5">
        {history.entries.map((entry, i) => (
          <button
            key={entry.id}
            type="button"
            className={`flex w-full items-center justify-between rounded-sm px-2.5 py-2 text-left text-2xs ${
              i === history.index ? 'bg-accent-wash text-accent' : 'text-ink-secondary hover:bg-elevated'
            }`}
            onClick={() => {
              const params = jumpTo(photoId, i);
              if (params) applyFromHistory(params);
            }}
          >
            <span className="truncate">{entry.label}</span>
            <span className="font-mono text-ink-muted shrink-0 ml-2">{formatRelativeTime(entry.timestamp)}</span>
          </button>
        ))}
      </div>
    </aside>
  );
}
