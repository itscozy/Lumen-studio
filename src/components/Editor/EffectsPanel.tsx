import { useEditStore } from '../../state/editStore';
import { DEFAULT_EFFECTS } from '../../image-engine/adjustments/defaults';
import { CollapsibleSection, Slider } from '../common';
import type { EffectsAdjustments } from '../../types';

export function EffectsPanel() {
  const effects = useEditStore((s) => s.params.effects);
  const updateSection = useEditStore((s) => s.updateSection);
  const resetSection = useEditStore((s) => s.resetSection);

  function bind(key: keyof EffectsAdjustments, label: string, min: number, max: number, step = 1) {
    return {
      label,
      value: effects[key],
      min,
      max,
      step,
      defaultValue: DEFAULT_EFFECTS[key],
      onChange: (v: number) => updateSection('effects', { [key]: v }),
      onCommit: (v: number) => updateSection('effects', { [key]: v }, label),
    };
  }

  return (
    <CollapsibleSection title="Effects" defaultOpen={false} onReset={() => resetSection('effects')}>
      <Slider {...bind('texture', 'Texture', -100, 100)} />
      <Slider {...bind('clarity', 'Clarity', -100, 100)} />
      <Slider {...bind('dehaze', 'Dehaze', -100, 100)} />
      <div className="my-2 border-t border-border-subtle" />
      <Slider {...bind('vignetteAmount', 'Vignette Amount', -100, 100)} />
      <Slider {...bind('vignetteMidpoint', 'Vignette Midpoint', 0, 100)} />
      <Slider {...bind('vignetteFeather', 'Vignette Feather', 0, 100)} />
      <div className="my-2 border-t border-border-subtle" />
      <Slider {...bind('grain', 'Grain', 0, 100)} />
      <Slider {...bind('grainSize', 'Grain Size', 0, 100)} />
    </CollapsibleSection>
  );
}
