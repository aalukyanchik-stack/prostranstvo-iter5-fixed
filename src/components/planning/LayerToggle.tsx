import { cn } from '@/lib/utils';
import type { LayerType } from '@/types/planning';
import { LAYERS } from '@/types/planning';

interface LayerToggleProps {
  layers: Record<LayerType, boolean>;
  onToggleLayer: (layer: LayerType) => void;
}

export default function LayerToggle({ layers, onToggleLayer }: LayerToggleProps) {
  return (
    <div className="flex items-center gap-1">
      {LAYERS.map((layer) => (
        <button
          key={layer.id}
          onClick={() => onToggleLayer(layer.id)}
          className={cn(
            'px-2 py-1 text-xs rounded-md border transition-colors',
            layers[layer.id]
              ? 'bg-[#8b9d83] text-white border-[#8b9d83]'
              : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'
          )}
        >
          {layer.label}
        </button>
      ))}
    </div>
  );
}
