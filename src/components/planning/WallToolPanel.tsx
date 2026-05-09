import { WALL_THICKNESS_OPTIONS } from '@/types/planning';
import { X, Link2 } from 'lucide-react';

interface WallToolPanelProps {
  thickness: number;
  onThicknessChange: (t: number) => void;
  onCancel: () => void;
  chainMode: boolean;
  onChainModeChange: (v: boolean) => void;
}

export default function WallToolPanel({ thickness, onThicknessChange, onCancel, chainMode, onChainModeChange }: WallToolPanelProps) {
  return (
    <div className="absolute top-14 left-16 bg-white rounded-lg shadow-lg border border-gray-200 p-3 z-40 w-56">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold text-gray-700">Рисование стены</span>
        <button onClick={onCancel} className="text-gray-400 hover:text-gray-600">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <p className="text-[10px] text-gray-500 mb-2">
        {chainMode ? 'Кликните начало, затем цепочку точек' : 'Кликните начало, затем конец стены'}
      </p>

      {/* Chain mode toggle */}
      <label className="flex items-center gap-2 mb-2 cursor-pointer">
        <input
          type="checkbox"
          checked={chainMode}
          onChange={(e) => onChainModeChange(e.target.checked)}
          className="w-3.5 h-3.5 accent-gray-800"
        />
        <Link2 className="w-3.5 h-3.5 text-gray-600" />
        <span className="text-[10px] text-gray-600">Цепочка стен</span>
      </label>

      <div className="space-y-1">
        <span className="text-[10px] text-gray-500 uppercase">Толщина</span>
        <div className="flex flex-wrap gap-1">
          {WALL_THICKNESS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => onThicknessChange(opt.value)}
              className={`px-2 py-1 text-[10px] rounded border transition-colors ${
                thickness === opt.value
                  ? 'bg-gray-800 text-white border-gray-800'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <div className="w-full h-4 bg-[#b8b8b8] border border-[#707070]" style={{
          backgroundImage: 'repeating-linear-gradient(-45deg, transparent, transparent 3px, #888888 3px, #888888 4px)',
        }} />
        <span className="text-[10px] text-gray-500 whitespace-nowrap">{thickness} см</span>
      </div>
    </div>
  );
}
