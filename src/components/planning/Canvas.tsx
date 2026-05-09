import { useEffect, useRef, useState, useCallback } from 'react';
import { renderCanvas } from '@/hooks/useCanvas';
import type { RenderData } from '@/hooks/useCanvas';

interface CanvasProps {
  renderDataRef: React.MutableRefObject<RenderData>;
  onMouseDown: (e: React.MouseEvent<HTMLCanvasElement>) => void;
  onMouseMove: (e: React.MouseEvent<HTMLCanvasElement>) => void;
  onMouseUp: (e: React.MouseEvent<HTMLCanvasElement>) => void;
  onWheel: (e: React.WheelEvent<HTMLCanvasElement>) => void;
  onContextMenu: (e: React.MouseEvent<HTMLCanvasElement>) => void;
}

export default function Canvas({
  renderDataRef,
  onMouseDown,
  onMouseMove,
  onMouseUp,
  onWheel,
  onContextMenu,
}: CanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [, setTick] = useState(0);
  const tickRef = useRef(0);
  const forceUpdate = useCallback(() => {
    tickRef.current += 1;
    setTick(tickRef.current);
  }, []);

  // rAF loop for continuous rendering
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      forceUpdate();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [forceUpdate]);

  // Render
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let canvas = container.querySelector('canvas') as HTMLCanvasElement | null;
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.style.position = 'absolute';
      canvas.style.top = '0';
      canvas.style.left = '0';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      canvas.addEventListener('mousedown', (e) => onMouseDown(e as any));
      canvas.addEventListener('mousemove', (e) => onMouseMove(e as any));
      canvas.addEventListener('mouseup', (e) => onMouseUp(e as any));
      canvas.addEventListener('wheel', (e) => onWheel(e as any), { passive: false });
      canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); onContextMenu(e as any); });
      container.appendChild(canvas);
    }

    const dpr = window.devicePixelRatio || 1;
    const rect = container.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;

    if (w > 0 && h > 0 && (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr))) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Update render data and render
    renderDataRef.current.canvas = canvas;
    renderCanvas(renderDataRef.current);
  });

  return (
    <div
      ref={containerRef}
      className="flex-1 relative overflow-hidden"
      style={{ cursor: 'crosshair', minWidth: 0 }}
    />
  );
}
