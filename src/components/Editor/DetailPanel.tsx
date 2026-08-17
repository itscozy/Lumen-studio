import { useEditStore } from '../../state/editStore';
import { DEFAULT_DETAIL } from '../../image-engine/adjustments/defaults';
import { CollapsibleSection, Slider } from '../common';
import type { DetailAdjustments } from '../../types';

export function DetailPanel() {
  const detail = useEditStore((s) => s.params.detail);
  const updateSection = useEditStore((s) => s.updateSection);
  const resetSection = useEditStore((s) => s.resetSection);

  function bind(key: keyof DetailAdjustments, label: string, min: number, max: number, step = 1) {
    return {
      label,
      value: detail[key],
      min,
      max,
      step,
      defaultValue: DEFAULT_DETAIL[key],
      onChange: (v: number) => updateSection('detail', { [key]: v }),
      onCommit: (v: number) => updateSection('detail', { [key]: v }, label),
    };
  }

  return (
    <CollapsibleSection title="Detail" defaultOpen={false} onReset={() => resetSection('detail')}>
      <Slider {...bind('sharpenAmount', 'Sharpening', 0, 150)} />
      <Slider {...bind('sharpenRadius', 'Radius', 0.5, 3, 0.1)} />
      <Slider {...bind('sharpenDetail', 'Detail', 0, 100)} />
      <Slider {...bind('sharpenMasking', 'Masking', 0, 100)} />
      <div className="my-2 border-t border-border-subtle" />
      <Slider {...bind('noiseReduction', 'Noise Reduction', 0, 100)} />
      <Slider {...bind('colorNoiseReduction', 'Color Noise Reduction', 0, 100)} />
    </CollapsibleSection>
  );
}
