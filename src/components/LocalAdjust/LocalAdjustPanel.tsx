import { Plus, Trash2, Eye, EyeOff, FlipHorizontal } from 'lucide-react';
import { useEditStore } from '../../state/editStore';
import { useUIStore } from '../../state/uiStore';
import { generateId } from '../../utils/misc';
import { CollapsibleSection, Slider, Button } from '../common';
import type { BrushLayer, LinearGradientLayer, LocalAdjustParams, RadialGradientLayer } from '../../types';

const DEFAULT_LOCAL_PARAMS: LocalAdjustParams = {
  exposure: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  temperature: 0,
  saturation: 0,
  clarity: 0,
  sharpness: 0,
};

function createLinear(): LinearGradientLayer {
  return {
    id: generateId('layer'),
    type: 'linear',
    name: 'Linear Gradient',
    enabled: true,
    invert: false,
    start: { x: 0.2, y: 0.5 },
    end: { x: 0.8, y: 0.5 },
    params: { ...DEFAULT_LOCAL_PARAMS },
  };
}
function createRadial(): RadialGradientLayer {
  return {
    id: generateId('layer'),
    type: 'radial',
    name: 'Radial Gradient',
    enabled: true,
    invert: false,
    center: { x: 0.5, y: 0.5 },
    radiusX: 0.25,
    radiusY: 0.25,
    rotation: 0,
    feather: 60,
    params: { ...DEFAULT_LOCAL_PARAMS },
  };
}
function createBrush(): BrushLayer {
  return {
    id: generateId('layer'),
    type: 'brush',
    name: 'Brush',
    enabled: true,
    invert: false,
    strokes: [],
    size: 25,
    feather: 60,
    flow: 60,
    density: 100,
    params: { ...DEFAULT_LOCAL_PARAMS },
  };
}

export function LocalAdjustPanel() {
  const layers = useEditStore((s) => s.params.localAdjustments);
  const addLocalAdjustment = useEditStore((s) => s.addLocalAdjustment);
  const updateLocalAdjustment = useEditStore((s) => s.updateLocalAdjustment);
  const removeLocalAdjustment = useEditStore((s) => s.removeLocalAdjustment);
  const selectedId = useUIStore((s) => s.selectedLocalLayerId);
  const setSelectedLayer = useUIStore((s) => s.setSelectedLocalLayer);
  const setLocalTool = useUIStore((s) => s.setLocalTool);
  const setCropping = useUIStore((s) => s.setCropping);

  function addLayer(kind: 'linear' | 'radial' | 'brush') {
    const layer = kind === 'linear' ? createLinear() : kind === 'radial' ? createRadial() : createBrush();
    addLocalAdjustment(layer);
    setSelectedLayer(layer.id);
    setCropping(false);
    setLocalTool(kind);
  }

  function selectLayer(id: string, type: 'linear' | 'radial' | 'brush') {
    setSelectedLayer(id);
    setCropping(false);
    setLocalTool(type);
  }

  const selectedLayer = layers.find((l) => l.id === selectedId);

  function bindParam(key: keyof LocalAdjustParams, label: string, min: number, max: number) {
    const layer = selectedLayer!;
    return {
      label,
      value: layer.params[key],
      min,
      max,
      defaultValue: DEFAULT_LOCAL_PARAMS[key],
      onChange: (v: number) => updateLocalAdjustment(layer.id, { params: { ...layer.params, [key]: v } }),
      onCommit: (v: number) => updateLocalAdjustment(layer.id, { params: { ...layer.params, [key]: v } }, `${layer.name} ${label}`),
    };
  }

  return (
    <CollapsibleSection title="Local Adjustments" defaultOpen={false}>
      <div className="mb-2 flex gap-1.5">
        <Button className="flex-1" onClick={() => addLayer('linear')}>
          <Plus size={11} /> Linear
        </Button>
        <Button className="flex-1" onClick={() => addLayer('radial')}>
          <Plus size={11} /> Radial
        </Button>
        <Button className="flex-1" onClick={() => addLayer('brush')}>
          <Plus size={11} /> Brush
        </Button>
      </div>
      <div className="flex flex-col gap-1 mb-2">
        {layers.map((layer) => (
          <div
            key={layer.id}
            className={`flex items-center gap-1.5 rounded-sm px-2 py-1.5 cursor-pointer text-2xs ${
              selectedId === layer.id ? 'bg-accent-wash text-accent' : 'text-ink-secondary hover:bg-elevated'
            }`}
            onClick={() => selectLayer(layer.id, layer.type)}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                updateLocalAdjustment(layer.id, { enabled: !layer.enabled }, 'Toggle adjustment');
              }}
            >
              {layer.enabled ? <Eye size={12} /> : <EyeOff size={12} className="text-ink-muted" />}
            </button>
            <span className="flex-1 truncate">{layer.name}</span>
            <button
              type="button"
              title="Invert mask"
              className={layer.invert ? 'text-accent' : 'text-ink-muted'}
              onClick={(e) => {
                e.stopPropagation();
                updateLocalAdjustment(layer.id, { invert: !layer.invert }, 'Invert mask');
              }}
            >
              <FlipHorizontal size={12} />
            </button>
            <button
              type="button"
              className="text-ink-muted hover:text-danger"
              onClick={(e) => {
                e.stopPropagation();
                removeLocalAdjustment(layer.id);
                if (selectedId === layer.id) setSelectedLayer(null);
              }}
            >
              <Trash2 size={12} />
            </button>
          </div>
        ))}
        {layers.length === 0 && <p className="text-2xs text-ink-muted py-1">No local adjustments yet.</p>}
      </div>
      {selectedLayer && (
        <div className="border-t border-border-subtle pt-2">
          <Slider {...bindParam('exposure', 'Exposure', -5, 5)} step={0.01} />
          <Slider {...bindParam('contrast', 'Contrast', -100, 100)} />
          <Slider {...bindParam('highlights', 'Highlights', -100, 100)} />
          <Slider {...bindParam('shadows', 'Shadows', -100, 100)} />
          <Slider {...bindParam('temperature', 'Temperature', -100, 100)} />
          <Slider {...bindParam('saturation', 'Saturation', -100, 100)} />
          <Slider {...bindParam('clarity', 'Clarity', -100, 100)} />
          <Slider {...bindParam('sharpness', 'Sharpness', -100, 100)} />
          {selectedLayer.type === 'brush' && (
            <>
              <div className="my-2 border-t border-border-subtle" />
              <Slider
                label="Brush Size"
                value={selectedLayer.size}
                min={1}
                max={100}
                defaultValue={25}
                onChange={(v) => updateLocalAdjustment(selectedLayer.id, { size: v })}
                onCommit={(v) => updateLocalAdjustment(selectedLayer.id, { size: v }, 'Brush Size')}
              />
              <Slider
                label="Feather"
                value={selectedLayer.feather}
                min={0}
                max={100}
                defaultValue={60}
                onChange={(v) => updateLocalAdjustment(selectedLayer.id, { feather: v })}
                onCommit={(v) => updateLocalAdjustment(selectedLayer.id, { feather: v }, 'Brush Feather')}
              />
              <Slider
                label="Flow"
                value={selectedLayer.flow}
                min={1}
                max={100}
                defaultValue={60}
                onChange={(v) => updateLocalAdjustment(selectedLayer.id, { flow: v })}
                onCommit={(v) => updateLocalAdjustment(selectedLayer.id, { flow: v }, 'Brush Flow')}
              />
              <Slider
                label="Density"
                value={selectedLayer.density}
                min={1}
                max={100}
                defaultValue={100}
                onChange={(v) => updateLocalAdjustment(selectedLayer.id, { density: v })}
                onCommit={(v) => updateLocalAdjustment(selectedLayer.id, { density: v }, 'Brush Density')}
              />
            </>
          )}
        </div>
      )}
    </CollapsibleSection>
  );
}
