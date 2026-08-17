import { Info } from 'lucide-react';
import { useEditStore } from '../../state/editStore';
import { DEFAULT_OPTICS } from '../../image-engine/adjustments/defaults';
import { CollapsibleSection, Slider, Tooltip } from '../common';

export function OpticsPanel() {
  const optics = useEditStore((s) => s.params.optics);
  const updateSection = useEditStore((s) => s.updateSection);
  const resetSection = useEditStore((s) => s.resetSection);

  return (
    <CollapsibleSection title="Optics" defaultOpen={false} onReset={() => resetSection('optics')}>
      <label className="flex items-center justify-between py-1.5 text-2xs text-ink-secondary cursor-pointer">
        <span>Remove Chromatic Aberration</span>
        <input
          type="checkbox"
          checked={optics.removeChromaticAberration}
          onChange={(e) => updateSection('optics', { removeChromaticAberration: e.target.checked }, 'Remove Chromatic Aberration')}
        />
      </label>
      {optics.removeChromaticAberration && (
        <Slider
          label="Amount"
          value={optics.chromaticAberrationAmount}
          min={0}
          max={100}
          defaultValue={DEFAULT_OPTICS.chromaticAberrationAmount}
          onChange={(v) => updateSection('optics', { chromaticAberrationAmount: v })}
          onCommit={(v) => updateSection('optics', { chromaticAberrationAmount: v }, 'CA Amount')}
        />
      )}
      <div className="my-2 border-t border-border-subtle" />
      <div className="flex items-center justify-between py-1.5 text-2xs text-ink-disabled">
        <span className="flex items-center gap-1">
          Enable Lens Corrections
          <Tooltip label="Requires a per-lens correction profile database not included in this build.">
            <Info size={11} />
          </Tooltip>
        </span>
        <input type="checkbox" disabled checked={false} readOnly />
      </div>
    </CollapsibleSection>
  );
}
