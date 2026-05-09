import { useCallback } from 'react';
import type { Point } from '@/types/planning';

export interface CalibrationStep {
  step: 1 | 2 | 3;
  pointA: Point | null;
  pointB: Point | null;
  distancePx: number;
}

export function useCalibration() {
  const getHint = useCallback((state: CalibrationStep): { title: string; desc: string } => {
    if (state.step === 1 || !state.pointA) {
      return {
        title: 'Калибровка масштаба',
        desc: 'Шаг 1 из 3: Кликните на первую точку с известным расстоянием (например, угол комнаты)',
      };
    }
    if (state.step === 2 || !state.pointB) {
      return {
        title: 'Калибровка масштаба',
        desc: 'Шаг 2 из 3: Кликните на вторую точку (например, противоположный угол)',
      };
    }
    return {
      title: 'Калибровка масштаба',
      desc: `Шаг 3 из 3: Укажите реальное расстояние между точками (сейчас ${Math.round(state.distancePx)} px)`,
    };
  }, []);

  return { getHint };
}
