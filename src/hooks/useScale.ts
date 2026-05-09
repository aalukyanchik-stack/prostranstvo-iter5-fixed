import { useState, useCallback } from 'react';
import type { Point } from '@/types/planning';

export interface CalibPoint {
  world: Point;  // for rendering circles on canvas
  screen: Point; // for computing pixel distance
}

export interface ScaleState {
  calibrating: boolean;
  pointA: CalibPoint | null;
  pointB: CalibPoint | null;
  distancePx: number;
  showDialog: boolean;
}

export interface ScaleApi {
  state: ScaleState;
  startCalibration: () => void;
  cancelCalibration: () => void;
  setPointA: (world: Point, screen: Point) => void;
  setPointB: (world: Point, screen: Point) => void;
  movePointA: (world: Point, screen: Point) => void;
  movePointB: (world: Point, screen: Point) => void;
  confirmScale: (realDistanceCm: number) => number | null;
  showDialog: () => void;
  hideDialog: () => void;
}

export function useScale(): ScaleApi {
  const [state, setState] = useState<ScaleState>({
    calibrating: false,
    pointA: null,
    pointB: null,
    distancePx: 0,
    showDialog: false,
  });

  const startCalibration = useCallback(() => {
    setState({ calibrating: true, pointA: null, pointB: null, distancePx: 0, showDialog: false });
  }, []);

  const cancelCalibration = useCallback(() => {
    setState({ calibrating: false, pointA: null, pointB: null, distancePx: 0, showDialog: false });
  }, []);

  const setPointA = useCallback((world: Point, screen: Point) => {
    setState(prev => ({ ...prev, pointA: { world, screen } }));
  }, []);

  const setPointB = useCallback((world: Point, screen: Point) => {
    setState(prev => {
      const dx = screen.x - (prev.pointA?.screen.x ?? 0);
      const dy = screen.y - (prev.pointA?.screen.y ?? 0);
      const dist = Math.sqrt(dx * dx + dy * dy);
      return { ...prev, pointB: { world, screen }, distancePx: dist, showDialog: true };
    });
  }, []);

  const movePointA = useCallback((world: Point, screen: Point) => {
    setState(prev => {
      const dx = prev.pointB ? screen.x - prev.pointB.screen.x : 0;
      const dy = prev.pointB ? screen.y - prev.pointB.screen.y : 0;
      const dist = prev.pointB ? Math.sqrt(dx * dx + dy * dy) : 0;
      return { ...prev, pointA: { world, screen }, distancePx: dist };
    });
  }, []);

  const movePointB = useCallback((world: Point, screen: Point) => {
    setState(prev => {
      const dx = screen.x - (prev.pointA?.screen.x ?? 0);
      const dy = screen.y - (prev.pointA?.screen.y ?? 0);
      const dist = Math.sqrt(dx * dx + dy * dy);
      return { ...prev, pointB: { world, screen }, distancePx: dist };
    });
  }, []);

  const confirmScale = useCallback((realDistanceCm: number): number | null => {
    if (realDistanceCm <= 0 || state.distancePx <= 0) return null;
    // scale = pixels per cm
    const scale = state.distancePx / realDistanceCm;
    setState({ calibrating: false, pointA: null, pointB: null, distancePx: 0, showDialog: false });
    return scale;
  }, [state.distancePx]);

  const showDialog = useCallback(() => {
    setState(prev => ({ ...prev, showDialog: true }));
  }, []);

  const hideDialog = useCallback(() => {
    setState(prev => ({ ...prev, showDialog: false }));
  }, []);

  return { state, startCalibration, cancelCalibration, setPointA, setPointB, movePointA, movePointB, confirmScale, showDialog, hideDialog };
}
