import { useState, useCallback, useRef } from 'react';
import type { Point, WallElement, WallMaterial, WallKind } from '@/types/planning';

export interface WallDrawingState {
  drawing: boolean;
  start: Point | null;
  end: Point | null;
  thickness: number;
  chainFrom: Point | null;
  chainMode: boolean;
  material: WallMaterial;
  wallKind: WallKind;
}

export interface WallsApi {
  wallState: WallDrawingState;
  isDrawing: () => boolean;
  startWall: (point: Point, existingWalls: WallElement[]) => void;
  updateWallEnd: (point: Point, existingWalls: WallElement[]) => void;
  finishWall: (point: Point, existingWalls: WallElement[]) => { wall: WallElement | null; nextStart: Point | null };
  cancelWall: () => void;
  setThickness: (t: number) => void;
  setChainMode: (v: boolean) => void;
  setMaterial: (m: WallMaterial) => void;
  setWallKind: (k: WallKind) => void;
}

function genId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

/** Snap point to existing wall endpoints within 15 cm tolerance. */
function snapToExistingPoint(point: Point, walls: WallElement[], tolerance: number = 15): Point {
  for (const wall of walls) {
    if (Math.hypot(point.x - wall.start.x, point.y - wall.start.y) < tolerance) return { ...wall.start };
    if (Math.hypot(point.x - wall.end.x, point.y - wall.end.y) < tolerance) return { ...wall.end };
    // Snap to midpoints of existing walls (if within tolerance)
    const midX = (wall.start.x + wall.end.x) / 2;
    const midY = (wall.start.y + wall.end.y) / 2;
    if (Math.hypot(point.x - midX, point.y - midY) < tolerance) return { x: midX, y: midY };
  }
  return point;
}

/** Snap a point to 0, 45, 90, 135, 180, 225, 270, 315 degrees from wallStart. */
function snapToAngle(point: Point, wallStart: Point, existingWalls: WallElement[]): Point {
  const dx = point.x - wallStart.x;
  const dy = point.y - wallStart.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return point;
  // Check if point is near existing wall endpoints
  for (const wall of existingWalls) {
    for (const pt of [wall.start, wall.end]) {
      const angleToPt = Math.atan2(pt.y - wallStart.y, pt.x - wallStart.x);
      const snappedX = wallStart.x + dist * Math.cos(angleToPt);
      const snappedY = wallStart.y + dist * Math.sin(angleToPt);
      if (Math.hypot(point.x - snappedX, point.y - snappedY) < 10) {
        return { x: snappedX, y: snappedY };
      }
    }
  }
  const angle = Math.atan2(dy, dx);
  const step = Math.PI / 4; // 45 degrees
  const snappedAngle = Math.round(angle / step) * step;
  return { x: wallStart.x + dist * Math.cos(snappedAngle), y: wallStart.y + dist * Math.sin(snappedAngle) };
}

export function useWalls(): WallsApi {
  const [wallState, setWallState] = useState<WallDrawingState>({
    drawing: false, start: null, end: null, thickness: 20, chainFrom: null, chainMode: true,
    material: 'aerocrete', wallKind: 'wall',
  });
  const stateRef = useRef(wallState);

  const startWall = useCallback((point: Point, existingWalls: WallElement[]) => {
    const snapped = snapToExistingPoint(point, existingWalls);
    if (stateRef.current.chainFrom) {
      const newState = { drawing: true, start: { ...stateRef.current.chainFrom }, end: { ...snapped }, thickness: stateRef.current.thickness, chainFrom: stateRef.current.chainFrom, chainMode: stateRef.current.chainMode, material: stateRef.current.material, wallKind: stateRef.current.wallKind };
      setWallState(newState);
      stateRef.current = newState;
      return;
    }
    const newState = { drawing: true, start: { ...snapped }, end: { ...snapped }, thickness: stateRef.current.thickness, chainFrom: stateRef.current.chainFrom, chainMode: stateRef.current.chainMode, material: stateRef.current.material, wallKind: stateRef.current.wallKind };
    setWallState(newState);
    stateRef.current = newState;
  }, []);

  const updateWallEnd = useCallback((point: Point, existingWalls: WallElement[]) => {
    const current = stateRef.current;
    if (!current.drawing || !current.start) return;
    let finalEnd = snapToExistingPoint(point, existingWalls);
    finalEnd = snapToAngle(finalEnd, current.start, existingWalls);
    const newState = { ...current, end: finalEnd, material: current.material, wallKind: current.wallKind };
    setWallState(newState);
    stateRef.current = newState;
  }, []);

  const finishWall = useCallback((point: Point, existingWalls: WallElement[]): { wall: WallElement | null; nextStart: Point | null } => {
    const current = stateRef.current;
    if (!current.drawing || !current.start || !current.end) {
      return { wall: null, nextStart: null };
    }
    let snappedEnd = snapToExistingPoint(point, existingWalls);
    snappedEnd = snapToAngle(snappedEnd, current.start, existingWalls);
    if (Math.hypot(snappedEnd.x - current.start.x, snappedEnd.y - current.start.y) < 5) {
      // Don't create zero-length walls
      const newState = { ...current, drawing: false, start: null, end: null, chainFrom: current.chainMode ? snappedEnd : null, material: current.material, wallKind: current.wallKind };
      setWallState(newState);
      stateRef.current = newState;
      return { wall: null, nextStart: current.chainMode ? snappedEnd : null };
    }
    const wall: WallElement = {
      id: genId(), type: 'wall', start: { ...current.start },
      end: snappedEnd, thickness: current.thickness, layer: 'walls',
      material: current.material, wallKind: current.wallKind,
    };
    const nextStart = current.chainMode ? snappedEnd : null;
    const newState = { ...current, drawing: false, start: null, end: null, chainFrom: nextStart, material: current.material, wallKind: current.wallKind };
    setWallState(newState);
    stateRef.current = newState;
    return { wall, nextStart };
  }, []);

  const cancelWall = useCallback(() => {
    const newState = { ...stateRef.current, drawing: false, start: null, end: null, chainFrom: null };
    setWallState(newState);
    stateRef.current = newState;
  }, []);

  const setThickness = useCallback((t: number) => {
    const newState = { ...stateRef.current, thickness: t };
    setWallState(newState);
    stateRef.current = newState;
  }, []);

  const setChainMode = useCallback((v: boolean) => {
    const newState = { ...stateRef.current, chainMode: v };
    setWallState(newState);
    stateRef.current = newState;
  }, []);

  const setMaterial = useCallback((m: WallMaterial) => {
    const newState = { ...stateRef.current, material: m };
    setWallState(newState);
    stateRef.current = newState;
  }, []);

  const setWallKind = useCallback((k: WallKind) => {
    const newState = { ...stateRef.current, wallKind: k };
    setWallState(newState);
    stateRef.current = newState;
  }, []);

  const isDrawing = useCallback(() => stateRef.current.drawing, []);

  return { wallState, isDrawing, startWall, updateWallEnd, finishWall, cancelWall, setThickness, setChainMode, setMaterial, setWallKind };
}
