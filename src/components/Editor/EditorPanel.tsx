import { HistogramView } from '../Histogram/HistogramView';
import { BasicPanel } from './BasicPanel';
import { ToneCurvePanel } from './ToneCurvePanel';
import { ColorMixerPanel } from './ColorMixerPanel';
import { ColorGradingPanel } from './ColorGradingPanel';
import { DetailPanel } from './DetailPanel';
import { OpticsPanel } from './OpticsPanel';
import { EffectsPanel } from './EffectsPanel';
import { CalibrationPanel } from './CalibrationPanel';
import { LocalAdjustPanel } from '../LocalAdjust/LocalAdjustPanel';

export function EditorPanel() {
  return (
    <aside className="w-80 shrink-0 border-l border-border bg-surface flex flex-col overflow-y-auto">
      <div className="p-3 border-b border-border-subtle">
        <HistogramView />
      </div>
      <BasicPanel />
      <ToneCurvePanel />
      <ColorMixerPanel />
      <ColorGradingPanel />
      <LocalAdjustPanel />
      <DetailPanel />
      <OpticsPanel />
      <EffectsPanel />
      <CalibrationPanel />
    </aside>
  );
}
