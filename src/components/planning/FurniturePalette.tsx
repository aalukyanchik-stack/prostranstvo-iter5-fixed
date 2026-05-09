import { FURNITURE_ITEMS, MARKER_ITEMS } from '@/types/planning';
import type { FurnitureType, MarkerType, ToolType } from '@/types/planning';
import { Armchair, Zap } from 'lucide-react';
import { useState } from 'react';

interface FurniturePaletteProps {
  onDragStart: (type: FurnitureType, width: number, height: number) => void;
  activeTool: ToolType;
  activeMarkerType: MarkerType | null;
  onSelectMarkerType: (type: MarkerType) => void;
  onSetTool: (tool: ToolType) => void;
}

type PaletteTab = 'furniture' | 'markers';

export default function FurniturePalette({
  onDragStart,
  activeTool,
  activeMarkerType,
  onSelectMarkerType,
  onSetTool,
}: FurniturePaletteProps) {
  const [activeTab, setActiveTab] = useState<PaletteTab>('furniture');

  return (
    <div className="w-56 bg-white border-l border-gray-200 flex flex-col shrink-0 select-none">
      {/* Tabs */}
      <div className="flex border-b border-gray-200">
        <button
          onClick={() => setActiveTab('furniture')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium transition-colors ${
            activeTab === 'furniture'
              ? 'text-gray-800 border-b-2 border-gray-800'
              : 'text-gray-400 hover:text-gray-600'
          }`}
        >
          <Armchair className="w-3.5 h-3.5" />
          Мебель
        </button>
        <button
          onClick={() => setActiveTab('markers')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium transition-colors ${
            activeTab === 'markers'
              ? 'text-gray-800 border-b-2 border-gray-800'
              : 'text-gray-400 hover:text-gray-600'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          Маркеры
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-2">
        {activeTab === 'furniture' && (
          <div className="grid grid-cols-2 gap-1.5">
            {FURNITURE_ITEMS.map((item) => (
              <div
                key={item.type}
                draggable
                onDragStart={() => onDragStart(item.type, item.defaultWidth, item.defaultHeight)}
                onClick={() => {
                  if (activeTool !== 'furniture') onSetTool('furniture');
                }}
                className="flex flex-col items-center gap-1 p-2 rounded-lg border border-gray-100 hover:border-gray-300 hover:bg-gray-50 cursor-grab active:cursor-grabbing transition-all"
                title={`${item.label} (${item.defaultWidth}×${item.defaultHeight} см)`}
              >
                <span className="text-xl">{item.icon}</span>
                <span className="text-[10px] text-gray-600 text-center leading-tight">{item.label}</span>
                <span className="text-[9px] text-gray-400">{item.defaultWidth}×{item.defaultHeight}</span>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'markers' && (
          <div className="space-y-1">
            {MARKER_ITEMS.map((item) => (
              <button
                key={item.type}
                onClick={() => {
                  onSelectMarkerType(item.type);
                  onSetTool('marker');
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs transition-colors ${
                  activeTool === 'marker' && activeMarkerType === item.type
                    ? 'bg-gray-800 text-white'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <span className="w-6 h-6 rounded-full bg-[#8b9d83] flex items-center justify-center text-white text-xs shrink-0">
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
