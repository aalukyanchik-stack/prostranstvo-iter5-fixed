import type { LayerType } from '@/types/planning';
import { LAYERS } from '@/types/planning';
import { Upload, Download, Maximize, RotateCcw } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';

interface ToolbarProps {
  scale: number | null;
  layers: Record<LayerType, boolean>;
  onToggleLayer: (layer: LayerType) => void;
  backgroundOpacity: number;
  onOpacityChange: (v: number) => void;
  onExportPNG: () => void;
  onExportJSON: () => void;
  onClear: () => void;
  onBackgroundUpload: () => void;
  onSetScale: () => void;
  onFitView: () => void;
}

export default function Toolbar({
  scale,
  layers,
  onToggleLayer,
  backgroundOpacity,
  onOpacityChange,
  onExportPNG,
  onExportJSON,
  onClear,
  onBackgroundUpload,
  onSetScale,
  onFitView,
}: ToolbarProps) {
  const [showExportMenu, setShowExportMenu] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className="flex items-center h-10 bg-white border-b border-gray-200 shrink-0 select-none">
      {/* Left: File actions */}
      <div className="flex items-center gap-1 px-2 border-r border-gray-200 h-full">
        <button
          onClick={onBackgroundUpload}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-gray-600 hover:bg-gray-100 rounded transition-colors"
          title="Загрузить план"
        >
          <Upload className="w-3.5 h-3.5" />
          План
        </button>
        <button
          onClick={onSetScale}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-gray-600 hover:bg-gray-100 rounded transition-colors"
          title="Задать масштаб"
        >
          <Maximize className="w-3.5 h-3.5" />
          Масштаб
        </button>
        <button
          onClick={onFitView}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-gray-600 hover:bg-gray-100 rounded transition-colors"
          title="По размеру экрана"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Center: Layer tabs */}
      <div className="flex items-center gap-0.5 px-2 h-full flex-1 overflow-x-auto">
        {LAYERS.map((layer) => (
          <button
            key={layer.id}
            onClick={() => onToggleLayer(layer.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              layers[layer.id]
                ? 'bg-gray-800 text-white'
                : 'text-gray-500 hover:bg-gray-100'
            }`}
          >
            {layer.label}
          </button>
        ))}
      </div>

      {/* Right: Opacity + Export */}
      <div className="flex items-center gap-3 px-3 border-l border-gray-200 h-full">
        {/* Opacity slider */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-gray-400 uppercase">Фон</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(backgroundOpacity * 100)}
            onChange={(e) => onOpacityChange(Number(e.target.value) / 100)}
            className="w-20 h-1 accent-gray-700 cursor-pointer"
          />
          <span className="text-[10px] text-gray-500 w-8 text-right">
            {Math.round(backgroundOpacity * 100)}%
          </span>
        </div>

        <div className="w-px h-5 bg-gray-200" />

        {/* Scale info */}
        <span className="text-[11px] text-gray-500 whitespace-nowrap">
          {scale ? `1см = ${scale.toFixed(1)}px` : 'Масштаб не задан'}
        </span>

        <div className="w-px h-5 bg-gray-200" />

        {/* Export dropdown */}
        <div className="relative" ref={exportRef}>
          <button
            onClick={() => setShowExportMenu(!showExportMenu)}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-gray-600 hover:bg-gray-100 rounded transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          {showExportMenu && (
            <div className="absolute right-0 top-full mt-1 bg-white rounded-lg shadow-xl border border-gray-200 py-1 min-w-[140px] z-50">
              <button
                onClick={() => { onExportPNG(); setShowExportMenu(false); }}
                className="w-full text-left px-3 py-2 text-xs text-gray-700 hover:bg-gray-100"
              >
                Экспорт PNG
              </button>
              <button
                onClick={() => { onExportJSON(); setShowExportMenu(false); }}
                className="w-full text-left px-3 py-2 text-xs text-gray-700 hover:bg-gray-100"
              >
                Экспорт JSON
              </button>
            </div>
          )}
        </div>

        {/* Clear */}
        <button
          onClick={onClear}
          className="px-2.5 py-1.5 text-xs text-red-500 hover:bg-red-50 rounded transition-colors"
          title="Очистить всё"
        >
          Очистить
        </button>
      </div>
    </div>
  );
}
