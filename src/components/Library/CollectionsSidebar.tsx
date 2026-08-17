import { useState } from 'react';
import { Plus, Folder, X } from 'lucide-react';
import { useLibraryStore } from '../../state/libraryStore';

export function CollectionsSidebar() {
  const collections = useLibraryStore((s) => s.collections);
  const filterCollectionId = useLibraryStore((s) => s.filterCollectionId);
  const setFilterCollection = useLibraryStore((s) => s.setFilterCollection);
  const createCollection = useLibraryStore((s) => s.createCollection);
  const deleteCollection = useLibraryStore((s) => s.deleteCollection);
  const [isCreating, setIsCreating] = useState(false);
  const [name, setName] = useState('');

  async function handleCreate() {
    const trimmed = name.trim();
    if (trimmed) {
      const id = await createCollection(trimmed);
      setFilterCollection(id);
    }
    setName('');
    setIsCreating(false);
  }

  return (
    <aside className="w-56 shrink-0 border-l border-border bg-surface flex flex-col">
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-border-subtle">
        <span className="text-2xs font-semibold uppercase tracking-wide text-ink-secondary">Collections</span>
        <button type="button" className="text-ink-secondary hover:text-accent" onClick={() => setIsCreating(true)}>
          <Plus size={14} />
        </button>
      </div>
      <div className="flex flex-col gap-0.5 p-2 overflow-y-auto">
        <button
          type="button"
          className={`flex items-center gap-2 rounded-sm px-2 py-1.5 text-2xs text-left ${
            !filterCollectionId ? 'bg-accent-wash text-accent' : 'text-ink-secondary hover:bg-elevated'
          }`}
          onClick={() => setFilterCollection(null)}
        >
          <Folder size={13} /> All Photos
        </button>
        {collections.map((c) => (
          <div key={c.id} className="group flex items-center">
            <button
              type="button"
              className={`flex flex-1 items-center gap-2 rounded-sm px-2 py-1.5 text-2xs text-left truncate ${
                filterCollectionId === c.id ? 'bg-accent-wash text-accent' : 'text-ink-secondary hover:bg-elevated'
              }`}
              onClick={() => setFilterCollection(c.id)}
            >
              <Folder size={13} />
              <span className="truncate flex-1">{c.name}</span>
              <span className="font-mono text-ink-muted">{c.photoIds.length}</span>
            </button>
            <button
              type="button"
              className="hidden group-hover:flex h-6 w-6 items-center justify-center text-ink-muted hover:text-danger"
              onClick={() => deleteCollection(c.id)}
            >
              <X size={11} />
            </button>
          </div>
        ))}
        {isCreating && (
          <div className="flex items-center gap-1 px-2 py-1">
            <input
              autoFocus
              className="flex-1 min-w-0 rounded-sm border border-border-strong bg-elevated px-1.5 py-1 text-2xs text-ink-primary outline-none"
              value={name}
              placeholder="Collection name"
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreate();
                if (e.key === 'Escape') setIsCreating(false);
              }}
              onBlur={handleCreate}
            />
          </div>
        )}
      </div>
    </aside>
  );
}
