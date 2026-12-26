import React, { useEffect, useRef, useState } from 'react';
import { getCanvasPalette } from '../lib/canvasTheme';

type Mode = 'rf' | 'optics';

export default function HeroSignalCanvas() {
  const [mode, setMode] = useState<Mode>('rf');
  const [tx, setTx] = useState({ x: 0.34, y: 0.46 });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let t = 0;

    const renderFrame = (time: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 300;
      const h = canvas.clientHeight || 168;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);

      const pal = getCanvasPalette();
      const bg = pal.surfaceSolid;
      const ink = pal.ink;
      const secondary = pal.secondary;
      const border = pal.border;
      const isDark = pal.isDark;

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle architectural dot grid
      ctx.fillStyle = border;
      for (let gx = 16; gx < w; gx += 20) {
        for (let gy = 16; gy < h; gy += 20) {
          ctx.fillRect(gx, gy, 1.2, 1.2);
        }
      }

      if (mode === 'rf') {
        const cx = tx.x * w;
        const cy = tx.y * h;

        // Miniature room partition walls (echoing MANAR BIM walls)
        const wallX = w * 0.62;
        const wallGapTop = h * 0.36;
        const wallGapBot = h * 0.64;

        // Concentric propagating wavefronts with attenuation behind wall
        const rings = 9;
        for (let i = 0; i < rings; i++) {
          const r = ((i * 22 + time * 18) % (Math.max(w, h) * 0.95)) + 8;
          const alpha = Math.max(0.04, 0.36 * (1 - r / (Math.max(w, h) * 0.95)));
          ctx.strokeStyle = secondary;
          ctx.globalAlpha = alpha;
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // Shadow tint on opposite side of concrete wall
        ctx.fillStyle = isDark ? 'rgba(12,16,24,0.34)' : 'rgba(20,25,44,0.05)';
        if (cx < wallX) {
          ctx.fillRect(wallX, 0, w - wallX, h);
        } else {
          ctx.fillRect(0, 0, wallX, h);
        }

        // Draw crisp concrete partition with doorway gap
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(wallX, 12);
        ctx.lineTo(wallX, wallGapTop);
        ctx.moveTo(wallX, wallGapBot);
        ctx.lineTo(wallX, h - 12);
        ctx.stroke();

        // Transmitter AP node
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Live Optical Fabry-Perot Tilted-Wedge Interference Field
        const cols = 120;
        const dx = w / cols;
        const shift = (tx.x - 0.5) * 8 + time * 0.45;
        for (let i = 0; i < cols; i++) {
          const u = (i / cols - 0.5) * 2;
          const gauss = Math.exp(-2.1 * u * u);
          const phi = i * 0.52 + shift;
          const r = 0.42;
          const airy = ((1 - r) * (1 - r)) / (1 + r * r - 2 * r * Math.cos(phi));
          const intensity = gauss * (0.28 + 0.72 * airy);
          ctx.fillStyle = isDark
            ? `rgba(125, 224, 180, ${0.08 + intensity * 0.62})`
            : `rgba(22, 94, 62, ${0.06 + intensity * 0.44})`;
          ctx.fillRect(i * dx, 12, dx + 0.6, h - 24);
        }

        // Subtle 1D overlay curve
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i <= cols; i++) {
          const u = (i / cols - 0.5) * 2;
          const gauss = Math.exp(-2.1 * u * u);
          const phi = i * 0.52 + shift;
          const r = 0.42;
          const airy = ((1 - r) * (1 - r)) / (1 + r * r - 2 * r * Math.cos(phi));
          const val = gauss * airy;
          const px = (i / cols) * w;
          const py = h - 18 - val * (h - 40);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      ctx.restore();
    };

    const tick = () => {
      t += 0.025;
      renderFrame(t);
      if (!reducedMotion) {
        rafId = requestAnimationFrame(tick);
      }
    };

    renderFrame(0);
    if (!reducedMotion) {
      rafId = requestAnimationFrame(tick);
    }

    const ro = new ResizeObserver(() => renderFrame(t));
    ro.observe(canvas);

    const meta = document.querySelector('meta[name="color-scheme"]');
    const mo = new MutationObserver(() => renderFrame(t));
    if (meta) mo.observe(meta, { attributes: true, attributeFilter: ['content'] });

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      mo.disconnect();
    };
  }, [mode, tx]);

  const updatePoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.min(0.92, Math.max(0.08, (clientX - rect.left) / rect.width));
    const y = Math.min(0.88, Math.max(0.12, (clientY - rect.top) / rect.height));
    setTx({ x, y });
  };

  return (
    <div className="card-surface p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[0.7rem] font-mono uppercase tracking-wider font-semibold" style={{ color: 'var(--ink-subtle)' }}>
          Interactive Field
        </span>
        <div
          className="inline-flex rounded-lg p-0.5 border text-[0.7rem] font-mono"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}
          role="group"
          aria-label="Select wave field mode"
        >
          <button
            type="button"
            onClick={() => setMode('rf')}
            aria-pressed={mode === 'rf'}
            className="px-2 py-0.5 rounded-md cursor-pointer transition-colors"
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
            className="px-2 py-0.5 rounded-md cursor-pointer transition-colors"
            style={{
              backgroundColor: mode === 'optics' ? 'var(--accent)' : 'transparent',
              color: mode === 'optics' ? 'var(--accent-contrast)' : 'var(--ink-muted)',
            }}
          >
            Optics 532 nm
          </button>
        </div>
      </div>

      <div
        className="rounded-xl overflow-hidden border relative"
        style={{ borderColor: 'var(--border)' }}
      >
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={
            mode === 'rf'
              ? 'Interactive 5 GHz indoor RF propagation wave field around a concrete partition; click or drag to move transmitter'
              : 'Interactive 532 nm Fabry-Perot optical interference fringe field; click or drag to shift refractive index phase'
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
          className="w-full h-36 block cursor-crosshair"
          style={{ touchAction: 'none' }}
        />
      </div>

      <div className="flex items-center justify-between text-[0.7rem] font-mono" style={{ color: 'var(--ink-subtle)' }}>
        <span>
          {mode === 'rf'
            ? `AP (${(tx.x * 16).toFixed(1)}m, ${(tx.y * 9).toFixed(1)}m) · Drag to move`
            : `Δφ = ${((tx.x - 0.5) * 2).toFixed(2)}π · Drag to tune`}
        </span>
        <a href="/visualizers" className="font-semibold no-underline hover:underline" style={{ color: 'var(--secondary)' }}>
          Full lab &rarr;
        </a>
      </div>
    </div>
  );
}
