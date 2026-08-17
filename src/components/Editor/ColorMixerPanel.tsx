import { useState } from 'react';
import { useEditStore } from '../../state/editStore';
import { HSL_BANDS } from '../../types';
import type { ColorMixer, ColorMixerChannel, HslBand } from '../../types';
import { CollapsibleSection, Slider } from '../common';

const BAND_HEX: Record<HslBand, string> = {
  red: '#e0665f',
  orange: '#e0975f',
  yellow: '#d4c15f',
  green: '#6bbf7b',
  aqua: '#5fbfc0',
  blue: '#5f9ee0',
  purple: '#a480d9',
  magenta: '#d980c0',
};
const BAND_LABEL: Record<HslBand, string> = {
  red: 'Red',
  orange: 'Orange',
  yellow: 'Yellow',
  green: 'Green',
  aqua: 'Aqua',
  blue: 'Blue',
  purple: 'Purple',
  magenta: 'Magenta',
};
const TABS: ColorMixerChannel[] = ['hue', 'saturation', 'luminance'];

export function ColorMixerPanel() {
  const hsl = useEditStore((s) => s.params.hsl);
  const updateSection = useEditStore((s) => s.updateSection);
  const resetSection = useEditStore((s) => s.resetSection);
  const [tab, setTab] = useState<ColorMixerChannel>('hue');
  const [activeBand, setActiveBand] = useState<HslBand>('red');

  function setValue(band: HslBand, value: number, commit: boolean) {
    const nextBand = { ...hsl[band], [tab]: value };
    updateSection('hsl', { [band]: nextBand } as Partial<ColorMixer>, commit ? `${BAND_LABEL[band]} ${tab}` : undefined);
  }

  return (
    <CollapsibleSection title="Color Mixer" defaultOpen={false} onReset={() => resetSection('hsl')}>
      <div className="mb-2 flex gap-1">
        {TABS.map((c) => (
          <button
            key={c}
            type="button"
            className={`flex-1 rounded-sm py-1 text-2xs capitalize ${
              tab === c ? 'bg-elevated text-ink-primary' : 'text-ink-muted hover:text-ink-secondary'
            }`}
            onClick={() => setTab(c)}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {HSL_BANDS.map((band) => (
          <button
            key={band}
            type="button"
            title={BAND_LABEL[band]}
            className={`h-6 w-6 rounded-full border-2 transition-transform duration-150 ease-editorial ${
              activeBand === band ? 'scale-110 border-ink-primary' : 'border-transparent'
            }`}
            style={{ background: BAND_HEX[band] }}
            onClick={() => setActiveBand(band)}
          />
        ))}
      </div>
      <Slider
        label={`${BAND_LABEL[activeBand]} ${tab}`}
        value={hsl[activeBand][tab]}
        min={-100}
        max={100}
        defaultValue={0}
        onChange={(v) => setValue(activeBand, v, false)}
        onCommit={(v) => setValue(activeBand, v, true)}
      />
    </CollapsibleSection>
  );
}
