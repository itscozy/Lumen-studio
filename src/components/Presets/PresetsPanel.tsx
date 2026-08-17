import { useState } from 'react';
import { Sparkles, Copy, Pencil, Trash2, Check, X } from 'lucide-react';
import { usePresetStore } from '../../state/presetStore';
import { Button } from '../common';

export function PresetsPanel() {
  const presets = usePresetStore((s) => s.presets);
  const apply = usePresetStore((s) => s.apply);
  const rename = usePresetStore((s) => s.rename);
  const remove = usePresetStore((s) => s.remove);
  const duplicate = usePresetStore((s) => s.duplicate);
  const saveFromCurrentEdit = usePresetStore((s) => s.saveFromCurrentEdit);
  const [isSaving, setIsSaving] = useState(false);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  async function handleSave() {
    const trimmed = newName.trim();
    if (trimmed) await saveFromCurrentEdit(trimmed);
    setNewName('');
    setIsSaving(false);
  }

  return (
    <aside className="w-80 shrink-0 border-l border-border bg-surface flex flex-col">
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-border-subtle">
        <span className="text-2xs font-semibold uppercase tracking-wide text-ink-secondary">Presets</span>
        <Button variant="primary" onClick={() => setIsSaving(true)}>
          Save Current
        </Button>
      </div>
      {isSaving && (
        <div className="flex items-center gap-1.5 px-3 py-2 border-b border-border-subtle">
          <input
            autoFocus
            className="flex-1 rounded-sm border border-border-strong bg-elevated px-2 py-1 text-2xs text-ink-primary outline-none"
            placeholder="Preset name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSave();
              if (e.key === 'Escape') setIsSaving(false);
            }}
          />
          <button type="button" className="text-accent" onClick={handleSave}>
            <Check size={14} />
          </button>
          <button type="button" className="text-ink-muted" onClick={() => setIsSaving(false)}>
            <X size={14} />
          </button>
        </div>
      )}
      <div className="flex-1 overflow-y-auto p-2">
        <div className="grid grid-cols-2 gap-2">
          {presets.map((preset) => (
            <div
              key={preset.id}
              className="group flex flex-col gap-1.5 rounded-sm border border-border bg-elevated p-2.5 hover:border-border-strong"
            >
              <div className="flex h-14 items-center justify-center rounded-sm bg-inset text-ink-muted">
                <Sparkles size={16} />
              </div>
              {editingId === preset.id ? (
                <input
                  autoFocus
                  className="rounded-sm border border-border-strong bg-surface px-1 py-0.5 text-2xs text-ink-primary outline-none"
                  value={editingName}
                  onChange={(e) => setEditingName(e.target.value)}
                  onBlur={() => {
                    rename(preset.id, editingName.trim() || preset.name);
                    setEditingId(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                  }}
                />
              ) : (
                <button type="button" className="truncate text-left text-2xs text-ink-primary" onClick={() => apply(preset.id)}>
                  {preset.name}
                </button>
              )}
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100">
                <button type="button" title="Duplicate" className="text-ink-muted hover:text-accent" onClick={() => duplicate(preset.id)}>
                  <Copy size={11} />
                </button>
                {!preset.builtIn && (
                  <>
                    <button
                      type="button"
                      title="Rename"
                      className="text-ink-muted hover:text-accent"
                      onClick={() => {
                        setEditingId(preset.id);
                        setEditingName(preset.name);
                      }}
                    >
                      <Pencil size={11} />
                    </button>
                    <button type="button" title="Delete" className="text-ink-muted hover:text-danger" onClick={() => remove(preset.id)}>
                      <Trash2 size={11} />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
