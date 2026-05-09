import type { WallElement, Point } from '@/types/planning';

export interface Room {
  vertices: Point[];       // centerline vertices (for reference)
  innerVertices: Point[];  // offset inward by half thickness (floor boundary)
  area: number;            // floor area in cm²
  center: Point;
}

const TOL = 3.0;

function ptKey(p: Point): string {
  return `${Math.round(p.x)},${Math.round(p.y)}`;
}

function ptsEqual(a: Point, b: Point): boolean {
  return Math.abs(a.x - b.x) < TOL && Math.abs(a.y - b.y) < TOL;
}

function polygonArea(pts: Point[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    a += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
  }
  return Math.abs(a) / 2;
}

function polygonCenter(pts: Point[]): Point {
  let sx = 0, sy = 0;
  for (const p of pts) { sx += p.x; sy += p.y; }
  return { x: sx / pts.length, y: sy / pts.length };
}

// Offset polygon inward by half wall thickness
function offsetPolygon(vertices: Point[], halfThickness: number): Point[] {
  if (vertices.length < 3) return vertices;
  
  const result: Point[] = [];
  const n = vertices.length;
  
  for (let i = 0; i < n; i++) {
    const prev = vertices[(i - 1 + n) % n];
    const curr = vertices[i];
    const next = vertices[(i + 1) % n];
    
    // Edge vectors
    const e1x = curr.x - prev.x;
    const e1y = curr.y - prev.y;
    const e1len = Math.hypot(e1x, e1y);
    if (e1len < 0.01) { result.push({ ...curr }); continue; }
    
    const e2x = next.x - curr.x;
    const e2y = next.y - curr.y;
    const e2len = Math.hypot(e2x, e2y);
    if (e2len < 0.01) { result.push({ ...curr }); continue; }
    
    // Unit normals pointing inward (assuming CCW winding)
    const n1x = -e1y / e1len;
    const n1y = e1x / e1len;
    const n2x = -e2y / e2len;
    const n2y = e2x / e2len;
    
    // Average normal (bisector)
    let bx = (n1x + n2x) / 2;
    let by = (n1y + n2y) / 2;
    const blen = Math.hypot(bx, by);
    if (blen < 0.01) { result.push({ ...curr }); continue; }
    
    bx /= blen;
    by /= blen;
    
    // Distance to move = halfThickness / sin(halfAngle)
    // Approximate: just move by halfThickness along bisector
    const dot = n1x * bx + n1y * by; // cos of angle between normal and bisector
    const moveDist = dot > 0.01 ? halfThickness / dot : halfThickness;
    
    result.push({
      x: curr.x + bx * moveDist,
      y: curr.y + by * moveDist,
    });
  }
  
  return result;
}

// NEW: Merge close points before building adjacency
function mergeClosePoints(walls: WallElement[]): WallElement[] {
  const MERGE_TOL = 5.0; // 5cm tolerance

  // Collect all unique endpoints
  const allPoints: Point[] = [];
  for (const w of walls) {
    allPoints.push({ ...w.start });
    allPoints.push({ ...w.end });
  }

  // Union-find / clustering: merge points within tolerance
  const clusters: Point[][] = [];
  for (const p of allPoints) {
    let found = false;
    for (const cluster of clusters) {
      const rep = cluster[0];
      if (Math.hypot(p.x - rep.x, p.y - rep.y) < MERGE_TOL) {
        cluster.push(p);
        found = true;
        break;
      }
    }
    if (!found) clusters.push([p]);
  }

  // Compute cluster centers
  const mergedPoints: Point[] = clusters.map(c => ({
    x: c.reduce((s, p) => s + p.x, 0) / c.length,
    y: c.reduce((s, p) => s + p.y, 0) / c.length,
  }));

  // Helper: find nearest merged point
  function findMerged(p: Point): Point {
    let best = mergedPoints[0];
    let bestDist = Infinity;
    for (const mp of mergedPoints) {
      const d = Math.hypot(p.x - mp.x, p.y - mp.y);
      if (d < bestDist) { bestDist = d; best = mp; }
    }
    return best;
  }

  // Rewrite walls with merged endpoints
  return walls.map(w => ({
    ...w,
    start: findMerged(w.start),
    end: findMerged(w.end),
  }));
}

// Build adjacency: pointKey -> list of connected points
function buildAdj(walls: WallElement[]): Map<string, Point[]> {
  const adj = new Map<string, Point[]>();
  for (const w of walls) {
    const k1 = ptKey(w.start);
    const k2 = ptKey(w.end);
    if (!adj.has(k1)) adj.set(k1, []);
    if (!adj.has(k2)) adj.set(k2, []);
    adj.get(k1)!.push(w.end);
    adj.get(k2)!.push(w.start);
  }
  return adj;
}

// Simple DFS to find one cycle
function findOneCycle(adj: Map<string, Point[]>, startKey: string): Point[] | null {
  const start = (() => { const [x, y] = startKey.split(',').map(Number); return { x, y }; })();
  const path: Point[] = [start];
  const visited = new Set<string>();
  visited.add(startKey);

  function dfs(current: Point): boolean {
    if (path.length > 3 && ptsEqual(current, start)) {
      return true; // found cycle
    }
    if (path.length > 20) return false;

    const neighbors = adj.get(ptKey(current)) || [];
    for (const next of neighbors) {
      const nk = ptKey(next);
      if (path.length > 2 && ptsEqual(next, start)) {
        path.push(next);
        return true;
      }
      if (visited.has(nk)) continue;
      if (path.length > 1 && ptsEqual(next, path[path.length - 2])) continue;

      visited.add(nk);
      path.push(next);
      if (dfs(next)) return true;
      path.pop();
      visited.delete(nk);
    }
    return false;
  }

  const neighbors = adj.get(startKey) || [];
  for (const next of neighbors) {
    const nk = ptKey(next);
    visited.add(nk);
    path.push(next);
    if (dfs(next)) return path;
    path.pop();
    visited.delete(nk);
  }
  return null;
}

// Check if two points are close (within tolerance)
function ptsClose(a: Point, b: Point, tol: number = 1.0): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) < tol;
}

// Add a point to array only if not already close to an existing point
function addIfNotClose(pts: Point[], newPt: Point, tol: number = 1.0): void {
  for (const p of pts) {
    if (ptsClose(p, newPt, tol)) return;
  }
  pts.push({ ...newPt });
}

// Find intersection point of two line segments (not just lines)
function segmentIntersection(a1: Point, a2: Point, b1: Point, b2: Point): Point | null {
  const x1 = a1.x, y1 = a1.y, x2 = a2.x, y2 = a2.y;
  const x3 = b1.x, y3 = b1.y, x4 = b2.x, y4 = b2.y;

  const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
  if (Math.abs(denom) < 1e-10) return null; // parallel or collinear

  const px = ((x1 * y2 - y1 * x2) * (x3 - x4) - (x1 - x2) * (x3 * y4 - y3 * x4)) / denom;
  const py = ((x1 * y2 - y1 * x2) * (y3 - y4) - (y1 - y2) * (x3 * y4 - y3 * x4)) / denom;

  // Check if intersection is on both segments (with small epsilon)
  const eps = 1e-6;
  const onSeg = (px: number, py: number, sx1: number, sy1: number, sx2: number, sy2: number): boolean => {
    const minX = Math.min(sx1, sx2) - eps, maxX = Math.max(sx1, sx2) + eps;
    const minY = Math.min(sy1, sy2) - eps, maxY = Math.max(sy1, sy2) + eps;
    return px >= minX && px <= maxX && py >= minY && py <= maxY;
  };

  if (onSeg(px, py, x1, y1, x2, y2) && onSeg(px, py, x3, y3, x4, y4)) {
    return { x: px, y: py };
  }
  return null;
}

// Split all walls at their intersection points
function splitWallsAtIntersections(walls: WallElement[]): WallElement[] {
  if (walls.length < 2) return walls;

  // Collect all points for each wall (start, end, and intersection points)
  const pointsByIndex: Point[][] = [];
  for (let i = 0; i < walls.length; i++) {
    pointsByIndex.push([{ ...walls[i].start }, { ...walls[i].end }]);
  }

  // Find all pairwise intersections
  for (let i = 0; i < walls.length; i++) {
    for (let j = i + 1; j < walls.length; j++) {
      const pt = segmentIntersection(walls[i].start, walls[i].end, walls[j].start, walls[j].end);
      if (pt) {
        addIfNotClose(pointsByIndex[i], pt);
        addIfNotClose(pointsByIndex[j], pt);
      }
    }
  }

  // Split each wall into segments between consecutive points
  const result: WallElement[] = [];
  let nextId = 0;
  for (let i = 0; i < walls.length; i++) {
    const wall = walls[i];
    let pts = pointsByIndex[i];

    // Sort points by their position along the wall (parameter t)
    const dx = wall.end.x - wall.start.x;
    const dy = wall.end.y - wall.start.y;
    const lenSq = dx * dx + dy * dy;

    if (lenSq < 0.01) {
      // Zero-length wall, keep as-is
      result.push({ ...wall, id: 'w' + (nextId++) });
      continue;
    }

    pts.sort((a, b) => {
      const ta = ((a.x - wall.start.x) * dx + (a.y - wall.start.y) * dy) / lenSq;
      const tb = ((b.x - wall.start.x) * dx + (b.y - wall.start.y) * dy) / lenSq;
      return ta - tb;
    });

    // Create segments between consecutive points
    for (let k = 0; k < pts.length - 1; k++) {
      if (ptsClose(pts[k], pts[k + 1], 0.5)) continue; // skip near-zero-length segments
      result.push({
        ...wall,
        id: 'w' + (nextId++),
        start: pts[k],
        end: pts[k + 1],
      });
    }
  }

  return result;
}

export function detectRooms(walls: WallElement[]): Room[] {
  if (walls.length < 3) return [];

  // Step 1: Split walls at all intersection points (T-junctions, X-crossings)
  const splitWalls = splitWallsAtIntersections(walls);

  // Step 2: Merge close endpoints so walls connect into a graph
  const mergedWalls = mergeClosePoints(splitWalls);

  // Use average wall thickness for offset
  const avgThickness = mergedWalls.reduce((s, w) => s + w.thickness, 0) / mergedWalls.length;
  const halfThickness = avgThickness / 2;

  const adj = buildAdj(mergedWalls);
  const seen = new Set<string>();
  const rooms: Room[] = [];

  for (const startKey of adj.keys()) {
    if (seen.has(startKey)) continue;

    const cycle = findOneCycle(adj, startKey);
    if (!cycle || cycle.length < 4) continue;

    // Deduplicate
    const cycleKeys = cycle.map(ptKey).sort().join(':');
    if (seen.has(cycleKeys)) continue;
    seen.add(cycleKeys);

    // Remove duplicate start point at end
    const uniqueVerts = cycle.slice(0, -1);
    if (uniqueVerts.length < 3) continue;

    const area = polygonArea(uniqueVerts);
    if (area < 500) continue; // minimum 500 cm²

    const innerVertices = offsetPolygon(uniqueVerts, halfThickness);
    const innerArea = polygonArea(innerVertices);

    rooms.push({
      vertices: uniqueVerts,
      innerVertices,
      area: innerArea,
      center: polygonCenter(innerVertices),
    });
  }

  // Return largest room
  return rooms.sort((a, b) => b.area - a.area).slice(0, 10);
}
