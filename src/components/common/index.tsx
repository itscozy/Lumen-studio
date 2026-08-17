import React, { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue: number;
  unit?: string;
  onChange: (v: number) => void;
  onCommit: (v: number) => void;
  formatValue?: (v: number) => string;
}

/** The one slider component every panel uses. onChange fires continuously (live preview, no history entry); onCommit fires once on release (snapshots history). Double-click resets to defaultValue. Click the value to type a number directly. */
export function Slider({ label, value, min, max, step = 1, defaultValue, unit = '', onChange, onCommit, formatValue }: SliderProps) {
  const [editing, setEditing] = useState(false);
  const [textValue, setTextValue] = useState('');
  const fillPercent = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
  const display = formatValue ? formatValue(value) : String(Math.round(value * 100) / 100);

  useEffect(() => {
    if (!editing) setTextValue(display);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, editing]);

  function commitText() {
    const parsed = parseFloat(textValue);
    if (!Number.isNaN(parsed)) {
      const clamped = Math.min(max, Math.max(min, parsed));
      onChange(clamped);
      onCommit(clamped);
    }
    setEditing(false);
  }

  function resetToDefault() {
    onChange(defaultValue);
    onCommit(defaultValue);
  }

  return (
    <div className="flex flex-col gap-1.5 py-1.5">
      <div className="flex items-center justify-between text-2xs text-ink-secondary">
        <span>{label}</span>
        {editing ? (
          <input
            autoFocus
            className="w-16 bg-elevated border border-border-strong rounded-sm px-1 py-0.5 text-right font-mono text-ink-primary text-2xs outline-none"
            value={textValue}
            onChange={(e) => setTextValue(e.target.value)}
            onBlur={commitText}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitText();
              if (e.key === 'Escape') setEditing(false);
            }}
          />
        ) : (
          <button type="button" className="font-mono text-ink-primary hover:text-accent tabular-nums" onClick={() => setEditing(true)}>
            {display}
            {unit}
          </button>
        )}
      </div>
      <input
        type="range"
        className="slider-track"
        style={{ '--fill': `${fillPercent}%` } as React.CSSProperties}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        onMouseUp={(e) => onCommit(parseFloat((e.target as HTMLInputElement).value))}
        onTouchEnd={(e) => onCommit(parseFloat((e.target as HTMLInputElement).value))}
        onKeyUp={(e) => onCommit(parseFloat((e.target as HTMLInputElement).value))}
        onDoubleClick={resetToDefault}
      />
    </div>
  );
}

interface CollapsibleSectionProps {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
  onReset?: () => void;
}

export function CollapsibleSection({ title, defaultOpen = true, children, onReset }: CollapsibleSectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border-subtle">
      <div className="flex items-center justify-between pl-2 pr-3 py-2.5">
        <button
          type="button"
          className="flex items-center gap-1 text-2xs font-semibold uppercase tracking-wide text-ink-secondary hover:text-ink-primary flex-1"
          onClick={() => setOpen((o) => !o)}
        >
          <ChevronRight size={12} className={`transition-transform duration-150 ease-editorial ${open ? 'rotate-90' : ''}`} />
          {title}
        </button>
        {onReset && (
          <button type="button" className="text-2xs text-ink-muted hover:text-accent" onClick={onReset}>
            Reset
          </button>
        )}
      </div>
      {open && <div className="px-3 pb-3">{children}</div>}
    </div>
  );
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
}

export function Button({ variant = 'secondary', className = '', ...props }: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-1.5 rounded-sm text-2xs font-medium px-3 py-1.5 transition-colors duration-150 ease-editorial disabled:opacity-40 disabled:pointer-events-none';
  const variants: Record<string, string> = {
    primary: 'bg-accent text-base hover:bg-accent-hover',
    secondary: 'bg-elevated text-ink-primary border border-border hover:border-border-strong',
    ghost: 'text-ink-secondary hover:text-ink-primary hover:bg-elevated',
    danger: 'bg-danger text-ink-primary hover:bg-danger-hover',
  };
  return <button className={`${base} ${variants[variant]} ${className}`} {...props} />;
}

export function Tooltip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <span className="relative group inline-flex">
      {children}
      <span className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 whitespace-nowrap rounded-sm bg-overlay border border-border-strong px-2 py-1 text-2xs text-ink-primary opacity-0 group-hover:opacity-100 transition-opacity duration-150 z-50">
        {label}
      </span>
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center gap-3 py-16 px-6">
      {icon && <div className="text-ink-muted">{icon}</div>}
      <div className="space-y-1">
        <p className="text-sm text-ink-primary font-medium">{title}</p>
        {description && <p className="text-2xs text-ink-secondary max-w-xs">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Badge({ children, tone = 'default' }: { children: React.ReactNode; tone?: 'default' | 'accent' | 'warning' }) {
  const tones: Record<string, string> = {
    default: 'bg-elevated text-ink-secondary border-border',
    accent: 'bg-accent-wash text-accent border-accent-muted',
    warning: 'bg-danger/10 text-danger border-danger/30',
  };
  return <span className={`inline-flex items-center rounded-sm border px-1.5 py-0.5 text-2xs font-medium ${tones[tone]}`}>{children}</span>;
}
