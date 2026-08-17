import { useEditStore } from '../../state/editStore';
import { DEFAULT_CALIBRATION } from '../../image-engine/adjustments/defaults';
import { CollapsibleSection, Slider } from '../common';
import type { CalibrationAdjustments } from '../../types';

export function CalibrationPanel() {
  const cal = useEditStore((s) => s.params.calibration);
  const updateSection = useEditStore((s) => s.updateSection);
  const resetSection = useEditStore((s) => s.resetSection);

  function bind(key: keyof CalibrationAdjustments, label: string, min: number, max: number) {
    return {
      label,
      value: cal[key],
      min,
      max,
      defaultValue: DEFAULT_CALIBRATION[key],
      onChange: (v: number) => updateSection('calibration', { [key]: v }),
      onCommit: (v: number) => updateSection('calibration', { [key]: v }, label),
    };
  }

  return (
    <CollapsibleSection title="Calibration" defaultOpen={false} onReset={() => resetSection('calibration')}>
      <p className="mb-1 text-2xs font-medium text-ink-muted">Red Primary</p>
      <Slider {...bind('redHue', 'Hue', -100, 100)} />
      <Slider {...bind('redSaturation', 'Saturation', -100, 100)} />
      <p className="mb-1 mt-2 text-2xs font-medium text-ink-muted">Green Primary</p>
      <Slider {...bind('greenHue', 'Hue', -100, 100)} />
      <Slider {...bind('greenSaturation', 'Saturation', -100, 100)} />
      <p className="mb-1 mt-2 text-2xs font-medium text-ink-muted">Blue Primary</p>
      <Slider {...bind('blueHue', 'Hue', -100, 100)} />
      <Slider {...bind('blueSaturation', 'Saturation', -100, 100)} />
      <div className="my-2 border-t border-border-subtle" />
      <p className="mb-1 text-2xs font-medium text-ink-muted">Shadows Tint</p>
      <Slider {...bind('shadowTintHue', 'Hue', 0, 360)} />
      <Slider {...bind('shadowTintAmount', 'Amount', 0, 100)} />
    </CollapsibleSection>
  );
}
