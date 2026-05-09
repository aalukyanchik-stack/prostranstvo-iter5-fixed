import { X } from 'lucide-react';

interface ScaleSetupProps {
  showDialog: boolean;
  inputValue: string;
  onInputChange: (v: string) => void;
  onApply: () => void;
  onCancel: () => void;
  pixelDistance: number | null;
}

export default function ScaleSetup({
  showDialog,
  inputValue,
  onInputChange,
  onApply,
  onCancel,
  pixelDistance,
}: ScaleSetupProps) {
  if (!showDialog) return null;

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-[60]">
      <div className="bg-[#f0ebe3] rounded-xl shadow-2xl p-5 w-80">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-[#4a4a4a]">Настройка масштаба</h3>
          <button onClick={onCancel} className="text-[#8a9a82] hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        {pixelDistance !== null ? (
          <>
            <p className="text-xs text-[#8a8a8a] mb-3">
              Выбрано расстояние: <strong>{pixelDistance.toFixed(1)} px</strong>
            </p>
            <label className="block text-xs text-[#4a4a4a] mb-1.5">
              Введите реальное расстояние (в см):
            </label>
            <input
              type="number"
              value={inputValue}
              onChange={(e) => onInputChange(e.target.value)}
              placeholder="например, 520"
              className="w-full px-3 py-2 border border-[#d5d0c8] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#c5d0c8] mb-4"
              autoFocus
              onKeyDown={(e) => { if (e.key === 'Enter') onApply(); }}
            />
            <div className="flex gap-2">
              <button
                onClick={onApply}
                className="flex-1 py-2 bg-[#5a6a52] text-white text-xs rounded-lg hover:bg-[#4a5a42] transition-colors"
              >
                Применить
              </button>
              <button
                onClick={onCancel}
                className="flex-1 py-2 bg-[#f0ede8] text-[#4a4a4a] text-xs rounded-lg hover:bg-[#c5d1be] transition-colors"
              >
                Отмена
              </button>
            </div>
          </>
        ) : (
          <p className="text-xs text-[#8a8a8a]">Кликните две точки на плане...</p>
        )}
      </div>
    </div>
  );
}
