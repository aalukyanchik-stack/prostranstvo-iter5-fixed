import { useState, useCallback, useEffect } from 'react';

export interface ContextMenuItem {
  id: string;
  label: string;
  icon?: string;
  danger?: boolean;
}

export interface OpeningMeta {
  swing: 'left' | 'right';
  swingDir: 'inside' | 'outside';
}

export interface ContextMenuState {
  visible: boolean;
  x: number;
  y: number;
  targetId: string | null;
  targetType: 'element' | 'wall' | 'canvas' | 'opening' | null;
  items: ContextMenuItem[];
  widthInput?: { current: number } | null;
  openingMeta?: OpeningMeta | null;
}

export interface ContextMenuApi {
  menu: ContextMenuState;
  show: (x: number, y: number, targetId: string | null, targetType: 'element' | 'wall' | 'canvas' | 'opening', elementSubType?: string) => void;
  showOpeningMenu: (x: number, y: number, targetId: string, currentWidth: number, meta: OpeningMeta) => void;
  showFurnitureMenu: (x: number, y: number, targetId: string, width: number, height: number) => void;
  hide: () => void;
}

const ELEMENT_MENU: ContextMenuItem[] = [
  { id: 'rotate', label: 'Повернуть', icon: '↻' },
  { id: 'resize', label: 'Изменить размер...', icon: '□' },
  { id: 'sep1', label: '---' },
  { id: 'delete', label: 'Удалить', icon: '🗑', danger: true },
];

const WALL_MENU: ContextMenuItem[] = [
  { id: 'thickness', label: 'Толщина стены...', icon: '═' },
  { id: 'sep1', label: '---' },
  { id: 'delete', label: 'Удалить', icon: '🗑', danger: true },
];

const CANVAS_MENU: ContextMenuItem[] = [
  { id: 'zoomIn', label: 'Приблизить', icon: '+' },
  { id: 'zoomOut', label: 'Отдалить', icon: '−' },
  { id: 'sep1', label: '---' },
  { id: 'fitView', label: 'По размеру экрана', icon: '⤢' },
];

export function getFurnitureMenu(width: number, height: number): ContextMenuItem[] {
  return [
    { id: 'info', label: `${Math.round(width)} x ${Math.round(height)} см`, icon: '📐' },
    { id: 'sep1', label: '---' },
    { id: 'resize80', label: 'Уменьшить (-20%)', icon: '◱' },
    { id: 'resize120', label: 'Увеличить (+20%)', icon: '□' },
    { id: 'sep2', label: '---' },
    { id: 'rotate', label: 'Повернуть 90°', icon: '↻' },
    { id: 'sep3', label: '---' },
    { id: 'delete', label: 'Удалить', icon: '🗑', danger: true },
  ];
}

export function useContextMenu(): ContextMenuApi {
  const [menu, setMenu] = useState<ContextMenuState>({
    visible: false,
    x: 0,
    y: 0,
    targetId: null,
    targetType: null,
    items: [],
    widthInput: null,
    openingMeta: null,
  });

  const show = useCallback(
    (x: number, y: number, targetId: string | null, targetType: 'element' | 'wall' | 'canvas' | 'opening', _elementSubType?: string) => {
      let items: ContextMenuItem[] = [];
      if (targetType === 'element') items = ELEMENT_MENU;
      else if (targetType === 'wall') items = WALL_MENU;
      else if (targetType === 'opening') items = [];
      else items = CANVAS_MENU;

      setMenu({ visible: true, x, y, targetId, targetType, items, widthInput: null, openingMeta: null });
    },
    []
  );

  const showOpeningMenu = useCallback(
    (x: number, y: number, targetId: string, currentWidth: number, meta: OpeningMeta) => {
      const sideLabel = meta.swing === 'left' ? 'влево' : 'вправо';
      const dirLabel = meta.swingDir === 'inside' ? 'внутрь' : 'наружу';
      const items: ContextMenuItem[] = [
        { id: 'setWidth', label: 'Ширина...', icon: '▬' },
        { id: 'sep1', label: '---' },
        { id: 'flipSide', label: `Сторона: ${sideLabel}`, icon: '⇄' },
        { id: 'flipDir', label: `Направление: ${dirLabel}`, icon: '↷' },
        { id: 'sep2', label: '---' },
        { id: 'delete', label: 'Удалить', icon: '🗑', danger: true },
      ];
      setMenu({
        visible: true, x, y,
        targetId, targetType: 'opening',
        items,
        widthInput: { current: currentWidth },
        openingMeta: meta,
      });
    },
    []
  );

  const showFurnitureMenu = useCallback(
    (x: number, y: number, targetId: string, width: number, height: number) => {
      setMenu({
        visible: true, x, y,
        targetId, targetType: 'element',
        items: getFurnitureMenu(width, height),
        widthInput: null,
        openingMeta: null,
      });
    },
    []
  );

  const hide = useCallback(() => {
    setMenu((prev) => ({ ...prev, visible: false, widthInput: null }));
  }, []);

  useEffect(() => {
    if (!menu.visible) return;
    const handleClick = () => hide();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hide();
    };
    const timer = setTimeout(() => {
      window.addEventListener('click', handleClick);
      window.addEventListener('keydown', handleKey);
    }, 100);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('click', handleClick);
      window.removeEventListener('keydown', handleKey);
    };
  }, [menu.visible, hide]);

  return { menu, show, showOpeningMenu, showFurnitureMenu, hide };
}
