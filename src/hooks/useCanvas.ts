import { useRef } from 'react';
import type {
  PlanElement,
  WallElement,
  OpeningElement,
  MeasureLine,
  LayerType,
  Point,
  MarkerType,
} from '@/types/planning';
import { GRID_STEP_CM, UTILITY_ITEMS, WALL_MATERIALS } from '@/types/planning';
import type { UtilityType } from '@/types/planning';
import type { ViewportState } from '@/hooks/useViewport';
import { worldToScreen } from '@/hooks/useViewport';
import type { Room } from '@/hooks/useRoomDetection';

// --- Snap to wall (for door/window placement) ---

export function snapToWall(
  point: Point,
  walls: WallElement[],
  tolerance: number
): { wallId: string; position: number } | null {
  let bestWall: WallElement | null = null;
  let bestDist = Infinity;
  let bestT = 0;

  for (const wall of walls) {
    const dx = wall.end.x - wall.start.x;
    const dy = wall.end.y - wall.start.y;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) continue;
    const t = Math.max(0, Math.min(1, ((point.x - wall.start.x) * dx + (point.y - wall.start.y) * dy) / lenSq));
    const projX = wall.start.x + t * dx;
    const projY = wall.start.y + t * dy;
    const dist = Math.hypot(point.x - projX, point.y - projY);
    if (dist < bestDist && dist <= tolerance) {
      bestDist = dist;
      bestWall = wall;
      bestT = t;
    }
  }

  if (!bestWall) return null;
  return { wallId: bestWall.id, position: bestT };
}

// --- Hit Testing ---

export function hitTestElement(
  px: number, py: number, el: PlanElement, vp: ViewportState, scale: number,
  canvasW: number, canvasH: number
): boolean {
  const pos = worldToScreen(el.x, el.y, canvasW, canvasH, vp, scale);
  const pixelSize = scale * vp.zoom;
  const pw = el.width * pixelSize;
  const ph = el.height * pixelSize;
  const dx = px - pos.x;
  const dy = py - pos.y;
  const rad = (-el.rotation * Math.PI) / 180;
  const localX = dx * Math.cos(rad) - dy * Math.sin(rad);
  const localY = dx * Math.sin(rad) + dy * Math.cos(rad);
  return localX >= -pw / 2 && localX <= pw / 2 && localY >= -ph / 2 && localY <= ph / 2;
}

function pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.sqrt((px - x1) ** 2 + (py - y1) ** 2);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.sqrt((px - (x1 + t * dx)) ** 2 + (py - (y1 + t * dy)) ** 2);
}

export function hitTestWall(
  px: number, py: number, wall: WallElement, vp: ViewportState, scale: number,
  canvasW: number, canvasH: number
): boolean {
  const p1 = worldToScreen(wall.start.x, wall.start.y, canvasW, canvasH, vp, scale);
  const p2 = worldToScreen(wall.end.x, wall.end.y, canvasW, canvasH, vp, scale);
  const dist = pointToSegmentDist(px, py, p1.x, p1.y, p2.x, p2.y);
  return dist < 12;
}

export function hitTestOpening(
  px: number, py: number, opening: OpeningElement, walls: WallElement[],
  vp: ViewportState, scale: number, canvasW: number, canvasH: number
): boolean {
  const wall = walls.find(w => w.id === opening.wallId);
  if (!wall) return false;
  const wx = wall.start.x + (wall.end.x - wall.start.x) * opening.position;
  const wy = wall.start.y + (wall.end.y - wall.start.y) * opening.position;
  const sp = worldToScreen(wx, wy, canvasW, canvasH, vp, scale);
  const wdx = wall.end.x - wall.start.x;
  const wdy = wall.end.y - wall.start.y;
  const wlen = Math.sqrt(wdx * wdx + wdy * wdy);
  if (wlen < 0.01) return false;
  const dirX = wdx / wlen;
  const dirY = wdy / wlen;
  const halfW = opening.width / 2;
  const scaleFactor = scale * vp.zoom;
  const dpx = px - sp.x;
  const dpy = py - sp.y;
  const projAlong = dpx * dirX + dpy * dirY;
  const projPerp = -dpx * dirY + dpy * dirX;
  const wallThickPx = wall.thickness * scaleFactor;
  return Math.abs(projAlong) <= halfW * scaleFactor + 15 && Math.abs(projPerp) <= wallThickPx / 2 + 15;
}

// --- Furniture Resize Helpers ---

export function getFurnitureResizeHandle(
  px: number, py: number, el: PlanElement,
  vp: ViewportState, scale: number, canvasW: number, canvasH: number
): 'nw' | 'ne' | 'sw' | 'se' | null {
  const pixelSize = scale * vp.zoom;
  const cos = Math.cos((el.rotation * Math.PI) / 180);
  const sin = Math.sin((el.rotation * Math.PI) / 180);
  const halfW = (el.width * pixelSize) / 2;
  const halfH = (el.height * pixelSize) / 2;
  const center = worldToScreen(el.x, el.y, canvasW, canvasH, vp, scale);

  const corners = [
    { key: 'nw' as const, lx: -halfW, ly: -halfH },
    { key: 'ne' as const, lx: halfW, ly: -halfH },
    { key: 'sw' as const, lx: -halfW, ly: halfH },
    { key: 'se' as const, lx: halfW, ly: halfH },
  ];

  for (const c of corners) {
    const sx = center.x + c.lx * cos - c.ly * sin;
    const sy = center.y + c.lx * sin + c.ly * cos;
    if (Math.hypot(px - sx, py - sy) < 10) return c.key;
  }
  return null;
}

export function applyFurnitureResize(
  handle: string,
  el: PlanElement,
  worldMouse: Point,
  _scale: number
): { newEl: PlanElement } {
  const oldLeft = el.x - el.width / 2;
  const oldRight = el.x + el.width / 2;
  const oldTop = el.y - el.height / 2;
  const oldBottom = el.y + el.height / 2;

  let newX = el.x;
  let newY = el.y;
  let newW = el.width;
  let newH = el.height;
  const minSize = 20;

  switch (handle) {
    case 'se':
      newW = Math.max(minSize, (worldMouse.x - oldLeft));
      newH = Math.max(minSize, (worldMouse.y - oldTop));
      newX = oldLeft + newW / 2;
      newY = oldTop + newH / 2;
      break;
    case 'nw':
      newW = Math.max(minSize, oldRight - worldMouse.x);
      newH = Math.max(minSize, oldBottom - worldMouse.y);
      newX = worldMouse.x + newW / 2;
      newY = worldMouse.y + newH / 2;
      break;
    case 'ne':
      newW = Math.max(minSize, worldMouse.x - oldLeft);
      newH = Math.max(minSize, oldBottom - worldMouse.y);
      newX = oldLeft + newW / 2;
      newY = worldMouse.y + newH / 2;
      break;
    case 'sw':
      newW = Math.max(minSize, oldRight - worldMouse.x);
      newH = Math.max(minSize, worldMouse.y - oldTop);
      newX = worldMouse.x + newW / 2;
      newY = oldTop + newH / 2;
      break;
  }

  return { newEl: { ...el, x: newX, y: newY, width: newW, height: newH } };
}

export function getFurnitureHandles(el: PlanElement, toScreen: (wx: number, wy: number) => Point) {
  const corners = [
    { wx: el.x - el.width / 2, wy: el.y - el.height / 2 },
    { wx: el.x + el.width / 2, wy: el.y - el.height / 2 },
    { wx: el.x + el.width / 2, wy: el.y + el.height / 2 },
    { wx: el.x - el.width / 2, wy: el.y + el.height / 2 },
  ];
  return corners.map(c => toScreen(c.wx, c.wy));
}

export function getOpeningResizeHandle(
  px: number, py: number, opening: OpeningElement, walls: WallElement[],
  vp: ViewportState, scale: number, canvasW: number, canvasH: number
): 'left' | 'right' | null {
  const wall = walls.find(w => w.id === opening.wallId);
  if (!wall) return null;
  const wx = wall.start.x + (wall.end.x - wall.start.x) * opening.position;
  const wy = wall.start.y + (wall.end.y - wall.start.y) * opening.position;
  const sp = worldToScreen(wx, wy, canvasW, canvasH, vp, scale);
  const wdx = wall.end.x - wall.start.x;
  const wdy = wall.end.y - wall.start.y;
  const wlen = Math.sqrt(wdx * wdx + wdy * wdy);
  if (wlen < 0.01) return null;
  const dirX = wdx / wlen;
  const dirY = wdy / wlen;
  const scaleFactor = scale * vp.zoom;
  const halfW = opening.width / 2 * scaleFactor;
  const dpx = px - sp.x;
  const dpy = py - sp.y;
  const projAlong = dpx * dirX + dpy * dirY;
  if (Math.abs(projAlong + halfW) < 14) return 'left';
  if (Math.abs(projAlong - halfW) < 14) return 'right';
  return null;
}

// --- Icons ---

function getMarkerIcon(type: MarkerType): string {
  const icons: Record<MarkerType, string> = {
    socket: '\u26A1', switch: '\u25FC', chandelier: '\uD83D\uDCA1',
    light: '\uD83D\uDD26', towelRail: '\u2668', radiator: '\uD83D\uDD25',
  };
  return icons[type] || '?';
}

function getMarkerLabel(type: MarkerType): string {
  const labels: Record<MarkerType, string> = {
    socket: 'R', switch: 'V', chandelier: 'L',
    light: 'S', towelRail: 'P', radiator: 'Rd',
  };
  return labels[type] || type;
}

// Check if a path is a cycle (first point == last point)
function isCyclePath(path: Array<{ x: number; y: number }>): boolean {
  if (path.length < 4) return false;
  const first = path[0];
  const last = path[path.length - 1];
  return Math.hypot(first.x - last.x, first.y - last.y) < 1.0;
}


// --- Render function ---

export interface RenderData {
  canvas: HTMLCanvasElement;
  backgroundImage: string | null;
  backgroundOpacity: number;
  scale: number | null;
  viewport: ViewportState;
  elements: PlanElement[];
  walls: WallElement[];
  openings: OpeningElement[];
  measures: MeasureLine[];
  rooms: Room[];
  layers: Record<LayerType, boolean>;
  showGrid: boolean;
  selectedElementId: string | null;
  selectedWallId: string | null;
  selectedOpeningId: string | null;
  tempMeasure: { start: Point; end: Point } | null;
  wallPreview: { start: Point; end: Point } | null;
  wallThickness: number;
  chainFrom: Point | null;
  imageCache: React.MutableRefObject<Map<string, HTMLImageElement>>;
  calibratePoints: { pointA: Point | null; pointB: Point | null; isScreen?: boolean } | null;
}

export function renderCanvas(data: RenderData) {
  const {
    canvas, backgroundImage, backgroundOpacity, scale, viewport: vp,
    elements, walls, openings, measures, rooms, layers, showGrid,
    selectedElementId, selectedWallId, selectedOpeningId,
    tempMeasure, wallPreview, wallThickness, chainFrom, imageCache: imgCache,
    calibratePoints,
  } = data;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const canvasW = canvas.width / dpr;
  const canvasH = canvas.height / dpr;

  const toScreen = (wx: number, wy: number): Point =>
    worldToScreen(wx, wy, canvasW, canvasH, vp, scale || 1);

  // 1. Background
  ctx.fillStyle = '#faf9f7';
  ctx.fillRect(0, 0, canvasW, canvasH);

  // 2. Grid
  if (showGrid && scale && scale > 0) {
    const stepPx = GRID_STEP_CM * scale * vp.zoom;
    if (stepPx > 3) {
      // Screen-space grid snapped to world origin (0,0) so it always starts from a visible corner
      const worldOriginScreen = toScreen(0, 0);

      // Find first grid line at or before screen edge, aligned to world grid
      const firstGridX = worldOriginScreen.x - Math.ceil(worldOriginScreen.x / stepPx) * stepPx;
      const firstGridY = worldOriginScreen.y - Math.ceil(worldOriginScreen.y / stepPx) * stepPx;

      // Minor grid (dashed)
      ctx.strokeStyle = '#d5d0c8';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      for (let x = firstGridX; x <= canvasW; x += stepPx) {
        if (x < 0) continue;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvasH); ctx.stroke();
      }
      for (let y = firstGridY; y <= canvasH; y += stepPx) {
        if (y < 0) continue;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvasW, y); ctx.stroke();
      }
      ctx.setLineDash([]);

      // Major grid (every 5th line, solid)
      const majorStepPx = stepPx * 5;
      const firstMajorX = worldOriginScreen.x - Math.ceil(worldOriginScreen.x / majorStepPx) * majorStepPx;
      const firstMajorY = worldOriginScreen.y - Math.ceil(worldOriginScreen.y / majorStepPx) * majorStepPx;

      ctx.strokeStyle = '#c5c0b8';
      ctx.lineWidth = 1;
      for (let x = firstMajorX; x <= canvasW; x += majorStepPx) {
        if (x < 0) continue;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvasH); ctx.stroke();
      }
      for (let y = firstMajorY; y <= canvasH; y += majorStepPx) {
        if (y < 0) continue;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvasW, y); ctx.stroke();
      }

      // Grid labels at major intersections (world cm)
      ctx.fillStyle = '#8a8a8a';
      ctx.font = '9px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      for (let x = firstMajorX; x <= canvasW; x += majorStepPx) {
        if (x < 0) continue;
        const worldX = Math.round((x - worldOriginScreen.x) / (scale * vp.zoom));
        if (Math.abs(worldX) < 5) continue; // skip origin
        ctx.fillText(`${worldX}см`, x + 2, canvasH - 14);
      }
      for (let y = firstMajorY; y <= canvasH; y += majorStepPx) {
        if (y < 0) continue;
        const worldY = Math.round((y - worldOriginScreen.y) / (scale * vp.zoom));
        if (Math.abs(worldY) < 5) continue;
        ctx.fillText(`${worldY}см`, 2, y - 12);
      }
    }
  }

  // 3. Background image
  if (backgroundImage) {
    let img = imgCache.current.get(backgroundImage);
    if (!img) {
      img = new Image();
      img.onload = () => imgCache.current.set(backgroundImage, img!);
      img.src = backgroundImage;
    }
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = backgroundOpacity;
      const imgX = vp.offsetX + canvasW / 2;
      const imgY = vp.offsetY + canvasH / 2;
      const drawW = img.naturalWidth * vp.zoom;
      const drawH = img.naturalHeight * vp.zoom;
      ctx.drawImage(img, imgX, imgY, drawW, drawH);
      ctx.restore();
    }
  }

  // 4. Room fills (FLOOR) — draw FIRST, before walls
  if (rooms.length > 0) {
    for (const room of rooms) {
      // Floor fill — use centerline vertices (walls drawn on top will cover overlap)
      ctx.beginPath();
      const firstScreen = toScreen(room.vertices[0].x, room.vertices[0].y);
      ctx.moveTo(firstScreen.x, firstScreen.y);
      for (let i = 1; i < room.vertices.length; i++) {
        const rsp = toScreen(room.vertices[i].x, room.vertices[i].y);
        ctx.lineTo(rsp.x, rsp.y);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(232, 228, 220, 0.85)';
      ctx.fill();

      // Area label S=X.XX m²
      const centerScreen = toScreen(room.center.x, room.center.y);
      const areaM2 = (room.area / 10000).toFixed(2);
      const label = `S=${areaM2} m²`;
      ctx.font = 'bold 13px Inter, sans-serif';
      ctx.fillStyle = '#4a4a4a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, centerScreen.x, centerScreen.y);
    }
  }

  // 5. Walls — Material-based coloring with HATCH + dark border
  if (layers['walls'] && walls.length > 0) {
    // Group walls by thickness + material
    const materialGroups = new Map<string, WallElement[]>();
    for (const wall of walls) {
      const mat = wall.material || 'aerocrete';
      const key = `${wall.thickness}-${mat}`;
      const group = materialGroups.get(key) || [];
      group.push(wall);
      materialGroups.set(key, group);
    }

    // Draw: sharp miter joins, no rounding
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
    ctx.miterLimit = 10;

    for (const [key, wallGroup] of materialGroups) {
      const [thickStr, matKey] = key.split('-');
      const thick = parseInt(thickStr);
      const material = WALL_MATERIALS.find(m => m.type === matKey);
      const lineW = Math.max(2, thick * (scale || 1) * vp.zoom);
      const fillColor = material?.color || '#e8e4dc';
      const hatchColor = material?.hatchColor;
      const strokeColor = material?.strokeColor || '#333333';

      // Build connected paths
      const processed = new Set<string>();
      const paths: Array<Array<{ x: number; y: number }>> = [];

      for (const wall of wallGroup) {
        if (processed.has(wall.id)) continue;
        const path: Array<{ x: number; y: number }> = [];
        let currentWall = wall;
        let fromStart = true;
        while (currentWall && !processed.has(currentWall.id)) {
          processed.add(currentWall.id);
          const pStart = toScreen(currentWall.start.x, currentWall.start.y);
          const pEnd = toScreen(currentWall.end.x, currentWall.end.y);
          if (fromStart) { path.push(pStart); path.push(pEnd); }
          else { path.push(pEnd); path.push(pStart); }
          const endPt = fromStart ? currentWall.end : currentWall.start;
          let found = false;
          for (const w of wallGroup) {
            if (processed.has(w.id)) continue;
            if (Math.abs(w.start.x - endPt.x) < 0.5 && Math.abs(w.start.y - endPt.y) < 0.5) {
              currentWall = w; fromStart = true; found = true; break;
            }
            if (Math.abs(w.end.x - endPt.x) < 0.5 && Math.abs(w.end.y - endPt.y) < 0.5) {
              currentWall = w; fromStart = false; found = true; break;
            }
          }
          if (!found) break;
        }
        if (path.length >= 2) paths.push(path);
      }

      // Step 1: Material fill
      for (const path of paths) {
        ctx.beginPath();
        ctx.moveTo(path[0].x, path[0].y);
        for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
        if (isCyclePath(path)) ctx.closePath();
        ctx.lineWidth = lineW;
        ctx.strokeStyle = fillColor;
        ctx.stroke();
      }

      // Step 2: Hatch overlay
      if (hatchColor) {
        for (const path of paths) {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(path[0].x, path[0].y);
          for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
          if (isCyclePath(path)) ctx.closePath();
          ctx.lineWidth = lineW;
          ctx.strokeStyle = hatchColor;
          ctx.globalAlpha = 0.5;
          ctx.stroke();
          ctx.globalAlpha = 1.0;
          ctx.restore();
        }
      }

      // Step 3: Bold dark centerline border (2px)
      for (const path of paths) {
        ctx.beginPath();
        ctx.moveTo(path[0].x, path[0].y);
        for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
        if (isCyclePath(path)) ctx.closePath();
        ctx.lineWidth = 2;
        ctx.strokeStyle = strokeColor;
        ctx.stroke();
      }

      // Step 4: Highlight selected wall
      if (selectedWallId) {
        for (const wall of wallGroup) {
          if (wall.id === selectedWallId) {
            const p1 = toScreen(wall.start.x, wall.start.y);
            const p2 = toScreen(wall.end.x, wall.end.y);
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.lineWidth = lineW + 4;
            ctx.strokeStyle = '#7a8a6c';
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.lineWidth = lineW;
            ctx.strokeStyle = fillColor;
            ctx.stroke();
            if (hatchColor) {
              ctx.save();
              ctx.beginPath();
              ctx.moveTo(p1.x, p1.y);
              ctx.lineTo(p2.x, p2.y);
              ctx.lineWidth = lineW;
              ctx.strokeStyle = hatchColor;
              ctx.globalAlpha = 0.5;
              ctx.stroke();
              ctx.globalAlpha = 1.0;
              ctx.restore();
            }
          }
        }
      }
    }

    // Length labels
    for (const wall of walls) {
      const mp1 = toScreen(wall.start.x, wall.start.y);
      const mp2 = toScreen(wall.end.x, wall.end.y);
      const mx = (mp1.x + mp2.x) / 2;
      const my = (mp1.y + mp2.y) / 2;
      const wdx = wall.end.x - wall.start.x;
      const wdy = wall.end.y - wall.start.y;
      const wlen = Math.sqrt(wdx * wdx + wdy * wdy);
      const text = `${wlen.toFixed(0)} cm`;
      ctx.font = 'bold 10px Inter, sans-serif';
      const tm = ctx.measureText(text);
      ctx.fillStyle = 'rgba(247, 245, 242, 0.9)';
      ctx.fillRect(mx - tm.width / 2 - 3, my - 7, tm.width + 6, 14);
      ctx.fillStyle = '#555555';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, mx, my);
    }

    // Demolition X-marks for walls with partitionType === 'demolition'
    for (const wall of walls) {
      if (wall.partitionType === 'demolition') {
        const p1 = toScreen(wall.start.x, wall.start.y);
        const p2 = toScreen(wall.end.x, wall.end.y);
        const wdx = wall.end.x - wall.start.x;
        const wdy = wall.end.y - wall.start.y;
        const wlen = Math.sqrt(wdx * wdx + wdy * wdy);
        if (wlen < 0.01) continue;
        const dirX = wdx / wlen;
        const dirY = wdy / wlen;
        const pixelSize = (scale || 1) * vp.zoom;
        const lineW = Math.max(2, (wall.thickness || 20) * pixelSize);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineWidth = lineW;
        ctx.stroke();
        ctx.clip();
        ctx.strokeStyle = '#c75b39';
        ctx.lineWidth = 1.2;
        ctx.globalAlpha = 0.6;
        const xSpacing = 14;
        const xSize = 5;
        const wlenPx = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        for (let step = 0; step <= wlenPx; step += xSpacing) {
          const cx = p1.x + dirX * step;
          const cy = p1.y + dirY * step;
          for (let row = -1; row <= 1; row += 2) {
            const oy = row * xSize;
            ctx.beginPath();
            ctx.moveTo(cx - xSize, cy + oy);
            ctx.lineTo(cx + xSize, cy - oy);
            ctx.stroke();
          }
        }
        ctx.globalAlpha = 1.0;
        ctx.restore();
      }
    }
  }

  // 5. Wall preview (continuous chain mode) — line with rounded joins
  if (wallPreview && wallPreview.start && wallPreview.end) {
    const s1 = toScreen(wallPreview.start.x, wallPreview.start.y);
    const s2 = toScreen(wallPreview.end.x, wallPreview.end.y);

    const prevWdx = s2.x - s1.x;
    const prevWdy = s2.y - s1.y;
    const prevWlen = Math.sqrt(prevWdx * prevWdx + prevWdy * prevWdy);
    if (prevWlen > 0.5) {
      const previewThick = Math.max(2, wallThickness * (scale || 1) * vp.zoom);

      // Solid green fill
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'miter';
      ctx.miterLimit = 10;
      ctx.beginPath();
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(s2.x, s2.y);
      ctx.lineWidth = previewThick;
      ctx.strokeStyle = 'rgba(76, 175, 80, 0.35)';
      ctx.stroke();

      // Centerline
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#7a9a6a';
      ctx.beginPath();
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(s2.x, s2.y);
      ctx.setLineDash([6, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Length + angle labels
    const wdx = wallPreview.end.x - wallPreview.start.x;
    const wdy = wallPreview.end.y - wallPreview.start.y;
    const wlen = Math.sqrt(wdx * wdx + wdy * wdy);
    const angle = (Math.atan2(wdy, wdx) * 180) / Math.PI;
    const midx = (s1.x + s2.x) / 2;
    const midy = (s1.y + s2.y) / 2;
    ctx.fillStyle = '#7a8a6c';
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${wlen.toFixed(0)} cm`, midx, midy - 6);
    ctx.font = '10px Inter, sans-serif';
    ctx.fillText(`${angle.toFixed(1)} deg`, midx, midy + 10);

    // Chain mode angle display
    if (chainFrom) {
      const prevDx = wallPreview.start.x - chainFrom.x;
      const prevDy = wallPreview.start.y - chainFrom.y;
      const currDx = wallPreview.end.x - wallPreview.start.x;
      const currDy = wallPreview.end.y - wallPreview.start.y;
      const prevAngle = Math.atan2(prevDy, prevDx);
      const currAngle = Math.atan2(currDy, currDx);
      let angleDiff = ((currAngle - prevAngle) * 180) / Math.PI;
      while (angleDiff > 180) angleDiff -= 360;
      while (angleDiff < -180) angleDiff += 360;
      const absAngle = Math.abs(angleDiff);
      const angleLabel = `${absAngle.toFixed(1)} deg`;

      const arcRadius = 25;
      ctx.strokeStyle = '#7a8a6c';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(s1.x, s1.y, arcRadius, prevAngle, currAngle, angleDiff < 0);
      ctx.stroke();

      const labelAngle = (prevAngle + currAngle) / 2;
      const labelX = s1.x + Math.cos(labelAngle) * (arcRadius + 15);
      const labelY = s1.y + Math.sin(labelAngle) * (arcRadius + 15);
      ctx.font = 'bold 11px Inter, sans-serif';
      const tm2 = ctx.measureText(angleLabel);
      ctx.fillStyle = 'rgba(247, 245, 242, 0.9)';
      ctx.fillRect(labelX - tm2.width / 2 - 3, labelY - 7, tm2.width + 6, 14);
      ctx.fillStyle = '#e6a817';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(angleLabel, labelX, labelY);
    }
  }

  // 5.5. Openings (doors & windows)
  if (layers['walls']) {
    for (const opening of openings) {
      const wall = walls.find(w => w.id === opening.wallId);
      if (!wall) continue;

      const wx = wall.start.x + (wall.end.x - wall.start.x) * opening.position;
      const wy = wall.start.y + (wall.end.y - wall.start.y) * opening.position;
      const sp = toScreen(wx, wy);

      const wdx = wall.end.x - wall.start.x;
      const wdy = wall.end.y - wall.start.y;
      const wlen = Math.sqrt(wdx * wdx + wdy * wdy);
      if (wlen < 0.01) continue;

      const halfWidth = opening.width / 2;
      const dirX = wdx / wlen;
      const dirY = wdy / wlen;
      const scaleFactor = (scale || 1) * vp.zoom;
      const startX = sp.x - dirX * halfWidth * scaleFactor;
      const startY = sp.y - dirY * halfWidth * scaleFactor;
      const endX = sp.x + dirX * halfWidth * scaleFactor;
      const endY = sp.y + dirY * halfWidth * scaleFactor;

      if (opening.type === 'door') {
        // 1. Wall cutout
        ctx.strokeStyle = '#f8f6f1';
        ctx.lineWidth = wall.thickness * scaleFactor + 4;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        const wallAngle = Math.atan2(wdy, wdx);
        const doorWidthPx = opening.width * scaleFactor;
        const doorThickPx = Math.max(2, 3 * scaleFactor); // ~3cm door thickness
        const isInside = opening.swingDir === 'inside';

        // Perpendicular normals (perpIn = +90° from wall dir, perpOut = -90°)
        const perpInX = -dirY;
        const perpInY = dirX;
        const perpOutX = dirY;
        const perpOutY = -dirX;

        // Hinge side: left = start of opening, right = end of opening
        const hingeX = opening.swing === 'left' ? startX : endX;
        const hingeY = opening.swing === 'left' ? startY : endY;

        // 2. Door jamb — thin line at hinge side
        ctx.strokeStyle = '#999999';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hingeX + perpInX * doorThickPx * 0.3, hingeY + perpInY * doorThickPx * 0.3);
        ctx.lineTo(hingeX + perpOutX * doorThickPx * 0.3, hingeY + perpOutY * doorThickPx * 0.3);
        ctx.stroke();

        // 3. Door leaf — open at 90°, perpendicular to wall
        // Leaf angle depends ONLY on inside/outside (not on left/right)
        // "inside" = +90° from wall dir, "outside" = -90° from wall dir
        const perpAngle = isInside ? Math.PI / 2 : -Math.PI / 2;
        const leafAngle = wallAngle + perpAngle;
        const leafEndX = hingeX + Math.cos(leafAngle) * doorWidthPx;
        const leafEndY = hingeY + Math.sin(leafAngle) * doorWidthPx;

        // Leaf rectangle — visible gray fill
        // perp to leaf direction
        const leafNormX = Math.cos(leafAngle + Math.PI / 2);
        const leafNormY = Math.sin(leafAngle + Math.PI / 2);
        const halfThick = doorThickPx * 0.6;
        ctx.fillStyle = 'rgba(200, 200, 200, 0.8)';
        ctx.strokeStyle = '#555555';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hingeX + leafNormX * halfThick, hingeY + leafNormY * halfThick);
        ctx.lineTo(hingeX - leafNormX * halfThick, hingeY - leafNormY * halfThick);
        ctx.lineTo(leafEndX - leafNormX * halfThick, leafEndY - leafNormY * halfThick);
        ctx.lineTo(leafEndX + leafNormX * halfThick, leafEndY + leafNormY * halfThick);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 4. Door handle
        const handleDist = doorWidthPx * 0.85;
        const handleX = hingeX + Math.cos(leafAngle) * handleDist;
        const handleY = hingeY + Math.sin(leafAngle) * handleDist;
        ctx.fillStyle = '#4a4a4a';
        ctx.beginPath();
        ctx.arc(handleX, handleY, 3.5, 0, Math.PI * 2);
        ctx.fill();

        // 5. Swing arc — 90° from closed to open
        // Closed: along wall from hinge toward opening center
        const closedAngle = opening.swing === 'left' ? wallAngle : wallAngle + Math.PI;
        // anticlockwise flag: ensures arc is the SHORT 90° path, not the long 270°
        // left+inside=false, left+outside=true, right+inside=true, right+outside=false
        const anticlockwise = (opening.swing === 'left') !== isInside;
        ctx.strokeStyle = '#aaaaaa';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(hingeX, hingeY, doorWidthPx, closedAngle, leafAngle, anticlockwise);
        ctx.stroke();
        ctx.setLineDash([]);

        // 6. Swing radius line
        ctx.strokeStyle = '#bbbbbb';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(hingeX, hingeY);
        ctx.lineTo(leafEndX, leafEndY);
        ctx.stroke();
      } else if (opening.type === 'window') {
        // 1. Wall cutout
        ctx.strokeStyle = '#f8f6f1';
        ctx.lineWidth = wall.thickness * scaleFactor + 4;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        const frameInset = Math.max(1.5, 2 * scaleFactor); // ~2cm frame inset
        const frameDepth = Math.max(2, 3 * scaleFactor);   // ~3cm frame depth (perp to wall)
        const lugSize = Math.max(3, 4 * scaleFactor);       // ~4cm lug size

        const perpLeftX = -dirY;
        const perpLeftY = dirX;
        const perpRightX = dirY;
        const perpRightY = -dirX;

        // Compute outer frame corners (slightly wider than wall cutout)
        const o1x = startX + perpLeftX * frameDepth;
        const o1y = startY + perpLeftY * frameDepth;
        const o2x = endX + perpLeftX * frameDepth;
        const o2y = endY + perpLeftY * frameDepth;
        const o3x = endX + perpRightX * frameDepth;
        const o3y = endY + perpRightY * frameDepth;
        const o4x = startX + perpRightX * frameDepth;
        const o4y = startY + perpRightY * frameDepth;

        // Compute inner frame corners (inset from outer)
        const i1x = startX + dirX * frameInset + perpLeftX * (frameDepth - frameInset);
        const i1y = startY + dirY * frameInset + perpLeftY * (frameDepth - frameInset);
        const i2x = endX - dirX * frameInset + perpLeftX * (frameDepth - frameInset);
        const i2y = endY - dirY * frameInset + perpLeftY * (frameDepth - frameInset);
        const i3x = endX - dirX * frameInset + perpRightX * (frameDepth - frameInset);
        const i3y = endY - dirY * frameInset + perpRightY * (frameDepth - frameInset);
        const i4x = startX + dirX * frameInset + perpRightX * (frameDepth - frameInset);
        const i4y = startY + dirY * frameInset + perpRightY * (frameDepth - frameInset);

        // 2. Fill frame with light gray
        ctx.fillStyle = 'rgba(220, 220, 220, 0.5)';
        ctx.beginPath();
        ctx.moveTo(o1x, o1y);
        ctx.lineTo(o2x, o2y);
        ctx.lineTo(o3x, o3y);
        ctx.lineTo(o4x, o4y);
        ctx.closePath();
        ctx.fill();

        // 3. Outer frame border
        ctx.strokeStyle = '#333333';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(o1x, o1y);
        ctx.lineTo(o2x, o2y);
        ctx.lineTo(o3x, o3y);
        ctx.lineTo(o4x, o4y);
        ctx.closePath();
        ctx.stroke();

        // 4. Inner frame border
        ctx.strokeStyle = '#666666';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(i1x, i1y);
        ctx.lineTo(i2x, i2y);
        ctx.lineTo(i3x, i3y);
        ctx.lineTo(i4x, i4y);
        ctx.closePath();
        ctx.stroke();

        // 5. Glass fill (slightly lighter inside)
        ctx.fillStyle = 'rgba(230, 245, 255, 0.35)';
        ctx.beginPath();
        ctx.moveTo(i1x, i1y);
        ctx.lineTo(i2x, i2y);
        ctx.lineTo(i3x, i3y);
        ctx.lineTo(i4x, i4y);
        ctx.closePath();
        ctx.fill();

        // 6. Side lugs (small squares at corners like on screenshot)
        ctx.fillStyle = '#444444';
        const lugHalf = lugSize / 2;
        // Bottom-left lug
        ctx.fillRect(o4x - lugHalf, o4y - lugHalf, lugSize, lugSize);
        // Bottom-right lug
        ctx.fillRect(o3x - lugHalf, o3y - lugHalf, lugSize, lugSize);
        // Top-left lug
        ctx.fillRect(o1x - lugHalf, o1y - lugHalf, lugSize, lugSize);
        // Top-right lug
        ctx.fillRect(o2x - lugHalf, o2y - lugHalf, lugSize, lugSize);
      }

      // Draw resize handles for selected opening
      if (selectedOpeningId && opening.id === selectedOpeningId) {
        const handleSize = 5;
        const halfWPx = opening.width / 2 * scaleFactor;

        ctx.fillStyle = '#e6a817';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;

        // Left handle
        const lx = sp.x - dirX * halfWPx;
        const ly = sp.y - dirY * halfWPx;
        ctx.beginPath();
        ctx.arc(lx, ly, handleSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Right handle
        const rx = sp.x + dirX * halfWPx;
        const ry = sp.y + dirY * halfWPx;
        ctx.beginPath();
        ctx.arc(rx, ry, handleSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  // 6. Elements
  const visibleElements = elements.filter((el) => layers[el.layer]);
  for (const el of visibleElements) {
    const pos = toScreen(el.x, el.y);
    if (el.type === 'furniture') {
      const pixelSize = (scale || 1) * vp.zoom;
      const ew = el.width * pixelSize;
      const eh = el.height * pixelSize;
      if (ew < 2 || eh < 2) continue;

      const isSelected = el.id === selectedElementId;

      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.rotate((el.rotation * Math.PI) / 180);

      // Draw detailed furniture icon
      ctx.strokeStyle = isSelected ? '#4a6a44' : '#555555';
      ctx.lineWidth = isSelected ? 1.5 : 0.8;
      drawFurnitureIcon(ctx, el.subType, ew, eh);

      if (ew > 30 && eh > 30) {
        ctx.fillStyle = '#4a4a4a';
        ctx.font = `bold ${Math.min(ew, eh) * 0.12}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const labels: Record<string, string> = {
          sofa: 'Диван', bed: 'Кровать', wardrobe: 'Шкаф',
          table: 'Стол', chair: 'Стул', fridge: 'Холод.',
          stove: 'Плита', sink: 'Раков.', toilet: 'Унитаз',
          bathtub: 'Ванна', shower: 'Душ',
        };
        ctx.fillText(labels[el.subType] || el.subType, 0, eh / 2 + 10);
      }

      if (isSelected) {
        ctx.save();
        ctx.rotate((-el.rotation * Math.PI) / 180);
        const label = `${el.width.toFixed(0)} x ${el.height.toFixed(0)} см`;
        ctx.font = 'bold 10px Inter, sans-serif';
        const tm = ctx.measureText(label);
        ctx.fillStyle = 'rgba(247, 245, 242, 0.9)';
        ctx.fillRect(-tm.width / 2 - 4, -eh / 2 - 18, tm.width + 8, 16);
        ctx.fillStyle = '#4a4a4a';
        ctx.fillText(label, 0, -eh / 2 - 6);
        ctx.restore();
      }
      ctx.restore();

      // Draw resize handles for selected furniture (in screen space)
      if (isSelected) {
        const handles = getFurnitureHandles(el, toScreen);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#e6a817';
        ctx.lineWidth = 1.5;
        for (const h of handles) {
          ctx.fillRect(h.x - 4, h.y - 4, 8, 8);
          ctx.strokeRect(h.x - 4, h.y - 4, 8, 8);
        }
      }
    } else if (el.type === 'marker') {
      const ms = 22;
      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.beginPath();
      ctx.arc(0, 0, ms / 2, 0, Math.PI * 2);
      ctx.fillStyle = '#7a8a6c';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(getMarkerIcon(el.subType as MarkerType), 0, 0);
      ctx.fillStyle = '#555555';
      ctx.font = 'bold 9px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(getMarkerLabel(el.subType as MarkerType), 0, ms / 2 + 3);
      ctx.restore();
    } else if (el.type === 'utility') {
      const isSelected = el.id === selectedElementId;
      const uType = el.subType as UtilityType;
      const uItem = UTILITY_ITEMS.find(u => u.type === uType);
      const color = uItem?.color || '#4a7c59';
      const code = uItem?.code || '';
      ctx.save();
      ctx.translate(pos.x, pos.y);

      if (uType === 'radiator') {
        const pixelSize = (scale || 1) * vp.zoom;
        const rw = el.width * pixelSize;
        const rh = el.height * pixelSize;
        ctx.strokeStyle = isSelected ? '#4a6a44' : color;
        ctx.lineWidth = isSelected ? 1.5 : 1;
        ctx.beginPath();
        const rr = 2;
        ctx.moveTo(-rw/2 + rr, -rh/2);
        ctx.lineTo(rw/2 - rr, -rh/2); ctx.arcTo(rw/2, -rh/2, rw/2, -rh/2 + rr, rr);
        ctx.lineTo(rw/2, rh/2 - rr); ctx.arcTo(rw/2, rh/2, rw/2 - rr, rh/2, rr);
        ctx.lineTo(-rw/2 + rr, rh/2); ctx.arcTo(-rw/2, rh/2, -rw/2, rh/2 - rr, rr);
        ctx.lineTo(-rw/2, -rh/2 + rr); ctx.arcTo(-rw/2, -rh/2, -rw/2 + rr, -rh/2, rr);
        ctx.closePath();
        ctx.fillStyle = color + '15';
        ctx.fill();
        ctx.stroke();
        const ribCount = 4;
        for (let i = 1; i <= ribCount; i++) {
          const rx = -rw/2 + (rw * i) / (ribCount + 1);
          ctx.beginPath();
          ctx.moveTo(rx, -rh/2 + 2);
          ctx.lineTo(rx, rh/2 - 2);
          ctx.stroke();
        }
        ctx.fillStyle = isSelected ? '#4a6a44' : '#555';
        ctx.font = 'bold 8px Inter, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('Рад', 0, 0);
      } else {
        const radius = isSelected ? 14 : 12;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fillStyle = color + '18';
        ctx.fill();
        ctx.strokeStyle = isSelected ? '#4a6a44' : color;
        ctx.lineWidth = isSelected ? 1.5 : 1.2;
        ctx.stroke();
        ctx.fillStyle = isSelected ? '#4a6a44' : color;
        ctx.font = `bold ${code.length > 3 ? 7 : 9}px Inter, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(code, 0, 0);
      }

      if (isSelected) {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#e6a817';
        ctx.lineWidth = 1;
        if (uType === 'radiator') {
          const pixelSize = (scale || 1) * vp.zoom;
          const hw = el.width * pixelSize / 2;
          const hh = el.height * pixelSize / 2;
          for (const hx of [-1, 1]) {
            for (const hy of [-1, 1]) {
              ctx.fillRect(hx * hw - 4, hy * hh - 4, 8, 8);
              ctx.strokeRect(hx * hw - 4, hy * hh - 4, 8, 8);
            }
          }
        } else {
          for (const hx of [-1, 1]) {
            for (const hy of [-1, 1]) {
              ctx.fillRect(hx * 12 - 3, hy * 12 - 3, 6, 6);
              ctx.strokeRect(hx * 12 - 3, hy * 12 - 3, 6, 6);
            }
          }
        }
      }
      ctx.restore();
    } else if (el.type === 'socket') {
      // Socket rendering
      const isSelected = el.id === selectedElementId;
      const sType = el.subType as string;
      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.beginPath();
      ctx.arc(0, 0, isSelected ? 14 : 12, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? '#e74c3c' : '#c0392b';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const socketLabels: Record<string, string> = { standard: 'R', wire220v: '220', panel: 'Щ' };
      ctx.fillText(socketLabels[sType] || 'R', 0, 0);
      ctx.fillStyle = '#888';
      ctx.font = 'bold 8px Inter, sans-serif';
      ctx.textBaseline = 'top';
      const socketNames: Record<string, string> = { standard: 'Роз', wire220v: '220В', panel: 'Щит' };
      ctx.fillText(socketNames[sType] || '', 0, 14);
      if (isSelected) {
        ctx.strokeStyle = '#e6a817';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, isSelected ? 16 : 14, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    } else if (el.type === 'lighting') {
      // Lighting rendering
      const isSelected = el.id === selectedElementId;
      const lNum = el.lightNumber;
      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.beginPath();
      ctx.arc(0, 0, isSelected ? 14 : 12, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? '#f39c12' : '#f1c40f';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (lNum !== undefined) {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(lNum), 0, 0);
      }
      if (isSelected) {
        ctx.strokeStyle = '#e6a817';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, isSelected ? 16 : 14, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    } else if (el.type === 'switch') {
      // Switch rendering
      const isSelected = el.id === selectedElementId;
      const swType = el.subType as string;
      const linked = el.linkedLights ?? [];
      ctx.save();
      ctx.translate(pos.x, pos.y);
      const swW = swType === 'double' ? 22 : 14;
      const swH = 18;
      ctx.fillStyle = isSelected ? '#3498db' : '#2980b9';
      ctx.beginPath();
      ctx.roundRect(-swW / 2, -swH / 2, swW, swH, 3);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      if (swType === 'double') {
        ctx.fillRect(-7, -6, 5, 12);
        ctx.fillRect(2, -6, 5, 12);
        ctx.fillStyle = '#ddd';
        ctx.fillRect(-6, -5, 3, 10);
        ctx.fillRect(3, -5, 3, 10);
      } else {
        ctx.fillRect(-3, -6, 6, 12);
        ctx.fillStyle = '#ddd';
        ctx.fillRect(-2, -5, 4, 10);
      }
      if (linked.length > 0) {
        ctx.fillStyle = '#888';
        ctx.font = 'bold 8px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(linked.join(','), 0, 12);
      }
      if (isSelected) {
        ctx.strokeStyle = '#e6a817';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-swW / 2 - 2, -swH / 2 - 2, swW + 4, swH + 4);
      }
      ctx.restore();
    }
  }

  // 6.5. Draw connection lines between lighting and switches with ANY matching number
  const lightingElements = elements.filter(e => e.type === 'lighting');
  const switchElements = elements.filter(e => e.type === 'switch');
  ctx.save();
  ctx.strokeStyle = '#c9a84c';
  ctx.lineWidth = 0.8;
  ctx.setLineDash([4, 3]);
  for (const sw of switchElements) {
    const linkedNums = sw.linkedLights ?? [];
    for (const light of lightingElements) {
      const lightNum = light.lightNumber;
      if (lightNum !== undefined && linkedNums.includes(lightNum)) {
        const sp = toScreen(sw.x, sw.y);
        const lp = toScreen(light.x, light.y);
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y);
        ctx.lineTo(lp.x, lp.y);
        ctx.stroke();
      }
    }
  }
  ctx.setLineDash([]);
  ctx.restore();

  // 7. Measures
  for (const measure of measures) {
    const s1 = toScreen(measure.start.x, measure.start.y);
    const s2 = toScreen(measure.end.x, measure.end.y);
    ctx.strokeStyle = '#333333';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(s1.x, s1.y);
    ctx.lineTo(s2.x, s2.y);
    ctx.stroke();

    const angle = Math.atan2(s2.y - s1.y, s2.x - s1.x);
    const tickLen = 5;
    for (const p of [s1, s2]) {
      ctx.beginPath();
      ctx.moveTo(p.x - Math.sin(angle) * tickLen, p.y + Math.cos(angle) * tickLen);
      ctx.lineTo(p.x + Math.sin(angle) * tickLen, p.y - Math.cos(angle) * tickLen);
      ctx.stroke();
    }

    const mx = (s1.x + s2.x) / 2;
    const my = (s1.y + s2.y) / 2;
    const label = `${measure.distance.toFixed(0)} cm`;
    ctx.font = 'bold 10px Inter, sans-serif';
    const tm = ctx.measureText(label);
    ctx.fillStyle = 'rgba(247, 245, 242, 0.9)';
    ctx.fillRect(mx - tm.width / 2 - 4, my - 14, tm.width + 8, 16);
    ctx.fillStyle = '#4a4a4a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(label, mx, my - 2);
  }

  // 8. Temp measure
  if (tempMeasure) {
    const s1 = toScreen(tempMeasure.start.x, tempMeasure.start.y);
    const s2 = toScreen(tempMeasure.end.x, tempMeasure.end.y);
    ctx.strokeStyle = '#333333';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(s1.x, s1.y);
    ctx.lineTo(s2.x, s2.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const dx = tempMeasure.end.x - tempMeasure.start.x;
    const dy = tempMeasure.end.y - tempMeasure.start.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    ctx.fillStyle = '#7a8a6c';
    ctx.font = 'bold 10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${dist.toFixed(0)} cm`, (s1.x + s2.x) / 2, (s1.y + s2.y) / 2 - 4);
  }

  // 12. Calibration points — screen coords, drawn directly (no world transform)
  if (calibratePoints?.pointA) {
    const a = calibratePoints.pointA;
    ctx.fillStyle = '#e74c3c';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(a.x, a.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e74c3c';
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.fillText('A', a.x - 12, a.y - 10);
  }
  if (calibratePoints?.pointB) {
    const b = calibratePoints.pointB;
    ctx.fillStyle = '#e74c3c';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e74c3c';
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.fillText('B', b.x + 8, b.y - 10);
    if (calibratePoints?.pointA) {
      const a = calibratePoints.pointA;
      ctx.strokeStyle = '#e74c3c';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 3]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      const cdx = b.x - a.x;
      const cdy = b.y - a.y;
      const cdist = Math.sqrt(cdx * cdx + cdy * cdy).toFixed(1);
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      ctx.fillStyle = '#e74c3c';
      ctx.font = 'bold 12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${cdist} px`, midX, midY - 8);
    }
  }
}

export function useCanvas() {
  const imageCache = useRef(new Map<string, HTMLImageElement>());
  return { imageCache };
}


// Draw detailed furniture icons (Remplanner style)
function drawFurnitureIcon(ctx: CanvasRenderingContext2D, subType: string, w: number, h: number) {
  const pad = Math.min(w, h) * 0.08;
  const fw = w - pad * 2;
  const fh = h - pad * 2;
  ctx.save();
  ctx.translate(-w / 2 + pad, -h / 2 + pad);

  // Bounding rect (only stroke, no fill)
  ctx.beginPath();
  ctx.rect(0, 0, fw, fh);
  ctx.stroke();

  switch (subType) {
    case 'sofa': {
      // Backrest outline
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(fw, 0);
      ctx.lineTo(fw, fh * 0.3);
      ctx.lineTo(0, fh * 0.3);
      ctx.closePath();
      ctx.stroke();
      // Seat outline
      ctx.beginPath();
      ctx.moveTo(0, fh * 0.35);
      ctx.lineTo(fw, fh * 0.35);
      ctx.lineTo(fw, fh * 0.75);
      ctx.lineTo(0, fh * 0.75);
      ctx.closePath();
      ctx.stroke();
      // Two cushions
      ctx.beginPath();
      ctx.moveTo(fw * 0.5, fh * 0.35);
      ctx.lineTo(fw * 0.5, fh * 0.75);
      ctx.stroke();
      break;
    }
    case 'bed': {
      // Headboard outline
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(fw, 0);
      ctx.lineTo(fw, fh * 0.15);
      ctx.lineTo(0, fh * 0.15);
      ctx.closePath();
      ctx.stroke();
      // Mattress outline
      ctx.beginPath();
      ctx.moveTo(0, fh * 0.2);
      ctx.lineTo(fw, fh * 0.2);
      ctx.lineTo(fw, fh * 0.9);
      ctx.lineTo(0, fh * 0.9);
      ctx.closePath();
      ctx.stroke();
      // Two pillows
      ctx.beginPath();
      ctx.ellipse(fw * 0.25, fh * 0.3, fw * 0.15, fh * 0.08, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(fw * 0.75, fh * 0.3, fw * 0.15, fh * 0.08, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Blanket fold
      ctx.beginPath();
      ctx.moveTo(0, fh * 0.6);
      ctx.lineTo(fw, fh * 0.6);
      ctx.setLineDash([3, 2]);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }
    case 'wardrobe': {
      ctx.beginPath();
      ctx.moveTo(fw * 0.5, 0);
      ctx.lineTo(fw * 0.5, fh);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(fw * 0.42, fh * 0.5, 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(fw * 0.58, fh * 0.5, 2, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'table': {
      ctx.beginPath();
      ctx.ellipse(fw * 0.5, fh * 0.5, fw * 0.4, fh * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(fw * 0.5, fh * 0.5, 2, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'chair': {
      ctx.beginPath();
      ctx.ellipse(fw * 0.5, fh * 0.55, fw * 0.35, fh * 0.25, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(fw * 0.5, fh * 0.3, fw * 0.25, fh * 0.15, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'fridge': {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(fw, 0);
      ctx.lineTo(fw, fh * 0.25);
      ctx.lineTo(0, fh * 0.25);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(fw * 0.85, fh * 0.05);
      ctx.lineTo(fw * 0.85, fh * 0.2);
      ctx.stroke();
      break;
    }
    case 'stove': {
      const bx = [fw * 0.3, fw * 0.7, fw * 0.3, fw * 0.7];
      const by = [fh * 0.3, fh * 0.3, fh * 0.7, fh * 0.7];
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(bx[i], by[i], Math.min(fw, fh) * 0.1, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(bx[i], by[i], 1, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'sink': {
      ctx.beginPath();
      ctx.ellipse(fw * 0.5, fh * 0.5, fw * 0.35, fh * 0.35, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(fw * 0.5, fh * 0.15);
      ctx.quadraticCurveTo(fw * 0.5, fh * 0.05, fw * 0.65, fh * 0.15);
      ctx.stroke();
      break;
    }
    case 'toilet': {
      ctx.beginPath();
      ctx.rect(fw * 0.25, 0, fw * 0.5, fh * 0.3);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(fw * 0.5, fh * 0.65, fw * 0.3, fh * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(fw * 0.5, fh * 0.65, fw * 0.2, fh * 0.2, 0, 0, Math.PI * 2);
      ctx.setLineDash([2, 2]);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }
    case 'bathtub': {
      ctx.beginPath();
      ctx.moveTo(0, fh * 0.3);
      ctx.lineTo(0, fh * 0.8);
      ctx.quadraticCurveTo(0, fh, fw * 0.5, fh);
      ctx.quadraticCurveTo(fw, fh, fw, fh * 0.8);
      ctx.lineTo(fw, fh * 0.3);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, fh * 0.3);
      ctx.lineTo(fw, fh * 0.3);
      ctx.stroke();
      break;
    }
    case 'shower': {
      ctx.beginPath();
      ctx.ellipse(fw * 0.5, fh * 0.5, fw * 0.4, fh * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(fw * 0.5, fh * 0.5, 3, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    default: {
      ctx.strokeRect(0, 0, fw, fh);
    }
  }
  ctx.restore();
}