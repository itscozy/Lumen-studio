import { Columns2, SplitSquareHorizontal, Eye } from 'lucide-react';
import { useUIStore, type BeforeAfterMode } from '../../state/uiStore';
import { Tooltip } from '../common';

const MODES: { id: BeforeAfterMode; label: string; icon: typeof Eye }[] = [
  { id: 'off', label: 'Editing view', icon: Eye },
  { id: 'sideBySide', label: 'Side by side', icon: Columns2 },
  { id: 'split', label: 'Split view', icon: SplitSquareHorizontal },
];

export function BeforeAfterControl() {
  const mode = useUIStore((s) => s.beforeAfterMode);
  const setMode = useUIStore((s) => s.setBeforeAfterMode);

  return (
    <div className="flex items-center gap-1 rounded-sm border border-border bg-elevated p-0.5">
      {MODES.map(({ id, label, icon: Icon }) => (
        <Tooltip key={id} label={label}>
          <button
            type="button"
            className={`flex h-6 w-6 items-center justify-center rounded-sm ${
              mode === id ? 'bg-accent-wash text-accent' : 'text-ink-secondary hover:text-ink-primary'
            }`}
            onClick={() => setMode(id)}
          >
            <Icon size={13} />
          </button>
        </Tooltip>
      ))}
      <Tooltip label="Hold to compare with the original (or hold \)">
        <button
          type="button"
          className="flex h-6 items-center px-1.5 text-2xs text-ink-muted select-none"
          onMouseDown={() => setMode('holdCompare')}
          onMouseUp={() => setMode('off')}
          onMouseLeave={() => mode === 'holdCompare' && setMode('off')}
        >
          Hold
        </button>
      </Tooltip>
    </div>
  );
}
