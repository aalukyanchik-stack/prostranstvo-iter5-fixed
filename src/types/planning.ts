// ============================================
// PROSTRANSTVO Planner v2 — Type Definitions
// ============================================

export type LayerType = 'walls' | 'furniture' | 'electricity' | 'plumbing' | 'lighting' | 'floors';

export type ToolType =
  | 'wall'
  | 'partition'
  | 'measure'
  | 'marker'
  | 'furniture'
  | 'door'
  | 'window'
  | 'opening'
  | 'balcony'
  | 'stairs'
  | 'column'
  | 'calibrate'
  | 'upload'
  | 'utility'
  | 'socket'
  | 'lighting'
  | 'switch';

export type FurnitureType =
  | 'sofa'
  | 'bed'
  | 'wardrobe'
  | 'table'
  | 'chair'
  | 'fridge'
  | 'stove'
  | 'sink'
  | 'toilet'
  | 'bathtub'
  | 'shower';

export type MarkerType =
  | 'socket'
  | 'switch'
  | 'chandelier'
  | 'light'
  | 'towelRail'
  | 'radiator';

// --- Socket types (new in dist #137) ---

export type SocketType = 'standard' | 'wire220v' | 'panel';

export interface SocketItem {
  type: SocketType;
  label: string;
  icon: string;
}

export const SOCKET_ITEMS: SocketItem[] = [
  { type: 'standard', label: 'Стандартная розетка', icon: '◉' },
  { type: 'wire220v', label: 'Вывод провода 220В', icon: '◎' },
  { type: 'panel', label: 'Встр. электрощиток', icon: '⬛' },
];

// --- Light types (new in dist #137) ---

export type LightType = 'chandelier' | 'ceiling' | 'pendant' | 'led' | 'recessed';

export interface LightItem {
  type: LightType;
  label: string;
  icon: string;
}

export const LIGHT_ITEMS: LightItem[] = [
  { type: 'chandelier', label: 'Потолочная люстра', icon: '💡' },
  { type: 'ceiling', label: 'Потолочный светильник', icon: '💡' },
  { type: 'pendant', label: 'Подвесной светильник', icon: '🏮' },
  { type: 'led', label: 'Светодиодная подсветка', icon: '▭' },
  { type: 'recessed', label: 'Светильник встраиваемый', icon: '○' },
];

// --- Switch types (new in dist #137) ---

export type SwitchKind = 'single' | 'double';

export interface SwitchItem {
  type: SwitchKind;
  label: string;
  icon: string;
}

export const SWITCH_ITEMS: SwitchItem[] = [
  { type: 'single', label: '1-клавишный выключатель', icon: '▢' },
  { type: 'double', label: '2-клавишный выключатель', icon: '▢▢' },
];

export type UtilityType =
  | 'radiator'
  | 'hotWaterStack'
  | 'coldWaterStack'
  | 'sewageStack'
  | 'kitchenVent'
  | 'ventOutlet'
  | 'sewageRiser'
  | 'hotWaterRiser'
  | 'coldWaterRiser'
  | 'plumbingRiser';

export interface UtilityItem {
  type: UtilityType;
  label: string;
  code: string;
  color: string;
}

export const UTILITY_ITEMS: UtilityItem[] = [
  { type: 'radiator', label: 'Радиатор', code: 'Рад', color: '#c75b39' },
  { type: 'hotWaterStack', label: 'Гор.вода', code: 'ГВ', color: '#c75b39' },
  { type: 'coldWaterStack', label: 'Хол.вода', code: 'ХВ', color: '#4a7cb5' },
  { type: 'sewageStack', label: 'Канализация', code: 'К', color: '#555555' },
  { type: 'kitchenVent', label: 'Кух.вытяжка', code: 'Выт', color: '#888888' },
  { type: 'ventOutlet', label: 'Вентиляция', code: 'Вент', color: '#7a7a7a' },
  { type: 'sewageRiser', label: 'Канал. стояк', code: 'КС', color: '#555555' },
  { type: 'hotWaterRiser', label: 'Стояк ГВС', code: 'ГВС', color: '#c75b39' },
  { type: 'coldWaterRiser', label: 'Стояк ХВС', code: 'ХВС', color: '#4a7cb5' },
  { type: 'plumbingRiser', label: 'Сантех. стояк', code: 'СС', color: '#777777' },
];

export type ElementType = 'furniture' | 'marker' | 'wall' | 'door' | 'window' | 'utility' | 'lighting' | 'switch' | 'socket';

export type Rotation = 0 | 90 | 180 | 270;

// --- Viewport (zoom + pan) ---

export interface Viewport {
  zoom: number;     // zoom multiplier (1.0 = 100%)
  offsetX: number;  // pan X in screen pixels
  offsetY: number;  // pan Y in screen pixels
}

// --- Geometry ---

export interface Point {
  x: number;
  y: number;
}

// --- Wall (новый тип для рисования стен) ---

export type PartitionType = 'solid' | 'demolition';

// --- Wall materials (new in dist #137) ---

export type WallMaterial = 'aerocrete' | 'brick' | 'drywall' | 'glass' | 'slats' | 'box' | 'demo';

export interface WallMaterialDef {
  type: WallMaterial;
  label: string;
  color: string;       // fill color
  strokeColor: string; // stroke color
  hatchColor?: string; // optional hatch color
}

export const WALL_MATERIALS: WallMaterialDef[] = [
  { type: 'aerocrete', label: 'Пеноблок', color: '#c4b9a8', strokeColor: '#a89980' },
  { type: 'brick', label: 'Кирпич', color: '#c17d5f', strokeColor: '#a06040', hatchColor: '#d4957a' },
  { type: 'drywall', label: 'Гипсокартон', color: '#e8e0d4', strokeColor: '#c8c0b4', hatchColor: '#ddd5c9' },
  { type: 'glass', label: 'Стекло', color: 'rgba(180, 210, 230, 0.4)', strokeColor: '#7aa8c4' },
  { type: 'slats', label: 'Реечная', color: '#b8b0a4', strokeColor: '#989080', hatchColor: '#c8c0b4' },
  { type: 'box', label: 'Гипс. короб', color: '#ddd5c9', strokeColor: '#bdb5a9', hatchColor: '#cdc5b9' },
  { type: 'demo', label: 'Демонтаж', color: '#ff6666', strokeColor: '#cc3333', hatchColor: '#ff9999' },
];

export type WallKind = 'wall' | 'partition';

export interface WallElement {
  id: string;
  type: 'wall';
  start: Point;      // world coordinates (cm)
  end: Point;        // world coordinates (cm)
  thickness: number; // cm (default: 10-40 cm)
  layer: 'walls';
  partitionType?: PartitionType;
  wallKind?: WallKind;       // 'wall' or 'partition' (new)
  material?: WallMaterial;   // material type (new)
}

// --- Door / Window (проёмы в стенах) ---

export interface OpeningElement {
  id: string;
  type: 'door' | 'window';
  wallId: string;    // ID стены, в которой проём
  position: number;  // 0..1 — позиция вдоль стены
  width: number;     // cm — ширина проёма
  swing: 'left' | 'right';  // сторона петель (левая/правая)
  swingDir: 'inside' | 'outside';  // направление открывания (внутрь/наружу)
  layer: 'walls';
}

// --- Measure ---

export interface MeasureLine {
  id: string;
  start: Point;   // world coordinates (cm)
  end: Point;     // world coordinates (cm)
  distance: number; // cm
}

// --- Plan Element (мебель + маркеры) ---

export interface PlanElement {
  id: string;
  type: ElementType;
  subType: FurnitureType | MarkerType | UtilityType | SocketType | LightType | SwitchKind;
  x: number;        // cm, world coordinates
  y: number;        // cm, world coordinates
  width: number;    // cm, real-world size
  height: number;   // cm, real-world size
  rotation: Rotation;
  layer: LayerType;
  lightNumber?: number;      // for lighting numbering (new)
  linkedLights?: number[];   // for switch-to-light linking (new)
}

// --- Full Plan Data ---

export interface PlanData {
  backgroundImage: string | null;  // base64 photo
  backgroundOpacity: number;       // 0..1
  scale: number | null;            // px per cm
  viewport: Viewport;
  elements: PlanElement[];
  walls: WallElement[];
  openings: OpeningElement[];
  measures: MeasureLine[];
  layers: Record<LayerType, boolean>;
}

// --- Furniture definitions ---

export interface FurnitureItem {
  type: FurnitureType;
  label: string;
  defaultWidth: number;   // cm
  defaultHeight: number;  // cm
  icon: string;
}

export const FURNITURE_ITEMS: FurnitureItem[] = [
  { type: 'sofa', label: 'Диван', defaultWidth: 200, defaultHeight: 90, icon: '🛋️' },
  { type: 'bed', label: 'Кровать', defaultWidth: 160, defaultHeight: 200, icon: '🛏️' },
  { type: 'wardrobe', label: 'Шкаф', defaultWidth: 120, defaultHeight: 60, icon: '🚪' },
  { type: 'table', label: 'Стол', defaultWidth: 140, defaultHeight: 80, icon: '🍽️' },
  { type: 'chair', label: 'Стул', defaultWidth: 45, defaultHeight: 45, icon: '🪑' },
  { type: 'fridge', label: 'Холодильник', defaultWidth: 60, defaultHeight: 60, icon: '❄️' },
  { type: 'stove', label: 'Плита', defaultWidth: 60, defaultHeight: 60, icon: '🔥' },
  { type: 'sink', label: 'Раковина', defaultWidth: 50, defaultHeight: 40, icon: '🚿' },
  { type: 'toilet', label: 'Унитаз', defaultWidth: 40, defaultHeight: 70, icon: '🚽' },
  { type: 'bathtub', label: 'Ванна', defaultWidth: 70, defaultHeight: 150, icon: '🛁' },
  { type: 'shower', label: 'Душ', defaultWidth: 90, defaultHeight: 90, icon: '🚿' },
];

// --- Marker definitions ---

export interface MarkerItem {
  type: MarkerType;
  label: string;
  icon: string;
}

export const MARKER_ITEMS: MarkerItem[] = [
  { type: 'socket', label: 'Розетка', icon: '⚡' },
  { type: 'switch', label: 'Выключатель', icon: '🔲' },
  { type: 'chandelier', label: 'Люстра', icon: '💡' },
  { type: 'light', label: 'Светильник', icon: '🔦' },
  { type: 'towelRail', label: 'Полотенцесушитель', icon: '♨️' },
  { type: 'radiator', label: 'Радиатор', icon: '🔥' },
];

// --- Layer definitions ---

export interface LayerDef {
  id: LayerType;
  label: string;
}

export const LAYERS: LayerDef[] = [
  { id: 'walls', label: 'Стены' },
  { id: 'furniture', label: 'Мебель' },
  { id: 'electricity', label: 'Электрика' },
  { id: 'plumbing', label: 'Сантехника' },
  { id: 'lighting', label: 'Освещение' },
  { id: 'floors', label: 'Полы' },
];

export const DEFAULT_LAYERS: Record<LayerType, boolean> = {
  walls: true,
  furniture: true,
  electricity: true,
  plumbing: true,
  lighting: true,
  floors: true,
};

// --- Wall tool ---

export const DEFAULT_WALL_THICKNESS = 20; // cm

export const WALL_THICKNESS_OPTIONS = [
  { label: '10 см', value: 10 },
  { label: '15 см', value: 15 },
  { label: '20 см', value: 20 },
  { label: '25 см', value: 25 },
  { label: '30 см', value: 30 },
  { label: '40 см', value: 40 },
];

// --- Grid ---

export const GRID_STEP_CM = 10; // 10 cm grid step

// --- Colors (Remplanner-inspired) ---

export const COLORS = {
  canvasBg: '#f7f5f2',
  gridLine: '#d4d0c8',
  gridLineMajor: '#b8b4ac',
  wallFill: '#a8a8a8',
  wallStroke: '#888888',
  wallHatch: '#909090',
  furnitureFill: 'rgba(139, 157, 131, 0.4)',
  furnitureStroke: '#8b9d83',
  furnitureSelected: '#5a7a52',
  markerBase: '#8b9d83',
  measureLine: '#1a1a1a',
  measureText: '#1a1a1a',
  sidebarBg: '#2a2a2a',
  sidebarIcon: '#888888',
  sidebarIconActive: '#ffffff',
  tabActive: '#ffffff',
  tabInactive: '#888888',
  accent: '#e6a817',
  snapLine: '#4caf50',
  angleText: '#4caf50',
};
