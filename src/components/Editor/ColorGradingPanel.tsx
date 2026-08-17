import { useRef } from 'react';
import { useEditStore } from '../../state/editStore';
import { DEFAULT_GRADING } from '../../image-engine/adjustments/defaults';
import { CollapsibleSection, Slider } from '../common';
import type { ColorGrading, GradeWheel } from '../../types';

const WHEEL_SIZE = 84;

function ColorWheel({
  label,
  value,
  onChange,
  onCommit,
}: {
  label: string;
  value: GradeWheel;
  onChange: (v: GradeWheel) => void;
  onCommit: (v: GradeWheel) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  function fromEvent(clientX: number, clientY: number): GradeWheel {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return value;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const radius = rect.width / 2;
    const dist = Math.min(1, Math.hypot(dx, dy) / radius);
    let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (angle < 0) angle += 360;
    return { hue: angle, saturation: Math.round(dist * 100) };
  }

  const handleDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    dragging.current = true;
    onChange(fromEvent(e.clientX, e.clientY));
  };
  const handleMove = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    onChange(fromEvent(e.clientX, e.clientY));
  };
  const handleUp = (e: React.PointerEvent) => {
    if (dragging.current) onCommit(fromEvent(e.clientX, e.clientY));
    dragging.current = false;
    (e.target as Element).releasePointerCapture?.(e.pointerId);
  };

  const r = (value.saturation / 100) * (WHEEL_SIZE / 2 - 5);
  const rad = (value.hue * Math.PI) / 180;
  const dotX = WHEEL_SIZE / 2 + Math.cos(rad) * r;
  const dotY = WHEEL_SIZE / 2 + Math.sin(rad) * r;

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div
        ref={ref}
        className="relative select-none rounded-full cursor-crosshair"
        style={{
          width: WHEEL_SIZE,
          height: WHEEL_SIZE,
          background: 'conic-gradient(from 90deg, #ff3b30, #ffcc00, #34c759, #32ade6, #007aff, #af52de, #ff3b30)',
        }}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
      >
        <div
          className="absolute inset-0 rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(17,17,17,0.92) 0%, rgba(17,17,17,0) 72%)' }}
        />
        <div
          className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink-primary bg-base pointer-events-none"
          style={{ left: dotX, top: dotY }}
        />
      </div>
      <span className="text-2xs text-ink-muted">{label}</span>
    </div>
  );
}

export function ColorGradingPanel() {
  const grading = useEditStore((s) => s.params.grading);
  const updateSection = useEditStore((s) => s.updateSection);
  const resetSection = useEditStore((s) => s.resetSection);

  function wheelFor(key: 'shadows' | 'midtones' | 'highlights' | 'global', label: string) {
    return (
      <ColorWheel
        key={key}
        label={label}
        value={grading[key]}
        onChange={(v) => updateSection('grading', { [key]: v } as Partial<ColorGrading>)}
        onCommit={(v) => updateSection('grading', { [key]: v } as Partial<ColorGrading>, `${label} grade`)}
      />
    );
  }

  return (
    <CollapsibleSection title="Color Grading" defaultOpen={false} onReset={() => resetSection('grading')}>
      <div className="mb-3 grid grid-cols-4 gap-2">
        {wheelFor('shadows', 'Shadows')}
        {wheelFor('midtones', 'Midtones')}
        {wheelFor('highlights', 'Highlights')}
        {wheelFor('global', 'Global')}
      </div>
      <Slider
        label="Blending"
        value={grading.blending}
        min={0}
        max={100}
        defaultValue={DEFAULT_GRADING.blending}
        onChange={(v) => updateSection('grading', { blending: v })}
        onCommit={(v) => updateSection('grading', { blending: v }, 'Grading Blending')}
      />
      <Slider
        label="Balance"
        value={grading.balance}
        min={-100}
        max={100}
        defaultValue={DEFAULT_GRADING.balance}
        onChange={(v) => updateSection('grading', { balance: v })}
        onCommit={(v) => updateSection('grading', { balance: v }, 'Grading Balance')}
      />
    </CollapsibleSection>
  );
}
