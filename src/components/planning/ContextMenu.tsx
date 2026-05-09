import { useState, useRef, useEffect } from 'react';
import type { ContextMenuItem, OpeningMeta } from '@/hooks/useContextMenu';

interface ContextMenuProps {
  visible: boolean;
  x: number;
  y: number;
  items: ContextMenuItem[];
  widthInput?: { current: number } | null;
  openingMeta?: OpeningMeta | null;
  onSelect: (id: string, widthValue?: number) => void;
  onClose: () => void;
}

export default function ContextMenu({ visible, x, y, items, widthInput, openingMeta: _openingMeta, onSelect, onClose }: ContextMenuProps) {
  const [editingWidth, setEditingWidth] = useState(false);
  const [widthValue, setWidthValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (visible) {
      setEditingWidth(false);
      setWidthValue(widthInput ? String(widthInput.current) : '');
    }
  }, [visible, widthInput]);

  useEffect(() => {
    if (editingWidth && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingWidth]);

  if (!visible) return null;

  const handleWidthConfirm = () => {
    const val = parseInt(widthValue, 10);
    if (!isNaN(val) && val >= 30 && val <= 300) {
      onSelect('setWidth', val);
    }
    setEditingWidth(false);
    onClose();
  };

  const handleWidthKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleWidthConfirm();
    if (e.key === 'Escape') {
      setEditingWidth(false);
      onClose();
    }
  };

  return (
    <div
      className="fixed z-[100] bg-[#f0ebe3] rounded-lg shadow-xl border border-[#b8c8b0] py-1 min-w-[200px]"
      style={{ left: x, top: y }}
      onClick={(e) => e.stopPropagation()}
    >
      {items.map((item) => {
        if (item.label === '---') {
          return <div key={item.id} className="h-px bg-[#d5d0c8] my-1" />;
        }
        if (item.id === 'setWidth' && widthInput) {
          if (editingWidth) {
            return (
              <div key={item.id} className="px-3 py-2">
                <div className="text-[11px] text-[#8a8a8a] mb-1">Ширина (см)</div>
                <div className="flex items-center gap-1.5">
                  <input
                    ref={inputRef}
                    type="number"
                    value={widthValue}
                    onChange={(e) => setWidthValue(e.target.value)}
                    onKeyDown={handleWidthKey}
                    className="w-16 border border-[#c5c0b8] rounded px-1.5 py-1 text-sm text-[#4a4a4a] focus:outline-none focus:border-gray-400"
                    min={30}
                    max={300}
                  />
                  <button
                    onClick={handleWidthConfirm}
                    className="px-2 py-1 bg-[#8b9a7d] text-white text-xs rounded hover:bg-[#7a8a6c]"
                  >
                    OK
                  </button>
                  <button
                    onClick={() => { setEditingWidth(false); onClose(); }}
                    className="px-2 py-1 text-[#8a8a8a] text-xs hover:text-[#4a4a4a]"
                  >
                    Отм.
                  </button>
                </div>
                <div className="text-[10px] text-[#8a8a8a] mt-0.5">Текущая: {Math.round(widthInput.current)} см</div>
              </div>
            );
          }
          return (
            <button
              key={item.id}
              onClick={() => setEditingWidth(true)}
              className="w-full text-left px-3 py-2 text-sm flex items-center gap-2 hover:bg-[#f0ede8] transition-colors text-[#4a4a4a]"
            >
              {item.icon && <span className="text-xs">{item.icon}</span>}
              <span>Ширина: <span className="font-semibold">{Math.round(widthInput.current)}</span> см</span>
            </button>
          );
        }
        return (
          <button
            key={item.id}
            onClick={() => {
              onSelect(item.id);
              onClose();
            }}
            className={`w-full text-left px-3 py-2 text-sm flex items-center gap-2 hover:bg-[#f0ede8] transition-colors ${
              item.danger ? 'text-red-600 hover:text-red-700' : 'text-[#4a4a4a]'
            }`}
          >
            {item.icon && <span className="text-xs">{item.icon}</span>}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
