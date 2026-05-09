import type { Point } from '@/types/planning';

export interface ViewportState {
  zoom: number;
  offsetX: number;
  offsetY: number;
}

export const DEFAULT_VIEWPORT: ViewportState = {
  zoom: 1.0,
  offsetX: 0,
  offsetY: 0,
};

export function screenToWorld(
  sx: number, sy: number, canvasW: number, canvasH: number, vp: ViewportState, scale: number
): Point {
  const dx = (sx - canvasW / 2 - vp.offsetX) / vp.zoom;
  const dy = (sy - canvasH / 2 - vp.offsetY) / vp.zoom;
  return { x: dx / scale, y: dy / scale };
}

export function worldToScreen(
  wx: number, wy: number, canvasW: number, canvasH: number, vp: ViewportState, scale: number
): Point {
  return {
    x: wx * scale * vp.zoom + canvasW / 2 + vp.offsetX,
    y: wy * scale * vp.zoom + canvasH / 2 + vp.offsetY,
  };
}

export function zoomViewport(
  vp: ViewportState, factor: number, mouseX: number, mouseY: number, canvasW: number, canvasH: number
): ViewportState {
  const newZoom = Math.max(0.1, Math.min(5.0, vp.zoom * factor));
  if (Math.abs(newZoom - vp.zoom) < 0.001) return vp;

  const worldBefore = {
    x: (mouseX - canvasW / 2 - vp.offsetX) / vp.zoom,
    y: (mouseY - canvasH / 2 - vp.offsetY) / vp.zoom,
  };

  return {
    zoom: newZoom,
    offsetX: mouseX - canvasW / 2 - worldBefore.x * newZoom,
    offsetY: mouseY - canvasH / 2 - worldBefore.y * newZoom,
  };
}

export function panViewport(vp: ViewportState, dx: number, dy: number): ViewportState {
  return { ...vp, offsetX: vp.offsetX + dx, offsetY: vp.offsetY + dy };
}
