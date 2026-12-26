import React, { useEffect, useRef, useState } from 'react';
import { getCanvasPalette } from '../lib/canvasTheme';

type Mode = 'rf' | 'optics';

export default function HeroSignalCanvas() {
  const [mode, setMode] = useState<Mode>('rf');
  const [paused, setPaused] = useState(false);
  const [tx, setTx] = useState({ x: 0.34, y: 0.48 });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);
  const timeRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;

    const renderFrame = (time: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 320;
      const h = canvas.clientHeight || 176;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);

      const pal = getCanvasPalette();
      ctx.fillStyle = pal.surfaceSolid;
      ctx.fillRect(0, 0, w, h);

      // Subtle architectural dot grid
      ctx.fillStyle = pal.border;
      for (let gx = 16; gx < w; gx += 20) {
        for (let gy = 16; gy < h; gy += 20) {
          ctx.fillRect(gx, gy, 1.2, 1.2);
        }
      }

      if (mode === 'rf') {
        const cx = tx.x * w;
        const cy = tx.y * h;
        const wallX = w * 0.62;
        const wallGapTop = h * 0.34;
        const wallGapBot = h * 0.66;

        // Soft prismatic emitter aura
        const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 84);
        grad.addColorStop(0, pal.isDark ? 'rgba(124,108,255,0.28)' : 'rgba(102,92,245,0.20)');
        grad.addColorStop(0.55, pal.isDark ? 'rgba(45,212,240,0.12)' : 'rgba(34,211,238,0.12)');
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Concentric propagating wavefronts
        const rings = 9;
        for (let i = 0; i < rings; i++) {
          const r = ((i * 22 + time * 18) % (Math.max(w, h) * 0.96)) + 8;
          const alpha = Math.max(0.05, 0.42 * (1 - r / (Math.max(w, h) * 0.96)));
          ctx.strokeStyle = i % 2 === 0 ? pal.secondary : pal.inkMuted;
          ctx.globalAlpha = alpha;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // Concrete shadow side
        ctx.fillStyle = pal.isDark ? 'rgba(10,12,18,0.38)' : 'rgba(18,20,28,0.055)';
        if (cx < wallX) ctx.fillRect(wallX, 0, w - wallX, h);
        else ctx.fillRect(0, 0, wallX, h);

        // Concrete wall with doorway opening
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(wallX, 12);
        ctx.lineTo(wallX, wallGapTop);
        ctx.moveTo(wallX, wallGapBot);
        ctx.lineTo(wallX, h - 12);
        ctx.stroke();

        // Transmitter AP dot
        ctx.fillStyle = pal.ink;
        ctx.beginPath();
        ctx.arc(cx, cy, 6.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pal.surfaceSolid;
        ctx.beginPath();
        ctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 532 nm Fabry-Perot Tilted-Wedge Optical Fringes
        const cols = 130;
        const dx = w / cols;
        const shift = (tx.x - 0.5) * 8 + time * 0.42;
        for (let i = 0; i < cols; i++) {
          const u = (i / cols - 0.5) * 2;
          const gauss = Math.exp(-2.0 * u * u);
          const phi = i * 0.52 + shift;
          const r = 0.42;
          const airy = ((1 - r) * (1 - r)) / (1 + r * r - 2 * r * Math.cos(phi));
          const intensity = gauss * (0.25 + 0.75 * airy);
          ctx.fillStyle = pal.isDark
            ? `rgba(45, 212, 240, ${0.07 + intensity * 0.58})`
            : `rgba(59, 71, 204, ${0.05 + intensity * 0.36})`;
          ctx.fillRect(i * dx, 12, dx + 0.6, h - 24);
        }

        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i <= cols; i++) {
          const u = (i / cols - 0.5) * 2;
          const gauss = Math.exp(-2.0 * u * u);
          const phi = i * 0.52 + shift;
          const r = 0.42;
          const airy = ((1 - r) * (1 - r)) / (1 + r * r - 2 * r * Math.cos(phi));
          const px = (i / cols) * w;
          const py = h - 18 - gauss * airy * (h - 40);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      ctx.restore();
    };

    const tick = () => {
      timeRef.current += 0.025;
      renderFrame(timeRef.current);
      if (!reducedMotion && !paused) {
        rafId = requestAnimationFrame(tick);
      }
    };

    renderFrame(timeRef.current);
    if (!reducedMotion && !paused) {
      rafId = requestAnimationFrame(tick);
    }

    const ro = new ResizeObserver(() => renderFrame(timeRef.current));
    ro.observe(canvas);

    const meta = document.querySelector('meta[name="color-scheme"]');
    const mo = new MutationObserver(() => renderFrame(timeRef.current));
    if (meta) mo.observe(meta, { attributes: true, attributeFilter: ['content'] });

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      mo.disconnect();
    };
  }, [mode, tx, paused]);

  const updatePoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.min(0.92, Math.max(0.08, (clientX - rect.left) / rect.width));
    const y = Math.min(0.88, Math.max(0.12, (clientY - rect.top) / rect.height));
    setTx({ x, y });
  };

  return (
    <div className="prism-card p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[0.72rem] font-mono uppercase tracking-wider font-semibold" style={{ color: 'var(--ink-subtle)' }}>
          Live Wave Field
        </span>
        <div className="flex items-center gap-1.5">
          <div
            className="inline-flex rounded-full p-0.5 border text-[0.7rem] font-mono"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}
            role="group"
            aria-label="Select wave field mode"
          >
            <button
              type="button"
              onClick={() => setMode('rf')}
              aria-pressed={mode === 'rf'}
              className="px-2.5 py-0.5 rounded-full cursor-pointer transition-colors"
              style={{
                backgroundColor: mode === 'rf' ? 'var(--accent)' : 'transparent',
                color: mode === 'rf' ? 'var(--accent-contrast)' : 'var(--ink-muted)',
              }}
            >
              RF 5 GHz
            </button>
            <button
              type="button"
              onClick={() => setMode('optics')}
              aria-pressed={mode === 'optics'}
              className="px-2.5 py-0.5 rounded-full cursor-pointer transition-colors"
              style={{
                backgroundColor: mode === 'optics' ? 'var(--accent)' : 'transparent',
                color: mode === 'optics' ? 'var(--accent-contrast)' : 'var(--ink-muted)',
              }}
            >
              Optics 532 nm
            </button>
          </div>

          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="px-2 py-0.5 rounded-full border text-[0.68rem] font-mono cursor-pointer"
            style={{ backgroundColor: 'var(--surface-solid)', borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
          >
            {paused ? 'Play' : 'Pause'}
          </button>
        </div>
      </div>

      <div className="rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={
            mode === 'rf'
              ? 'Interactive 5 GHz RF wave propagation field around a concrete doorway; drag to reposition transmitter'
              : 'Interactive 532 nm Fabry-Perot optical interference fringe field; drag to tune phase'
          }
          onPointerDown={(e) => {
            draggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            updatePoint(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (draggingRef.current) updatePoint(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          className="w-full h-44 block cursor-crosshair"
          style={{ touchAction: 'none' }}
        />
      </div>

      <div className="flex items-center justify-between text-[0.72rem] font-mono" style={{ color: 'var(--ink-subtle)' }}>
        <span>
          {mode === 'rf'
            ? `TX (${(tx.x * 16).toFixed(1)}m, ${(tx.y * 9).toFixed(1)}m) · Drag to move`
            : `Phase Δφ = ${((tx.x - 0.5) * 2).toFixed(2)}π · Drag to tune`}
        </span>
        <a href="/visualizers" className="font-semibold no-underline hover:underline" style={{ color: 'var(--secondary)' }}>
          5 Labs &rarr;
        </a>
      </div>
    </div>
  );
}
