import { useCallback } from 'react';
import type { PlanData } from '@/types/planning';
import { DEFAULT_LAYERS } from '@/types/planning';

const STORAGE_KEY = 'prostranstvo_plan_v2';

export function usePlanStorage() {
  const load = useCallback((): Partial<PlanData> | null => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw) as Partial<PlanData>;
      // Ensure defaults for new fields
      if (!data.layers) data.layers = { ...DEFAULT_LAYERS };
      return data;
    } catch {
      return null;
    }
  }, []);

  const save = useCallback((data: PlanData) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.warn('Failed to save plan:', e);
    }
  }, []);

  const clear = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const exportJSON = useCallback((data: PlanData) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'plan.json';
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  return { load, save, clear, exportJSON };
}
