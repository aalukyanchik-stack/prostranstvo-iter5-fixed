import { useCallback, useRef, useState } from 'react';
import type { PlanElement, Point, FurnitureType, MarkerType, WallElement } from '@/types/planning';
import type { Viewport } from '@/types/planning';

interface DragDropState {
  draggingId: string | null;
  dragOffset: Point;
  isDraggingFromPalette: boolean;
  paletteItem: { type: FurnitureType; width: number; height: number } | null;
}

export interface DragDropCallbacks {
  onMoveElement: (id: string, x: number, y: number) => void;
  onAddElement: (element: PlanElement) => void;
  onSelectElement: (id: string | null) => void;
  onSelectWall: (id: string | null) => void;
  onRemoveElement: (id: string) => void;
  onRemoveWall: (id: string) => void;
  onMeasureStart: (point: Point) => void;
  onMeasureMove: (point: Point) => void;
  onMeasureEnd: (point: Point) => void;
  onPlaceMarker: (x: number, y: number) => void;
  onStartWall: (point: Point) => void;
  onUpdateWall: (point: Point) => void;
  onFinishWall: (point: Point) => WallElement | null;
  onViewportPan: (dx: number, dy: number) => void;
  onViewportZoom: (factor: number, mouseX: number, mouseY: number) => void;
  scale: number | null;
  activeTool: string;
  activeMarkerType: MarkerType | null;
  elements: PlanElement[];
  walls: WallElement[];
  hitTestElement: (px: number, py: number, el: PlanElement, toScreen: (wx: number, wy: number) => Point) => boolean;
  hitTestWall: (px: number, py: number, wall: WallElement, toScreen: (wx: number, wy: number) => Point) => boolean;
  selectedElementId: string | null;
  selectedWallId: string | null;
  viewport: React.MutableRefObject<Viewport>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  screenToWorld: (sx: number, sy: number, canvasW: number, canvasH: number, scale: number) => Point;
  isDrawingWall: boolean;
}

export function useDragDrop() {
  const [dragState, setDragState] = useState<DragDropState>({
    draggingId: null,
    dragOffset: { x: 0, y: 0 },
    isDraggingFromPalette: false,
    paletteItem: null,
  });

  const tempMeasureRef = useRef<{ start: Point; end: Point } | null>(null);
  const isMouseDownRef = useRef(false);
  const isPanningRef = useRef(false);
  const panStartRef = useRef<Point>({ x: 0, y: 0 });
  const measureStepRef = useRef<'idle' | 'pointA'>('idle');
  const isDrawingWallRef = useRef(false);

  const tempMeasure = tempMeasureRef.current;

  const getCanvasPoint = useCallback((e: MouseEvent, canvas: HTMLCanvasElement): Point => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }, []);

  const handleMouseDown = useCallback(
    (e: MouseEvent, cb: DragDropCallbacks) => {
      const canvas = cb.canvasRef.current;
      if (!canvas) return;
      const point = getCanvasPoint(e, canvas);
      const canvasW = canvas.width;
      const canvasH = canvas.height;
      const scl = cb.scale || 1;

      // Right button = pan start
      if (e.button === 2) {
        e.preventDefault();
        isPanningRef.current = true;
        panStartRef.current = { x: e.clientX, y: e.clientY };
        return;
      }

      if (e.button !== 0) return; // Only left button for tools
      isMouseDownRef.current = true;

      const worldPoint = cb.screenToWorld(point.x, point.y, canvasW, canvasH, scl);

      // Wall tool
      if (cb.activeTool === 'wall') {
        if (!cb.isDrawingWall) {
          cb.onStartWall(worldPoint);
          isDrawingWallRef.current = true;
        }
        return;
      }

      // Measure tool
      if (cb.activeTool === 'measure') {
        if (measureStepRef.current === 'idle') {
          measureStepRef.current = 'pointA';
          tempMeasureRef.current = { start: worldPoint, end: worldPoint };
          cb.onMeasureStart(worldPoint);
        }
        return;
      }

      // Marker tool
      if (cb.activeTool === 'marker') {
        cb.onPlaceMarker(worldPoint.x, worldPoint.y);
        return;
      }

      // Select tool — check for hit on elements or walls
      if (cb.scale) {
        const toScreen = (wx: number, wy: number): Point => ({
          x: wx * scl * cb.viewport.current.zoom + canvasW / 2 + cb.viewport.current.offsetX,
          y: wy * scl * cb.viewport.current.zoom + canvasH / 2 + cb.viewport.current.offsetY,
        });

        // Check elements first (top to bottom)
        for (let i = cb.elements.length - 1; i >= 0; i--) {
          const el = cb.elements[i];
          if (cb.hitTestElement(point.x, point.y, el, toScreen)) {
            cb.onSelectElement(el.id);
            cb.onSelectWall(null);
            setDragState({
              draggingId: el.id,
              dragOffset: { x: worldPoint.x - el.x, y: worldPoint.y - el.y },
              isDraggingFromPalette: false,
              paletteItem: null,
            });
            return;
          }
        }

        // Check walls
        for (let i = cb.walls.length - 1; i >= 0; i--) {
          const wall = cb.walls[i];
          if (cb.hitTestWall(point.x, point.y, wall, toScreen)) {
            cb.onSelectWall(wall.id);
            cb.onSelectElement(null);
            return;
          }
        }
      }

      // Nothing hit — deselect
      cb.onSelectElement(null);
      cb.onSelectWall(null);
    },
    [getCanvasPoint]
  );

  const handleMouseMove = useCallback(
    (e: MouseEvent, cb: DragDropCallbacks) => {
      const canvas = cb.canvasRef.current;
      if (!canvas) return;
      const point = getCanvasPoint(e, canvas);
      const canvasW = canvas.width;
      const canvasH = canvas.height;
      const scl = cb.scale || 1;

      // Panning
      if (isPanningRef.current) {
        const dx = e.clientX - panStartRef.current.x;
        const dy = e.clientY - panStartRef.current.y;
        cb.onViewportPan(dx, dy);
        panStartRef.current = { x: e.clientX, y: e.clientY };
        return;
      }

      const worldPoint = cb.screenToWorld(point.x, point.y, canvasW, canvasH, scl);

      // Wall tool — update preview
      if (cb.activeTool === 'wall') {
        cb.onUpdateWall(worldPoint);
        return;
      }

      // Measure tool
      if (cb.activeTool === 'measure' && measureStepRef.current === 'pointA' && tempMeasureRef.current) {
        tempMeasureRef.current = { start: tempMeasureRef.current.start, end: worldPoint };
        cb.onMeasureMove(worldPoint);
        return;
      }

      // Dragging element
      if (dragState.draggingId) {
        const newX = worldPoint.x - dragState.dragOffset.x;
        const newY = worldPoint.y - dragState.dragOffset.y;
        cb.onMoveElement(dragState.draggingId, newX, newY);
      }
    },
    [getCanvasPoint, dragState]
  );

  const handleMouseUp = useCallback(
    (e: MouseEvent, cb: DragDropCallbacks) => {
      const canvas = cb.canvasRef.current;
      if (!canvas) return;

      // Stop panning
      if (isPanningRef.current) {
        isPanningRef.current = false;
        return;
      }

      const point = getCanvasPoint(e, canvas);
      const canvasW = canvas.width;
      const canvasH = canvas.height;
      const scl = cb.scale || 1;
      const worldPoint = cb.screenToWorld(point.x, point.y, canvasW, canvasH, scl);

      // Wall tool — finish
      if (cb.activeTool === 'wall') {
        cb.onFinishWall(worldPoint);
        return;
      }

      // Measure tool
      if (cb.activeTool === 'measure' && measureStepRef.current === 'pointA' && tempMeasureRef.current) {
        cb.onMeasureEnd(worldPoint);
        measureStepRef.current = 'idle';
        tempMeasureRef.current = null;
        return;
      }

      isMouseDownRef.current = false;

      // Palette drop
      if (dragState.isDraggingFromPalette && dragState.paletteItem && cb.scale) {
        const rect = canvas.getBoundingClientRect();
        if (
          e.clientX >= rect.left && e.clientX <= rect.right &&
          e.clientY >= rect.top && e.clientY <= rect.bottom
        ) {
          const newElement: PlanElement = {
            id: typeof crypto !== 'undefined' && crypto.randomUUID
              ? crypto.randomUUID()
              : Date.now().toString(36) + Math.random().toString(36).slice(2),
            type: 'furniture',
            subType: dragState.paletteItem.type,
            x: worldPoint.x,
            y: worldPoint.y,
            width: dragState.paletteItem.width,
            height: dragState.paletteItem.height,
            rotation: 0,
            layer: 'furniture',
          };
          cb.onAddElement(newElement);
          cb.onSelectElement(newElement.id);
        }
      } else if (dragState.draggingId) {
        // Check if dragged out of canvas
        const rect = canvas.getBoundingClientRect();
        if (
          e.clientX < rect.left || e.clientX > rect.right ||
          e.clientY < rect.top || e.clientY > rect.bottom
        ) {
          cb.onRemoveElement(dragState.draggingId);
        }
      }

      setDragState({
        draggingId: null,
        dragOffset: { x: 0, y: 0 },
        isDraggingFromPalette: false,
        paletteItem: null,
      });
    },
    [getCanvasPoint, dragState]
  );

  const handleWheel = useCallback(
    (e: WheelEvent, cb: DragDropCallbacks) => {
      e.preventDefault();
      const canvas = cb.canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      cb.onViewportZoom(factor, mouseX, mouseY);
    },
    []
  );

  const handleContextMenu = useCallback((e: Event) => {
    e.preventDefault();
  }, []);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent, callbacks: {
      onRotateElement: (id: string) => void;
      onRemoveElement: (id: string) => void;
      selectedElementId: string | null;
    }) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (callbacks.selectedElementId) {
          callbacks.onRemoveElement(callbacks.selectedElementId);
        }
      }
      if (e.key === 'r' || e.key === 'R') {
        if (callbacks.selectedElementId) {
          callbacks.onRotateElement(callbacks.selectedElementId);
        }
      }
    },
    []
  );

  const startPaletteDrag = useCallback(
    (type: FurnitureType, width: number, height: number) => {
      setDragState({
        draggingId: null,
        dragOffset: { x: 0, y: 0 },
        isDraggingFromPalette: true,
        paletteItem: { type, width, height },
      });
    },
    []
  );

  return {
    dragState,
    tempMeasure,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    handleWheel,
    handleContextMenu,
    handleKeyDown,
    startPaletteDrag,
  };
}
