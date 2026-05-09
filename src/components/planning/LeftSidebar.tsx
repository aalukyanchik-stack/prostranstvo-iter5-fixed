import {
  DoorOpen,
  AppWindow,
  Ruler,
  Armchair,
  Trash2,
  Grid3X3,
  Upload,
  ZoomIn,
  ZoomOut,
  X,
  Link2,
  Lightbulb,
  ToggleLeft,
  Plug,
  Image,
  Columns,
} from 'lucide-react';
import type { ToolType, FurnitureType, MarkerType, SocketType, LightType, SwitchKind, WallMaterial, WallKind } from '@/types/planning';
import { FURNITURE_ITEMS, UTILITY_ITEMS, WALL_THICKNESS_OPTIONS, SOCKET_ITEMS, LIGHT_ITEMS, SWITCH_ITEMS, WALL_MATERIALS } from '@/types/planning';
import { useState } from 'react';

interface ToolDef {
  id: ToolType;
  icon: React.ReactNode;
  label: string;
}

const MAIN_TOOLS: ToolDef[] = [
  { id: 'upload', icon: <Image className="w-5 h-5" />, label: 'Исходный' },
  { id: 'partition', icon: <Columns className="w-5 h-5" />, label: 'Перегородки' },
  { id: 'measure', icon: <Ruler className="w-5 h-5" />, label: 'Линейка' },
  { id: 'furniture', icon: <Armchair className="w-5 h-5" />, label: 'Мебель' },
  { id: 'socket', icon: <Plug className="w-5 h-5" />, label: 'Розетки' },
  { id: 'lighting', icon: <Lightbulb className="w-5 h-5" />, label: 'Свет' },
  { id: 'switch', icon: <ToggleLeft className="w-5 h-5" />, label: 'Выкл' },
];

interface LeftSidebarProps {
  activeTool: ToolType;
  onToolChange: (tool: ToolType) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onToggleGrid: () => void;
  showGrid: boolean;
  onDelete: () => void;
  wallThickness?: number;
  onWallThicknessChange?: (t: number) => void;
  wallChainMode?: boolean;
  onWallChainModeChange?: (v: boolean) => void;
  onWallCancel?: () => void;
  onFurnitureDragStart?: (type: FurnitureType, width: number, height: number) => void;
  activeMarkerType?: MarkerType | null;
  onSelectMarkerType?: (type: MarkerType) => void;
  onUploadPlan?: () => void;
  backgroundImage?: string | null;
  backgroundOpacity?: number;
  onOpacityChange?: (v: number) => void;
  calibrationHint?: { title: string; desc: string } | null;
  calibrationStep?: number;
  onCancelCalibration?: () => void;
  onRecalibrate?: () => void;
  onRemovePlan?: () => void;
  activeSocketType?: SocketType | null;
  onSelectSocketType?: (type: SocketType) => void;
  activeLightType?: LightType | null;
  onSelectLightType?: (type: LightType) => void;
  activeSwitchType?: SwitchKind | null;
  onSelectSwitchType?: (type: SwitchKind) => void;
  selectedLightNumber?: number | null;
  onSelectLightNumber?: (n: number) => void;
  lightingElements?: Array<{ id: string; lightNumber?: number }>;
  wallMaterial?: WallMaterial;
  onWallMaterialChange?: (m: WallMaterial) => void;
  wallKind?: WallKind;
  onWallKindChange?: (k: WallKind) => void;
  showWallDimensions?: boolean;
  onToggleWallDimensions?: () => void;
}

export default function LeftSidebar({
  activeTool, onToolChange, onZoomIn, onZoomOut, onToggleGrid, showGrid, onDelete,
  wallThickness = 20, onWallThicknessChange, wallChainMode = false, onWallChainModeChange, onWallCancel,
  onFurnitureDragStart, onUploadPlan, backgroundImage, backgroundOpacity = 1, onOpacityChange,
  calibrationHint, calibrationStep, onCancelCalibration, onRecalibrate, onRemovePlan,
  activeSocketType, onSelectSocketType, activeLightType, onSelectLightType,
  activeSwitchType, onSelectSwitchType, selectedLightNumber, onSelectLightNumber,
  lightingElements = [], wallMaterial = 'aerocrete', onWallMaterialChange,
  wallKind = 'wall', onWallKindChange, showWallDimensions = false, onToggleWallDimensions,
}: LeftSidebarProps) {
  const [hoveredTool, setHoveredTool] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'plan' | 'walls' | 'commun' | 'doors' | 'windows'>('plan');

  const showUploadDetail = activeTool === 'upload' || activeTool === 'calibrate';
  const showFurnitureDetail = activeTool === 'furniture' && onFurnitureDragStart;
  const showSocketDetail = activeTool === 'socket';
  const showLightingDetail = activeTool === 'lighting';
  const showSwitchDetail = activeTool === 'switch';
  const showMeasureDetail = activeTool === 'measure';
  const isPartition = activeTool === 'partition';

  return (
    <div className="flex shrink-0 h-full select-none">
      <div className="flex flex-col items-center w-[56px] bg-[#f0ede8] py-2">
        <div className="flex flex-col items-center gap-0.5">
          {MAIN_TOOLS.map((tool) => (
            <button key={tool.id} onClick={() => onToolChange(tool.id)}
              onMouseEnter={() => setHoveredTool(tool.id)} onMouseLeave={() => setHoveredTool(null)}
              className={`relative flex flex-col items-center justify-center w-12 py-1.5 rounded-md transition-all ${(activeTool === tool.id || (tool.id === 'upload' && activeTool === 'calibrate')) ? 'bg-[#8b9a7d] text-white' : 'text-[#7a7a7a] hover:text-[#4a4a4a] hover:bg-[#d8d5ce]'}`}>
              {tool.icon}
              <span className={`text-[9px] mt-0.5 ${activeTool === tool.id ? 'text-white' : 'text-[#8a8a8a]'}`}>{tool.label}</span>
              {hoveredTool === tool.id && <span className="absolute left-14 bg-[#4a4a4a] text-white text-[10px] px-2 py-1 rounded z-50">{tool.label}</span>}
            </button>
          ))}
        </div>
        <div className="w-10 h-px bg-[#d5d0c8] my-1.5" />
        <div className="flex flex-col items-center gap-0.5">
          <button onClick={onToggleGrid} className={`flex flex-col items-center w-12 py-1.5 rounded-md ${showGrid ? 'bg-[#8b9a7d] text-white' : 'text-[#7a7a7a] hover:bg-[#d8d5ce]'}`}><Grid3X3 className="w-5 h-5" /><span className="text-[9px]">Сетка</span></button>
          <button onClick={onZoomIn} className="flex flex-col items-center w-12 py-1.5 rounded-md text-[#7a7a7a] hover:bg-[#d8d5ce]"><ZoomIn className="w-5 h-5" /><span className="text-[9px]">+</span></button>
          <button onClick={onZoomOut} className="flex flex-col items-center w-12 py-1.5 rounded-md text-[#7a7a7a] hover:bg-[#d8d5ce]"><ZoomOut className="w-5 h-5" /><span className="text-[9px]">−</span></button>
          <button onClick={onDelete} className="flex flex-col items-center w-12 py-1.5 rounded-md text-[#7a7a7a] hover:text-red-500 hover:bg-[#d8d5ce]"><Trash2 className="w-5 h-5" /><span className="text-[9px]">Del</span></button>
        </div>
      </div>

      <div className="w-[180px] bg-[#e8e5df] border-l border-[#d5d0c8] flex flex-col overflow-y-auto py-2 px-2">
        {calibrationHint && (
          <div className="mb-3 bg-[#8b9a7d] rounded-lg p-2.5 text-white">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold">{calibrationHint.title}</span>
              {onCancelCalibration && <button onClick={onCancelCalibration} className="text-white/70 hover:text-white"><X className="w-3 h-3" /></button>}
            </div>
            <p className="text-[10px] text-white/90">{calibrationHint.desc}</p>
            {calibrationStep && <div className="flex gap-1 mt-1.5">{[1,2,3].map(s => <div key={s} className={`h-1 flex-1 rounded-full ${s <= calibrationStep ? 'bg-white' : 'bg-white/30'}`} />)}</div>}
          </div>
        )}

        {showUploadDetail && (
          <div className="mb-3">
            <div className="mb-3 text-[10px] text-[#8a8a8a] leading-relaxed">
              <p className="mb-1"><span className="font-bold text-[#6a6a6a]">1.</span> Загрузите план, выберите масштаб</p>
              <p className="mb-1"><span className="font-bold text-[#6a6a6a]">2.</span> Установите масштаб (укажите расстояние)</p>
              <p><span className="font-bold text-[#6a6a6a]">3.</span> Начинайте проектировать</p>
            </div>
            <div className="flex gap-0.5 mb-2">
              {[{id:'plan',l:'План'},{id:'walls',l:'Стены'},{id:'commun',l:'Коммун'},{id:'doors',l:'Двери'},{id:'windows',l:'Окна'}].map(t => (
                <button key={t.id} onClick={() => setActiveTab(t.id as any)} className={`px-1.5 py-0.5 text-[9px] rounded ${activeTab===t.id?'bg-[#8b9a7d] text-white':'text-[#8a8a8a] hover:bg-[#d8d5ce]'}`}>{t.l}</button>
              ))}
            </div>
            {activeTab === 'plan' && (
              <div className="space-y-1">
                <button onClick={onUploadPlan} className="w-full flex items-center gap-2 px-2 py-1.5 rounded bg-[#8b9a7d] text-white text-[10px]"><Upload className="w-3.5 h-3.5" /><span>Загрузить план</span></button>
                {backgroundImage && onRecalibrate && <button onClick={onRecalibrate} className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-[10px] bg-[#f0ede8]"><Ruler className="w-3.5 h-3.5" /><span>Перекалибровка</span></button>}
                {backgroundImage && onRemovePlan && <button onClick={onRemovePlan} className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-[10px] text-red-500 bg-[#f0ede8]"><Trash2 className="w-3.5 h-3.5" /><span>Удалить план</span></button>}
                {backgroundImage && onOpacityChange && <div className="mt-2"><span className="text-[10px] text-[#8a8a8a]">Прозрачность</span><div className="flex items-center gap-2"><input type="range" min={0} max={1} step={0.05} value={backgroundOpacity} onChange={e => onOpacityChange(parseFloat(e.target.value))} className="flex-1" /><span className="text-[10px] w-8 text-right">{Math.round(backgroundOpacity*100)}%</span></div></div>}
                <div className="mt-2 text-[9px] text-[#aaa]">Сохранение: данные сохраняются автоматически в localStorage</div>
              </div>
            )}
            {activeTab === 'walls' && (
              <div className="space-y-2">
                <div><span className="text-[10px] text-[#8a8a8a]">Тип стены</span><select value={wallKind} onChange={e => onWallKindChange?.(e.target.value as WallKind)} className="w-full text-[10px] border rounded px-2 py-1 bg-white"><option value="wall">Стена</option><option value="partition">Перегородка</option></select></div>
                <div><span className="text-[10px] text-[#8a8a8a]">Толщина</span><div className="grid grid-cols-3 gap-1">{WALL_THICKNESS_OPTIONS.map(o => <button key={o.value} onClick={() => onWallThicknessChange?.(o.value)} className={`px-1 py-0.5 text-[9px] rounded border ${wallThickness===o.value?'bg-[#8b9a7d] text-white':'bg-[#f0ede8]'}`}>{o.label}</button>)}</div></div>
                {onWallChainModeChange && <label className="flex items-center gap-1.5"><input type="checkbox" checked={wallChainMode} onChange={e => onWallChainModeChange(e.target.checked)} className="w-3 h-3" /><Link2 className="w-3 h-3" /><span className="text-[10px]">Цепочка</span></label>}
                {onToggleWallDimensions && <label className="flex items-center gap-1.5"><input type="checkbox" checked={showWallDimensions} onChange={onToggleWallDimensions} className="w-3 h-3" /><Ruler className="w-3 h-3" /><span className="text-[10px]">Размеры стен</span></label>}
                <div><span className="text-[10px] text-[#8a8a8a]">Материал</span><div className="space-y-0.5">{WALL_MATERIALS.map(m => <label key={m.type} className="flex items-center gap-1.5"><input type="radio" name="wm" checked={wallMaterial===m.type} onChange={() => onWallMaterialChange?.(m.type)} className="w-3 h-3" /><span className="text-[10px]">{m.label}</span></label>)}</div></div>
              </div>
            )}
            {activeTab === 'commun' && (
              <div><span className="text-[11px] font-medium">Коммуникации</span><div className="space-y-0.5 mt-1">{UTILITY_ITEMS.map(u => <div key={u.type} draggable onDragStart={e => {e.dataTransfer.setData('utility/type',u.type);e.dataTransfer.setData('utility/width',u.type==='radiator'?'80':'32');e.dataTransfer.setData('utility/height',u.type==='radiator'?'30':'32');e.dataTransfer.effectAllowed='copy';}} className="flex items-center gap-2 px-1.5 py-1 rounded bg-[#f0ede8] cursor-grab"><div className="w-3.5 h-3.5 rounded-full" style={{backgroundColor:u.color}}/><span className="text-[10px]">{u.label}</span></div>)}</div></div>
            )}
            {activeTab === 'doors' && <div className="space-y-2"><span className="text-[11px] font-medium">Двери</span><button onClick={() => onToolChange('door' as ToolType)} className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-[10px] ${activeTool===('door' as ToolType)?'bg-[#8b9a7d] text-white':'bg-[#f0ede8]'}`}><DoorOpen className="w-4 h-4" /><span>Установить дверь</span></button></div>}
            {activeTab === 'windows' && <div className="space-y-2"><span className="text-[11px] font-medium">Окна</span><button onClick={() => onToolChange('window' as ToolType)} className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-[10px] ${activeTool===('window' as ToolType)?'bg-[#8b9a7d] text-white':'bg-[#f0ede8]'}`}><AppWindow className="w-4 h-4" /><span>Установить окно</span></button></div>}
          </div>
        )}

        {isPartition && (
          <div className="space-y-2">
            <div className="flex items-center justify-between"><span className="text-[11px] font-medium">Перегородки</span>{onWallCancel && <button onClick={onWallCancel}><X className="w-3 h-3" /></button>}</div>
            <p className="text-[10px] text-[#8a8a8a]">Клик за кликом для рисования</p>
            <div><span className="text-[10px] text-[#8a8a8a]">Толщина</span><div className="grid grid-cols-3 gap-1">{WALL_THICKNESS_OPTIONS.map(o => <button key={o.value} onClick={() => onWallThicknessChange?.(o.value)} className={`px-1 py-0.5 text-[9px] rounded border ${wallThickness===o.value?'bg-[#8b9a7d] text-white':'bg-[#f0ede8]'}`}>{o.label}</button>)}</div></div>
            <div><span className="text-[10px] text-[#8a8a8a]">Материал</span><div className="space-y-0.5">{WALL_MATERIALS.map(m => <label key={m.type} className="flex items-center gap-1.5"><input type="radio" name="pm" checked={wallMaterial===m.type} onChange={() => onWallMaterialChange?.(m.type)} className="w-3 h-3" /><span className="text-[10px]">{m.label}</span></label>)}</div></div>
          </div>
        )}

        {activeTool === 'wall' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between"><span className="text-[11px] font-medium">Стена</span>{onWallCancel && <button onClick={onWallCancel}><X className="w-3 h-3" /></button>}</div>
            <p className="text-[10px] text-[#8a8a8a]">{wallChainMode ? 'Цепочка' : 'Кликните начало и конец'}</p>
            {onWallChainModeChange && <label className="flex items-center gap-1.5"><input type="checkbox" checked={wallChainMode} onChange={e => onWallChainModeChange(e.target.checked)} className="w-3 h-3" /><Link2 className="w-3 h-3" /><span className="text-[10px]">Цепочка</span></label>}
            <div><span className="text-[10px] text-[#8a8a8a]">Толщина</span><div className="grid grid-cols-3 gap-1">{WALL_THICKNESS_OPTIONS.map(o => <button key={o.value} onClick={() => onWallThicknessChange?.(o.value)} className={`px-1 py-0.5 text-[9px] rounded border ${wallThickness===o.value?'bg-[#8b9a7d] text-white':'bg-[#f0ede8]'}`}>{o.label}</button>)}</div></div>
          </div>
        )}

        {showMeasureDetail && <div><span className="text-[11px] font-medium">Линейка</span><p className="text-[10px] text-[#8a8a8a]">Кликните начало и конец</p></div>}

        {showFurnitureDetail && (
          <div>
            <span className="text-[11px] font-medium">Мебель</span>
            <p className="text-[10px] text-[#8a8a8a] mb-2">Кликните для размещения</p>
            <div className="grid grid-cols-2 gap-1">{FURNITURE_ITEMS.map(i => <div key={i.type} draggable onDragStart={e => {e.dataTransfer.setData('furniture/type',i.type);e.dataTransfer.setData('furniture/width',String(i.defaultWidth));e.dataTransfer.setData('furniture/height',String(i.defaultHeight));e.dataTransfer.effectAllowed='copy';}} onClick={() => onFurnitureDragStart!(i.type, i.defaultWidth, i.defaultHeight)} className="flex flex-col items-center p-1 rounded bg-[#f0ede8] cursor-grab"><span className="text-base">{i.icon}</span><span className="text-[9px]">{i.label}</span><span className="text-[8px] text-[#8a8a8a]">{i.defaultWidth}x{i.defaultHeight}</span></div>)}</div>
          </div>
        )}

        {showSocketDetail && (
          <div>
            <span className="text-[11px] font-medium">Розетки</span>
            <p className="text-[10px] text-[#8a8a8a] mb-2">Перетащите на план</p>
            <div className="space-y-1">{SOCKET_ITEMS.map(i => (
              <div key={i.type} draggable onDragStart={e => {e.dataTransfer.setData('socket/type',i.type);e.dataTransfer.effectAllowed='copy';}} onClick={() => onSelectSocketType?.(i.type)} className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-[10px] cursor-grab active:cursor-grabbing transition-colors ${activeSocketType===i.type?'bg-[#8b9a7d] text-white':'bg-[#f0ede8] hover:bg-[#d8d5ce]'}`}>
                <span>{i.icon}</span><span>{i.label}</span>
              </div>
            ))}</div>
          </div>
        )}

        {showLightingDetail && (
          <div>
            <span className="text-[11px] font-medium">Освещение</span>
            <p className="text-[10px] text-[#8a8a8a] mb-2">Перетащите на план. Каждому — номер.</p>
            <div className="space-y-1">{LIGHT_ITEMS.map(i => (
              <div key={i.type} draggable onDragStart={e => {e.dataTransfer.setData('lighting/type',i.type);e.dataTransfer.effectAllowed='copy';}} onClick={() => onSelectLightType?.(i.type)} className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-[10px] cursor-grab active:cursor-grabbing transition-colors ${activeLightType===i.type?'bg-[#8b9a7d] text-white':'bg-[#f0ede8] hover:bg-[#d8d5ce]'}`}>
                <span>{i.icon}</span><span>{i.label}</span>
              </div>
            ))}</div>
          </div>
        )}

        {showSwitchDetail && (
          <div>
            <span className="text-[11px] font-medium">Выключатели</span>
            <p className="text-[10px] text-[#8a8a8a] mb-2">Выберите номер светильника, затем перетащите.</p>
            {lightingElements.length > 0 && (
              <div className="mb-2">
                <span className="text-[10px] text-[#8a8a8a]">Номер светильника</span>
                <div className="flex flex-wrap gap-1">{lightingElements.map(le => <button key={le.id} onClick={() => onSelectLightNumber?.(le.lightNumber || 0)} className={`w-7 h-7 rounded text-[10px] transition-colors ${selectedLightNumber===le.lightNumber?'bg-[#8b9a7d] text-white':'bg-[#f0ede8] hover:bg-[#d8d5ce]'}`}>{le.lightNumber || '?'}</button>)}</div>
              </div>
            )}
            <div className="space-y-1">{SWITCH_ITEMS.map(i => (
              <div key={i.type} draggable onDragStart={e => {e.dataTransfer.setData('switch/type',i.type);e.dataTransfer.setData('switch/lightNumber',String(selectedLightNumber||''));e.dataTransfer.effectAllowed='copy';}} onClick={() => onSelectSwitchType?.(i.type)} className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-[10px] cursor-grab active:cursor-grabbing transition-colors ${activeSwitchType===i.type?'bg-[#8b9a7d] text-white':'bg-[#f0ede8] hover:bg-[#d8d5ce]'}`}>
                <span>{i.icon}</span><span>{i.label}</span>
              </div>
            ))}</div>
          </div>
        )}
      </div>
    </div>
  );
}
