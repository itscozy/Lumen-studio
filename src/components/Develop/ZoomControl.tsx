import { useUIStore } from '../../state/uiStore';

const LEVELS = [25, 50, 100, 200];

export function ZoomControl() {
  const zoom = useUIStore((s) => s.zoom);
  const setZoom = useUIStore((s) => s.setZoom);
  const numericZoom = zoom === 'fit' ? 100 : zoom;

  return (
    <div className="flex items-center gap-1 rounded-sm border border-border bg-elevated p-0.5">
      <button
        type="button"
        className={`px-2 py-1 text-2xs rounded-sm ${zoom === 'fit' ? 'bg-accent-wash text-accent' : 'text-ink-secondary hover:text-ink-primary'}`}
        onClick={() => setZoom('fit')}
      >
        Fit
      </button>
      {LEVELS.map((level) => (
        <button
          key={level}
          type="button"
          className={`px-2 py-1 text-2xs font-mono rounded-sm ${zoom === level ? 'bg-accent-wash text-accent' : 'text-ink-secondary hover:text-ink-primary'}`}
          onClick={() => setZoom(level)}
        >
          {level}%
        </button>
      ))}
      <input
        type="range"
        min={10}
        max={400}
        step={5}
        value={numericZoom}
        onChange={(e) => setZoom(parseInt(e.target.value, 10))}
        className="slider-track w-20 ml-1"
        style={{ '--fill': `${((numericZoom - 10) / 390) * 100}%` } as React.CSSProperties}
      />
    </div>
  );
}
