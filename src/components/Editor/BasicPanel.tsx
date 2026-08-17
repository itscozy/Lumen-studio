import { useEditStore } from '../../state/editStore';
import { DEFAULT_BASIC } from '../../image-engine/adjustments/defaults';
import { CollapsibleSection, Slider } from '../common';
import type { BasicAdjustments } from '../../types';

export function BasicPanel() {
  const basic = useEditStore((s) => s.params.basic);
  const updateSection = useEditStore((s) => s.updateSection);
  const resetSection = useEditStore((s) => s.resetSection);

  function bind(key: keyof BasicAdjustments, label: string, min: number, max: number, step = 1) {
    return {
      label,
      value: basic[key],
      min,
      max,
      step,
      defaultValue: DEFAULT_BASIC[key],
      onChange: (v: number) => updateSection('basic', { [key]: v }),
      onCommit: (v: number) => updateSection('basic', { [key]: v }, `${label} ${v > 0 ? '+' : ''}${step < 1 ? v.toFixed(2) : v}`),
    };
  }

  return (
    <CollapsibleSection title="Basic" onReset={() => resetSection('basic')}>
      <Slider {...bind('exposure', 'Exposure', -5, 5, 0.01)} />
      <Slider {...bind('contrast', 'Contrast', -100, 100)} />
      <Slider {...bind('highlights', 'Highlights', -100, 100)} />
      <Slider {...bind('shadows', 'Shadows', -100, 100)} />
      <Slider {...bind('whites', 'Whites', -100, 100)} />
      <Slider {...bind('blacks', 'Blacks', -100, 100)} />
      <div className="my-2 border-t border-border-subtle" />
      <Slider {...bind('temperature', 'Temperature', -100, 100)} />
      <Slider {...bind('tint', 'Tint', -100, 100)} />
      <div className="my-2 border-t border-border-subtle" />
      <Slider {...bind('vibrance', 'Vibrance', -100, 100)} />
      <Slider {...bind('saturation', 'Saturation', -100, 100)} />
    </CollapsibleSection>
  );
}
