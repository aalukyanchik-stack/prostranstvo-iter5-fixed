import { useCallback, useEffect, useRef, useState } from 'react';
import type { FurnitureType, LayerType, MarkerType, OpeningElement, PlanElement, Point, Rotation, ToolType, UtilityType, WallElement, SocketType, LightType, SwitchKind, WallMaterial, WallKind } from '@/types/planning';
import { DEFAULT_LAYERS } from '@/types/planning';
import { renderCanvas } from '@/hooks/useCanvas';
import { usePlanStorage } from '@/hooks/usePlanStorage';
import { screenToWorld, zoomViewport, panViewport, DEFAULT_VIEWPORT } from '@/hooks/useViewport';
import type { ViewportState } from '@/hooks/useViewport';
import { useWalls } from '@/hooks/useWalls';
import { detectRooms } from '@/hooks/useRoomDetection';
import type { Room } from '@/hooks/useRoomDetection';
import { useContextMenu } from '@/hooks/useContextMenu';
import { useScale } from '@/hooks/useScale';
import { hitTestElement, hitTestWall, hitTestOpening, getOpeningResizeHandle, getFurnitureResizeHandle, applyFurnitureResize, snapToWall } from '@/hooks/useCanvas';
import LeftSidebar from '@/components/planning/LeftSidebar';
import ContextMenu from '@/components/planning/ContextMenu';
import ScaleSetup from '@/components/planning/ScaleSetup';
import { Minus, Plus } from 'lucide-react';

function genId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function nextRotation(r: Rotation): Rotation {
  if (r === 0) return 90; if (r === 90) return 180; if (r === 180) return 270;
  return 0;
}

function getLayerForMarker(type: MarkerType): LayerType {
  switch (type) { case 'socket': case 'switch': return 'electricity'; case 'chandelier': case 'light': return 'lighting'; case 'towelRail': case 'radiator': return 'plumbing'; default: return 'electricity'; }
}


export default function Planning() {
  // --- State ---
  const [viewport, setViewport] = useState<ViewportState>({ ...DEFAULT_VIEWPORT });
  const [plan, setPlan] = useState({
    backgroundImage: null as string | null, backgroundOpacity: 1, scale: 2 as number | null,
    elements: [] as PlanElement[], walls: [] as WallElement[], openings: [] as OpeningElement[], rooms: [] as Room[],
    measures: [] as { id: string; start: Point; end: Point; distance: number }[],
    layers: { ...DEFAULT_LAYERS }, activeTool: 'upload' as ToolType,
    activeMarkerType: null as MarkerType | null, selectedElementId: null as string | null,
    selectedWallId: null as string | null, selectedOpeningId: null as string | null,
    selectedFurnitureType: null as FurnitureType | null, showGrid: true,
    // New states for dist #137
    activeSocketType: null as SocketType | null,
    activeLightType: null as LightType | null,
    activeSwitchType: null as SwitchKind | null,
    selectedLightNumber: null as number | null,
    nextLightNumber: 1,
    wallMaterial: 'aerocrete' as WallMaterial,
    wallKind: 'wall' as WallKind,
    showWallDimensions: false,
  });
  const [scaleDialog, setScaleDialog] = useState({ show: false, points: null as { a: Point; b: Point } | null, input: '', setting: false });
  const [tempMeasure, setTempMeasure] = useState<{ start: Point; end: Point } | null>(null);
  const [measureState, setMeasureState] = useState<'idle' | 'drawing'>('idle');
  const [resizeState, setResizeState] = useState<
    | { type: 'opening'; openingId: string; handle: 'left' | 'right' }
    | { type: 'furniture'; elementId: string; handle: 'nw' | 'ne' | 'sw' | 'se' }
    | null
  >(null);
  const [furnitureDrag, setFurnitureDrag] = useState<{ elementId: string; offsetX: number; offsetY: number } | null>(null);
  const [, setTick] = useState(0);
  const forceUpdate = useCallback(() => setTick(t => t + 1), []);

  // --- Refs ---
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageCache = useRef(new Map<string, HTMLImageElement>());
  const isPanningRef = useRef(false);
  const panLastRef = useRef({ x: 0, y: 0 });

  const wallsApi = useWalls();
  // Sync wall material/kind from sidebar to wall drawing
  useEffect(() => {
    wallsApi.setMaterial(plan.wallMaterial);
  }, [plan.wallMaterial]);
  useEffect(() => {
    wallsApi.setWallKind(plan.wallKind);
  }, [plan.wallKind]);
  const scaleApi = useScale();
  const ctxMenu = useContextMenu();
  const storage = usePlanStorage();

  // --- Canvas size + render ---
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const doRender = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rooms = detectRooms(plan.walls);
    const wallPreview = (wallsApi.wallState.drawing && wallsApi.wallState.start && wallsApi.wallState.end)
      ? { start: wallsApi.wallState.start, end: wallsApi.wallState.end } : null;

    renderCanvas({
      canvas, backgroundImage: plan.backgroundImage, backgroundOpacity: plan.backgroundOpacity,
      scale: plan.scale, viewport, elements: plan.elements, walls: plan.walls,
      openings: plan.openings, measures: plan.measures, rooms, layers: plan.layers, showGrid: plan.showGrid,
      selectedElementId: plan.selectedElementId, selectedWallId: plan.selectedWallId, selectedOpeningId: plan.selectedOpeningId,
      tempMeasure, wallPreview, wallThickness: wallsApi.wallState.thickness, chainFrom: wallsApi.wallState.chainFrom, imageCache,
      calibratePoints: scaleApi.state.calibrating ? {
        pointA: scaleApi.state.pointA?.screen ?? null,
        pointB: scaleApi.state.pointB?.screen ?? null,
      } : null,
    });
  }, [plan, viewport, tempMeasure, wallsApi.wallState, scaleApi.state]);

  // Setup canvas size (JSX canvas with inline handlers)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const bw = Math.round(rect.width * dpr);
      const bh = Math.round(rect.height * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      doRender();
    };
    // Delay for DOM layout
    const t = setTimeout(resize, 50);
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    return () => { clearTimeout(t); ro.disconnect(); };
  }, [doRender]);

  // Render whenever state changes
  useEffect(() => { doRender(); });

  // --- Load / Save ---
  useEffect(() => {
    const saved = storage.load();
    if (saved) {
      setPlan(prev => ({ ...prev,
        backgroundImage: saved.backgroundImage ?? prev.backgroundImage,
        backgroundOpacity: saved.backgroundOpacity ?? prev.backgroundOpacity,
        scale: saved.scale ?? prev.scale,
        elements: saved.elements ?? prev.elements,
        walls: saved.walls ?? prev.walls,
        openings: (saved.openings ?? prev.openings).map((o: any) => ({ ...o, swing: o.swing || 'left', swingDir: o.swingDir || 'inside' })),
        measures: saved.measures ?? prev.measures,
        layers: saved.layers ?? prev.layers,
      }));
      if (saved.viewport) { const v = saved.viewport as any; if (typeof v.zoom === 'number') setViewport(v); }
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => storage.save({
      backgroundImage: plan.backgroundImage, backgroundOpacity: plan.backgroundOpacity,
      scale: plan.scale, viewport, elements: plan.elements, walls: plan.walls,
      openings: plan.openings, measures: plan.measures, layers: plan.layers,
    }), 500);
    return () => clearTimeout(t);
  }, [plan, viewport]);

  // --- Helpers ---
  const getCanvasSize = useCallback((): { w: number; h: number } => {
    const canvas = canvasRef.current;
    if (!canvas) return { w: 800, h: 600 };
    const dpr = window.devicePixelRatio || 1;
    return { w: canvas.width / dpr, h: canvas.height / dpr };
  }, []);

  const sw = useCallback((sx: number, sy: number): Point => {
    const { w, h } = getCanvasSize();
    return screenToWorld(sx, sy, w, h, viewport, plan.scale || 1);
  }, [getCanvasSize, viewport, plan.scale]);

  const onZoom = useCallback((factor: number, mx: number, my: number) => {
    const { w, h } = getCanvasSize();
    setViewport(prev => zoomViewport(prev, factor, mx, my, w, h));
  }, [getCanvasSize]);

  const onPan = useCallback((dx: number, dy: number) => {
    setViewport(prev => panViewport(prev, dx, dy));
  }, []);

  // --- Mouse handlers (stable refs) ---
  const getCanvasPoint = useCallback((e: React.MouseEvent<HTMLCanvasElement> | React.WheelEvent<HTMLCanvasElement>): Point => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }, []);

  const handleCanvasMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const cp = getCanvasPoint(e);
    if (e.button === 2) { e.preventDefault(); isPanningRef.current = true; panLastRef.current = { x: e.clientX, y: e.clientY }; return; }
    if (e.button !== 0) return;
    const world = sw(cp.x, cp.y);

    // === CALIBRATION MODE ===
    if (plan.activeTool === 'calibrate' && scaleApi.state.calibrating) {
      const HIT_R = 15; // px hit radius for calibration points
      if (scaleApi.state.pointB) {
        const bScreen = scaleApi.state.pointB.screen;
        const dB = Math.hypot(cp.x - bScreen.x, cp.y - bScreen.y);
        if (dB < HIT_R) { scaleApi.movePointB(world, { x: cp.x, y: cp.y }); return; }
      }
      if (scaleApi.state.pointA) {
        const aScreen = scaleApi.state.pointA.screen;
        const dA = Math.hypot(cp.x - aScreen.x, cp.y - aScreen.y);
        if (dA < HIT_R) { scaleApi.movePointA(world, { x: cp.x, y: cp.y }); return; }
      }
      if (!scaleApi.state.pointA) { scaleApi.setPointA(world, { x: cp.x, y: cp.y }); return; }
      else if (!scaleApi.state.pointB) { scaleApi.setPointB(world, { x: cp.x, y: cp.y }); return; }
    }

    if (scaleDialog.setting) {
      if (!scaleDialog.points) { setScaleDialog(prev => ({ ...prev, points: { a: world, b: world } })); }
      else { setScaleDialog(prev => ({ ...prev, points: { a: prev.points!.a, b: world }, show: true, setting: false })); }
      return;
    }

    // Wall tool
    if (plan.activeTool === 'wall') {
      if (!wallsApi.isDrawing()) { wallsApi.startWall(world, plan.walls); }
      else {
        const { wall, nextStart } = wallsApi.finishWall(world, plan.walls);
        if (wall) {
          setPlan(prev => ({ ...prev, walls: [...prev.walls, wall] }));
          if (nextStart) { wallsApi.startWall(nextStart, plan.walls); }
        }
      }
      return;
    }

    // Partition tool (same as wall but with partition settings)
    if (plan.activeTool === 'partition') {
      if (!wallsApi.isDrawing()) { wallsApi.startWall(world, plan.walls); }
      else {
        const { wall, nextStart } = wallsApi.finishWall(world, plan.walls);
        if (wall) {
          setPlan(prev => ({ ...prev, walls: [...prev.walls, wall] }));
          if (nextStart) { wallsApi.startWall(nextStart, plan.walls); }
        }
      }
      return;
    }

    if (plan.activeTool === 'measure') {
      if (measureState === 'idle') { setTempMeasure({ start: world, end: world }); setMeasureState('drawing'); }
      else { if (tempMeasure) { const dx = world.x - tempMeasure.start.x, dy = world.y - tempMeasure.start.y, dist = Math.sqrt(dx*dx+dy*dy); if (dist >= 1) setPlan(prev => ({ ...prev, measures: [...prev.measures, { id: genId(), start: tempMeasure.start, end: world, distance: dist }] })); } setTempMeasure(null); setMeasureState('idle'); }
      return;
    }

    if (plan.activeTool === 'marker' && plan.activeMarkerType) {
      setPlan(prev => ({ ...prev, elements: [...prev.elements, { id: genId(), type: 'marker' as const, subType: plan.activeMarkerType!, x: world.x, y: world.y, width: 20, height: 20, rotation: 0 as Rotation, layer: getLayerForMarker(plan.activeMarkerType!) }], activeMarkerType: null }));
      return;
    }

    // Socket tool
    if (plan.activeTool === 'socket' && plan.activeSocketType) {
      setPlan(prev => ({
        ...prev,
        elements: [...prev.elements, {
          id: genId(), type: 'socket' as const, subType: prev.activeSocketType!,
          x: world.x, y: world.y, width: 20, height: 20, rotation: 0 as Rotation,
          layer: 'electricity' as const,
        }],
        activeSocketType: null,
      }));
      return;
    }

    // Lighting tool
    if (plan.activeTool === 'lighting' && plan.activeLightType) {
      const lightNum = plan.nextLightNumber;
      setPlan(prev => ({
        ...prev,
        elements: [...prev.elements, {
          id: genId(), type: 'lighting' as const, subType: prev.activeLightType!,
          x: world.x, y: world.y, width: 25, height: 25, rotation: 0 as Rotation,
          layer: 'lighting' as const, lightNumber: lightNum,
        }],
        activeLightType: null,
        nextLightNumber: lightNum + 1,
      }));
      return;
    }

    // Switch tool
    if (plan.activeTool === 'switch' && plan.activeSwitchType) {
      const linkedNums: number[] = [];
      if (plan.activeSwitchType === 'single' && plan.selectedLightNumber !== null) {
        linkedNums.push(plan.selectedLightNumber);
      } else if (plan.activeSwitchType === 'double' && plan.selectedLightNumber !== null) {
        linkedNums.push(plan.selectedLightNumber);
        const otherLight = plan.elements.find(e => e.type === 'lighting' && e.lightNumber && e.lightNumber !== plan.selectedLightNumber);
        if (otherLight && otherLight.lightNumber) linkedNums.push(otherLight.lightNumber);
        else linkedNums.push(plan.selectedLightNumber);
      }
      setPlan(prev => ({
        ...prev,
        elements: [...prev.elements, {
          id: genId(), type: 'switch' as const, subType: prev.activeSwitchType!,
          x: world.x, y: world.y, width: 20, height: 20, rotation: 0 as Rotation,
          layer: 'electricity' as const, linkedLights: linkedNums,
        }],
        activeSwitchType: null,
      }));
      return;
    }

    // Door tool — snap to nearest wall
    if (plan.activeTool === 'door') {
      const snapped = snapToWall(world, plan.walls, 30);
      if (snapped) {
        setPlan(prev => ({ ...prev, openings: [...prev.openings, { id: genId(), type: 'door', wallId: snapped.wallId, position: snapped.position, width: 90, swing: 'left', swingDir: 'inside', layer: 'walls' }], }));
        forceUpdate();
      }
      return;
    }

    // Window tool — snap to nearest wall
    if (plan.activeTool === 'window') {
      const snapped = snapToWall(world, plan.walls, 30);
      if (snapped) {
        setPlan(prev => ({ ...prev, openings: [...prev.openings, { id: genId(), type: 'window', wallId: snapped.wallId, position: snapped.position, width: 120, swing: 'left', swingDir: 'inside', layer: 'walls' }], }));
        forceUpdate();
      }
      return;
    }

    // Select
    const { w, h } = getCanvasSize();

    // Check if clicking on opening resize handle
    if (plan.selectedOpeningId) {
      const opening = plan.openings.find(o => o.id === plan.selectedOpeningId);
      if (opening) {
        const handle = getOpeningResizeHandle(cp.x, cp.y, opening, plan.walls, viewport, plan.scale || 1, w, h);
        if (handle) { setResizeState({ type: 'opening', openingId: opening.id, handle }); return; }
      }
    }

    for (let i = plan.elements.length - 1; i >= 0; i--) { const el = plan.elements[i]; if (hitTestElement(cp.x, cp.y, el, viewport, plan.scale || 1, w, h)) {
        if (el.type === 'furniture') {
          const handle = getFurnitureResizeHandle(cp.x, cp.y, el, viewport, plan.scale || 1, w, h);
          if (!handle) { setFurnitureDrag({ elementId: el.id, offsetX: world.x - el.x, offsetY: world.y - el.y }); }
        } else {
          // Allow drag for all element types (socket, lighting, switch, utility, marker)
          setFurnitureDrag({ elementId: el.id, offsetX: world.x - el.x, offsetY: world.y - el.y });
        }
        setPlan(prev => ({ ...prev, selectedElementId: el.id, selectedWallId: null, selectedOpeningId: null }));
        return;
      } }

    // Check resize handles on selected furniture
    if (plan.selectedElementId) {
      const el = plan.elements.find(e => e.id === plan.selectedElementId);
      if (el && el.type === 'furniture') {
        const handle = getFurnitureResizeHandle(cp.x, cp.y, el, viewport, plan.scale || 1, w, h);
        if (handle) { setResizeState({ type: 'furniture', elementId: el.id, handle }); return; }
      }
    }
    for (let i = plan.openings.length - 1; i >= 0; i--) { const opening = plan.openings[i]; if (hitTestOpening(cp.x, cp.y, opening, plan.walls, viewport, plan.scale || 1, w, h)) { setPlan(prev => ({ ...prev, selectedOpeningId: opening.id, selectedElementId: null, selectedWallId: null })); return; } }
    for (let i = plan.walls.length - 1; i >= 0; i--) { const wall = plan.walls[i]; if (hitTestWall(cp.x, cp.y, wall, viewport, plan.scale || 1, w, h)) { setPlan(prev => ({ ...prev, selectedWallId: wall.id, selectedElementId: null, selectedOpeningId: null })); return; } }
    setPlan(prev => ({ ...prev, selectedElementId: null, selectedWallId: null, selectedOpeningId: null }));
  }, [plan, viewport, scaleDialog, measureState, tempMeasure, wallsApi, sw, getCanvasPoint, getCanvasSize]);

  const handleCanvasMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const cp = getCanvasPoint(e);
    if (isPanningRef.current) { onPan(e.clientX - panLastRef.current.x, e.clientY - panLastRef.current.y); panLastRef.current = { x: e.clientX, y: e.clientY }; return; }
    const world = sw(cp.x, cp.y);
    if (furnitureDrag) {
      setPlan(prev => ({
        ...prev,
        elements: prev.elements.map(el =>
          el.id === furnitureDrag.elementId
            ? { ...el, x: world.x - furnitureDrag.offsetX, y: world.y - furnitureDrag.offsetY }
            : el
        )
      }));
      return;
    }

    if (resizeState) {
      if (resizeState.type === 'opening') {
        const opening = plan.openings.find(o => o.id === resizeState.openingId);
        const wall = opening ? plan.walls.find(w => w.id === opening.wallId) : null;
        if (opening && wall) {
          const wallDx = wall.end.x - wall.start.x;
          const wallDy = wall.end.y - wall.start.y;
          const wallLen = Math.hypot(wallDx, wallDy);
          if (wallLen > 0.01) {
            const dirX = wallDx / wallLen;
            const dirY = wallDy / wallLen;
            const toWall = (p: Point) => {
              const dx = p.x - wall.start.x;
              const dy = p.y - wall.start.y;
              return dx * dirX + dy * dirY;
            };
            const centerT = opening.position * wallLen;
            const mouseT = toWall(world);
            const halfW = Math.abs(mouseT - centerT);
            const newWidth = Math.max(40, Math.min(200, halfW * 2));
            setPlan(prev => ({
              ...prev,
              openings: prev.openings.map(o =>
                o.id === resizeState.openingId ? { ...o, width: newWidth } : o
              )
            }));
          }
        }
      } else if (resizeState.type === 'furniture') {
        const el = plan.elements.find(e => e.id === resizeState.elementId);
        if (el) {
          const { newEl } = applyFurnitureResize(resizeState.handle, el, world, plan.scale || 1);
          setPlan(prev => ({ ...prev, elements: prev.elements.map(e => e.id === resizeState.elementId ? newEl : e) }));
        }
      }
      return;
    }
    if ((plan.activeTool === 'wall' || plan.activeTool === 'partition') && wallsApi.isDrawing()) { wallsApi.updateWallEnd(world, plan.walls); forceUpdate(); }
    if (plan.activeTool === 'measure' && measureState === 'drawing' && tempMeasure) { setTempMeasure({ start: tempMeasure.start, end: world }); }
  }, [plan, measureState, tempMeasure, wallsApi, sw, getCanvasPoint, onPan, resizeState]);

  const handleCanvasMouseUp = useCallback((_e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isPanningRef.current) isPanningRef.current = false;
    setResizeState(null);
    setFurnitureDrag(null);
  }, []);

  const handleCanvasWheel = useCallback((e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const cp = getCanvasPoint(e);
    onZoom(e.deltaY < 0 ? 1.1 : 0.9, cp.x, cp.y);
  }, [getCanvasPoint, onZoom]);

  const handleCanvasContextMenu = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const cp = getCanvasPoint(e);
    const { w, h } = getCanvasSize();
    for (let i = plan.elements.length - 1; i >= 0; i--) {
      const el = plan.elements[i];
      if (hitTestElement(cp.x, cp.y, el, viewport, plan.scale || 1, w, h)) {
        if (el.type === 'furniture') {
          ctxMenu.showFurnitureMenu(e.clientX, e.clientY, el.id, el.width, el.height);
        } else {
          ctxMenu.show(e.clientX, e.clientY, el.id, 'element', el.subType);
        }
        return;
      }
    }
    for (let i = plan.openings.length - 1; i >= 0; i--) { const opening = plan.openings[i]; if (hitTestOpening(cp.x, cp.y, opening, plan.walls, viewport, plan.scale || 1, w, h)) { ctxMenu.showOpeningMenu(e.clientX, e.clientY, opening.id, opening.width, { swing: opening.swing, swingDir: opening.swingDir }); return; } }
    for (let i = plan.walls.length - 1; i >= 0; i--) { const wall = plan.walls[i]; if (hitTestWall(cp.x, cp.y, wall, viewport, plan.scale || 1, w, h)) { ctxMenu.show(e.clientX, e.clientY, wall.id, 'wall'); return; } }
    ctxMenu.show(e.clientX, e.clientY, null, 'canvas');
  }, [plan, viewport, getCanvasPoint, getCanvasSize, ctxMenu]);

  // Keyboard
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (plan.selectedElementId) setPlan(prev => ({ ...prev, elements: prev.elements.filter(el => el.id !== prev.selectedElementId), selectedElementId: null }));
        if (plan.selectedWallId) setPlan(prev => ({ ...prev, walls: prev.walls.filter(w => w.id !== prev.selectedWallId), selectedWallId: null }));
        if (plan.selectedOpeningId) setPlan(prev => ({ ...prev, openings: prev.openings.filter(o => o.id !== prev.selectedOpeningId), selectedOpeningId: null }));
      }
      if ((e.key === 'r' || e.key === 'R') && plan.selectedElementId) setPlan(prev => ({ ...prev, elements: prev.elements.map(el => el.id === prev.selectedElementId ? { ...el, rotation: nextRotation(el.rotation) } : el) }));
      if (e.key === 'Escape') { wallsApi.cancelWall(); setScaleDialog(prev => ({ ...prev, setting: false, show: false })); setTempMeasure(null); setMeasureState('idle'); setResizeState(null); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [plan.selectedElementId, plan.selectedWallId, plan.selectedOpeningId, wallsApi]);

  // --- Actions ---
  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setPlan(prev => ({ ...prev, backgroundImage: dataUrl }));
      const img = new Image();
      img.onload = () => imageCache.current.set(dataUrl, img);
      img.src = dataUrl;
      scaleApi.startCalibration();
      setPlan(prev => ({ ...prev, activeTool: 'calibrate' }));
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }, [scaleApi]);

  const handleUploadClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleContextMenuSelect = useCallback((itemId: string, widthValue?: number) => {
    const targetId = ctxMenu.menu.targetId;
    if (!targetId) { if (itemId === 'zoomIn') onZoom(1.2, 400, 300); else if (itemId === 'zoomOut') onZoom(0.8, 400, 300); else if (itemId === 'fitView') setViewport({ zoom: 1, offsetX: 0, offsetY: 0 }); return; }
    if (ctxMenu.menu.targetType === 'element') {
      const el = plan.elements.find(e => e.id === targetId);
      if (el && el.type === 'furniture') {
        if (itemId === 'delete') {
          setPlan(prev => ({ ...prev, elements: prev.elements.filter(e => e.id !== targetId), selectedElementId: null }));
        } else if (itemId === 'rotate') {
          setPlan(prev => ({ ...prev, elements: prev.elements.map(e => e.id === targetId ? { ...e, rotation: (e.rotation + 90) % 360 as Rotation } : e) }));
        } else if (itemId === 'resize80') {
          setPlan(prev => ({ ...prev, elements: prev.elements.map(e => e.id === targetId ? { ...e, width: e.width * 0.8, height: e.height * 0.8 } : e) }));
        } else if (itemId === 'resize120') {
          setPlan(prev => ({ ...prev, elements: prev.elements.map(e => e.id === targetId ? { ...e, width: e.width * 1.2, height: e.height * 1.2 } : e) }));
        }
        return;
      }
      if (itemId === 'delete') setPlan(prev => ({ ...prev, elements: prev.elements.filter(e => e.id !== targetId), selectedElementId: null })); else if (itemId === 'rotate') setPlan(prev => ({ ...prev, elements: prev.elements.map(e => e.id === targetId ? { ...e, rotation: nextRotation(e.rotation) } : e) }));
    }
    else if (ctxMenu.menu.targetType === 'wall') { if (itemId === 'delete') setPlan(prev => ({ ...prev, walls: prev.walls.filter(w => w.id !== targetId), selectedWallId: null })); }
    else if (ctxMenu.menu.targetType === 'opening') {
      if (itemId === 'delete') {
        setPlan(prev => ({ ...prev, openings: prev.openings.filter(o => o.id !== targetId), selectedOpeningId: null }));
      } else if (itemId === 'setWidth' && typeof widthValue === 'number') {
        setPlan(prev => ({ ...prev, openings: prev.openings.map(o => o.id === targetId ? { ...o, width: widthValue } : o) }));
      } else if (itemId === 'flipSide') {
        setPlan(prev => ({ ...prev, openings: prev.openings.map(o => o.id === targetId ? { ...o, swing: o.swing === 'left' ? 'right' : 'left' } : o) }));
      } else if (itemId === 'flipDir') {
        setPlan(prev => ({ ...prev, openings: prev.openings.map(o => o.id === targetId ? { ...o, swingDir: o.swingDir === 'inside' ? 'outside' : 'inside' } : o) }));
      }
    }
  }, [ctxMenu, onZoom]);

  const scalePixelDist = scaleDialog.points ? Math.sqrt(Math.pow(scaleDialog.points.b.x - scaleDialog.points.a.x, 2) + Math.pow(scaleDialog.points.b.y - scaleDialog.points.a.y, 2)) : null;

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#f0ebe3]">

      {scaleDialog.setting && (
        <div className="absolute top-12 left-1/2 -translate-x-1/2 bg-yellow-50 border border-yellow-200 text-yellow-800 px-4 py-2 rounded-lg text-xs z-50 shadow-md pointer-events-none">
          {scaleDialog.points ? 'Кликните вторую точку' : 'Кликните первую точку на плане'}
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        <LeftSidebar
          activeTool={plan.activeTool}
          onToolChange={tool => { setPlan(prev => ({ ...prev, activeTool: tool })); wallsApi.cancelWall(); }}
          onUploadPlan={handleUploadClick}
          backgroundImage={plan.backgroundImage}
          backgroundOpacity={plan.backgroundOpacity}
          onOpacityChange={(v) => setPlan(prev => ({ ...prev, backgroundOpacity: v }))}
          calibrationHint={scaleApi.state.calibrating ? {
            title: 'Калибровка масштаба',
            desc: !scaleApi.state.pointA
              ? 'Шаг 1 из 3: Кликните первую точку с известным расстоянием на плане'
              : !scaleApi.state.pointB
              ? 'Шаг 2 из 3: Кликните вторую точку (противоположный конец)'
              : `Шаг 3 из 3: Введите реальное расстояние в см (сейчас ${Math.round(scaleApi.state.distancePx)} px)`
          } : null}
          calibrationStep={scaleApi.state.calibrating ? (scaleApi.state.pointB ? 3 : scaleApi.state.pointA ? 2 : 1) : undefined}
          onCancelCalibration={() => { scaleApi.cancelCalibration(); setPlan(prev => ({ ...prev, activeTool: 'upload' })); }}
          onRecalibrate={() => { scaleApi.startCalibration(); setPlan(prev => ({ ...prev, activeTool: 'calibrate' })); }}
          onRemovePlan={() => setPlan(prev => ({ ...prev, backgroundImage: null, scale: null }))}
          onZoomIn={() => onZoom(1.2, 400, 300)}
          onZoomOut={() => onZoom(0.8, 400, 300)}
          onToggleGrid={() => setPlan(prev => ({ ...prev, showGrid: !prev.showGrid }))}
          showGrid={plan.showGrid}
          onDelete={() => {
            if (plan.selectedElementId) setPlan(prev => ({ ...prev, elements: prev.elements.filter(e => e.id !== prev.selectedElementId), selectedElementId: null }));
            if (plan.selectedWallId) setPlan(prev => ({ ...prev, walls: prev.walls.filter(w => w.id !== prev.selectedWallId), selectedWallId: null }));
            if (plan.selectedOpeningId) setPlan(prev => ({ ...prev, openings: prev.openings.filter(o => o.id !== prev.selectedOpeningId), selectedOpeningId: null }));
          }}
          wallThickness={wallsApi.wallState.thickness}
          onWallThicknessChange={wallsApi.setThickness}
          wallChainMode={wallsApi.wallState.chainMode}
          onWallChainModeChange={wallsApi.setChainMode}
          onWallCancel={() => { wallsApi.cancelWall(); setPlan(prev => ({ ...prev, activeTool: 'upload' })); }}
          onFurnitureDragStart={(type, _w, _h) => setPlan(prev => ({ ...prev, selectedFurnitureType: type, activeTool: 'furniture' }))}
          // New props for dist #137
          activeSocketType={plan.activeSocketType}
          onSelectSocketType={type => setPlan(prev => ({ ...prev, activeSocketType: type }))}
          activeLightType={plan.activeLightType}
          onSelectLightType={type => setPlan(prev => ({ ...prev, activeLightType: type }))}
          activeSwitchType={plan.activeSwitchType}
          onSelectSwitchType={type => setPlan(prev => ({ ...prev, activeSwitchType: type }))}
          selectedLightNumber={plan.selectedLightNumber}
          onSelectLightNumber={n => setPlan(prev => ({ ...prev, selectedLightNumber: n }))}
          lightingElements={plan.elements.filter(e => e.type === 'lighting')}
          wallMaterial={plan.wallMaterial}
          onWallMaterialChange={m => setPlan(prev => ({ ...prev, wallMaterial: m }))}
          wallKind={plan.wallKind}
          onWallKindChange={k => setPlan(prev => ({ ...prev, wallKind: k }))}
          showWallDimensions={plan.showWallDimensions}
          onToggleWallDimensions={() => setPlan(prev => ({ ...prev, showWallDimensions: !prev.showWallDimensions }))}
        />

        <div className="flex-1 relative overflow-hidden" style={{ cursor: 'crosshair', minWidth: 0 }}>
          <canvas
            ref={canvasRef}
            className="absolute inset-0 w-full h-full block"
            onMouseDown={handleCanvasMouseDown}
            onMouseMove={handleCanvasMouseMove}
            onMouseUp={handleCanvasMouseUp}
            onWheel={handleCanvasWheel}
            onContextMenu={handleCanvasContextMenu}
            onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }}
            onDrop={(e) => {
              e.preventDefault();
              const rect = canvasRef.current?.getBoundingClientRect();
              if (!rect) return;
              const mx = e.clientX - rect.left;
              const my = e.clientY - rect.top;
              const w = rect.width;
              const h2 = rect.height;
              const world = screenToWorld(mx, my, w, h2, viewport, plan.scale || 1);

              // Utility drop
              const uType = e.dataTransfer.getData('utility/type');
              if (uType) {
                const isRadiator = uType === 'radiator';
                const dragW = parseFloat(e.dataTransfer.getData('utility/width'));
                const dragH = parseFloat(e.dataTransfer.getData('utility/height'));
                const finalW = dragW || (isRadiator ? 80 : 32);
                const finalH = dragH || (isRadiator ? 30 : 32);
                const newUtil = {
                  id: genId(), type: 'utility' as const, subType: uType as UtilityType,
                  x: world.x - finalW / 2, y: world.y - finalH / 2,
                  width: finalW, height: finalH, rotation: 0 as Rotation,
                  layer: 'plumbing' as const,
                };
                setPlan(prev => ({ ...prev, elements: [...prev.elements, newUtil], selectedElementId: newUtil.id }));
                return;
              }

              // Opening drop (door/window)
              const oType = e.dataTransfer.getData('opening/type');
              if (oType && (oType === 'door' || oType === 'window')) {
                const snapped = snapToWall(world, plan.walls, 50);
                if (snapped) {
                  const newOpening = {
                    id: genId(), type: oType as 'door' | 'window',
                    wallId: snapped.wallId, position: snapped.position,
                    width: oType === 'door' ? 90 : 120,
                    swing: 'left' as const, swingDir: 'inside' as const,
                    layer: 'walls' as const,
                  };
                  setPlan(prev => ({ ...prev, openings: [...prev.openings, newOpening], selectedOpeningId: newOpening.id }));
                }
                return;
              }

              // Socket drop
              const sType = e.dataTransfer.getData('socket/type');
              if (sType) {
                const newSocket = {
                  id: genId(), type: 'socket' as const, subType: sType as SocketType,
                  x: world.x, y: world.y, width: 20, height: 20, rotation: 0 as Rotation,
                  layer: 'electricity' as const,
                };
                setPlan(prev => ({ ...prev, elements: [...prev.elements, newSocket], selectedElementId: newSocket.id }));
                return;
              }

              // Lighting drop
              const lType = e.dataTransfer.getData('lighting/type');
              if (lType) {
                const lightNum = plan.nextLightNumber;
                const newLight = {
                  id: genId(), type: 'lighting' as const, subType: lType as LightType,
                  x: world.x, y: world.y, width: 25, height: 25, rotation: 0 as Rotation,
                  layer: 'lighting' as const, lightNumber: lightNum,
                };
                setPlan(prev => ({ ...prev, elements: [...prev.elements, newLight], selectedElementId: newLight.id, nextLightNumber: lightNum + 1 }));
                return;
              }

              // Switch drop
              const swType = e.dataTransfer.getData('switch/type');
              if (swType) {
                const linkedLightNum = parseInt(e.dataTransfer.getData('switch/lightNumber')) || plan.selectedLightNumber;
                const linkedNums: number[] = [];
                if (linkedLightNum !== null && linkedLightNum !== undefined) {
                  linkedNums.push(linkedLightNum);
                  if (swType === 'double') {
                    const otherLight = plan.elements.find(e => e.type === 'lighting' && e.lightNumber && e.lightNumber !== linkedLightNum);
                    if (otherLight && otherLight.lightNumber) linkedNums.push(otherLight.lightNumber);
                    else linkedNums.push(linkedLightNum);
                  }
                }
                const newSwitch = {
                  id: genId(), type: 'switch' as const, subType: swType as SwitchKind,
                  x: world.x, y: world.y, width: 20, height: 20, rotation: 0 as Rotation,
                  layer: 'electricity' as const, linkedLights: linkedNums,
                };
                setPlan(prev => ({ ...prev, elements: [...prev.elements, newSwitch], selectedElementId: newSwitch.id }));
                return;
              }

              // Furniture drop
              const fType = e.dataTransfer.getData('furniture/type');
              const fWidth = parseFloat(e.dataTransfer.getData('furniture/width')) || 200;
              const fHeight = parseFloat(e.dataTransfer.getData('furniture/height')) || 100;
              if (!fType) return;
              const newEl = {
                id: genId(),
                type: 'furniture' as const,
                subType: fType as FurnitureType,
                x: world.x - fWidth / 2,
                y: world.y - fHeight / 2,
                width: fWidth,
                height: fHeight,
                rotation: 0 as Rotation,
                layer: 'furniture' as const,
              };
              setPlan(prev => ({
                ...prev,
                elements: [...prev.elements, newEl],
                selectedElementId: newEl.id,
              }));
            }}
          />
        </div>
      </div>

      <div className="flex items-center justify-between h-8 bg-[#f0ebe3] border-t border-gray-200 px-3 shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-[11px] text-[#8a8a8a]">Zoom: {Math.round(viewport.zoom * 100)}%</span>
          <div className="flex items-center gap-0.5">
            <button onClick={() => onZoom(1.2, 400, 300)} className="w-6 h-6 flex items-center justify-center text-[#8a8a8a] hover:bg-[#e8e4dc] rounded"><Plus className="w-3.5 h-3.5" /></button>
            <button onClick={() => onZoom(0.8, 400, 300)} className="w-6 h-6 flex items-center justify-center text-[#8a8a8a] hover:bg-[#e8e4dc] rounded"><Minus className="w-3.5 h-3.5" /></button>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-[11px] text-[#8a8a8a]">Единицы: см</span>
          <span className="text-[11px] text-[#8a8a8a]">{plan.scale ? `1 см = ${plan.scale.toFixed(2)} px` : 'Масштаб не задан'}</span>
          <span className="text-[11px] text-[#8a8a8a]">
            Стен: {plan.walls.length} | Проемов: {plan.openings.length} | Мебели: {plan.elements.filter(e => e.type === 'furniture').length} | Розеток: {plan.elements.filter(e => e.type === 'socket').length} | Освещения: {plan.elements.filter(e => e.type === 'lighting').length} | Выключателей: {plan.elements.filter(e => e.type === 'switch').length} | Коммун: {plan.elements.filter(e => e.type === 'utility').length}
          </span>
        </div>
      </div>

      <input ref={fileInputRef} type="file" accept="image/png,image/jpeg" onChange={handleFileChange} className="hidden" />

      <ScaleSetup showDialog={scaleDialog.show} inputValue={scaleDialog.input}
        onInputChange={v => setScaleDialog(prev => ({ ...prev, input: v }))}
        onApply={() => { if (scaleDialog.points) { const dist = Math.sqrt(Math.pow(scaleDialog.points.b.x - scaleDialog.points.a.x, 2) + Math.pow(scaleDialog.points.b.y - scaleDialog.points.a.y, 2)); const real = parseFloat(scaleDialog.input); if (real > 0 && dist > 0) setPlan(prev => ({ ...prev, scale: dist / real })); } setScaleDialog({ show: false, points: null, input: '', setting: false }); }}
        onCancel={() => setScaleDialog({ show: false, points: null, input: '', setting: false })}
        pixelDistance={scalePixelDist} />

      {/* Calibration scale input dialog */}
      {scaleApi.state.showDialog && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/30">
          <div className="bg-[#faf9f7] rounded-xl shadow-2xl p-5 w-[300px] border border-[#d5d0c8]">
            <h3 className="text-sm font-semibold text-[#4a4a4a] mb-1">Калибровка масштаба</h3>
            <p className="text-xs text-[#8a8a8a] mb-3">Введите реальное расстояние между точками A и B</p>
            <div className="text-xs text-[#6a6a6a] mb-3">Расстояние на плане: <span className="font-bold">{Math.round(scaleApi.state.distancePx)} px</span></div>
            <input
              type="number"
              autoFocus
              placeholder="см"
              className="w-full border border-[#c5c0b8] rounded-lg px-3 py-2 text-sm text-[#4a4a4a] bg-white focus:outline-none focus:ring-2 focus:ring-[#a8b8a0] mb-4"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const val = parseFloat((e.target as HTMLInputElement).value);
                  if (val > 0) {
                    const newScale = scaleApi.confirmScale(val);
                    if (newScale) setPlan(prev => ({ ...prev, scale: newScale }));
                  }
                }
              }}
            />
            <div className="flex gap-2">
              <button
                onClick={() => { scaleApi.hideDialog(); setPlan(prev => ({ ...prev })); }}
                className="flex-1 py-2 text-xs text-[#8a8a8a] bg-[#f0ede8] rounded-lg hover:bg-[#e8e5df] transition-colors"
              >
                Отмена
              </button>
              <button
                onClick={() => {
                  const input = document.querySelector('input[type="number"]') as HTMLInputElement;
                  const val = parseFloat(input?.value || '0');
                  if (val > 0) {
                    const newScale = scaleApi.confirmScale(val);
                    if (newScale) setPlan(prev => ({ ...prev, scale: newScale }));
                  }
                }}
                className="flex-1 py-2 text-xs text-white bg-[#8b9a7d] rounded-lg hover:bg-[#7a8a6c] transition-colors"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      <ContextMenu visible={ctxMenu.menu.visible} x={ctxMenu.menu.x} y={ctxMenu.menu.y}
        items={ctxMenu.menu.items} widthInput={ctxMenu.menu.widthInput} openingMeta={ctxMenu.menu.openingMeta}
        onSelect={handleContextMenuSelect} onClose={ctxMenu.hide} />
    </div>
  );
}
