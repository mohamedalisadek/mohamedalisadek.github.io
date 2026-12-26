import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getCanvasPalette } from '../../lib/canvasTheme';

type FaultMode = 'high' | 'low' | 'healthy';

function weightedMedian(values: number[], weights: number[]): number {
  const pairs = values
    .map((v, i) => ({ v, w: weights[i] }))
    .sort((a, b) => a.v - b.v);
  const total = weights.reduce((a, b) => a + b, 0);
  let cum = 0;
  for (let i = 0; i < pairs.length; i++) {
    cum += pairs[i].w;
    if (Math.abs(cum - total / 2) < 1e-9 && i + 1 < pairs.length) {
      // Exact alpha = 0.5 tie boundary -> midpoint/tie-rule zone
      return 0.5 * (pairs[i].v + pairs[i + 1].v);
    }
    if (cum > total / 2) return pairs[i].v;
  }
  return pairs[pairs.length - 1].v;
}

function weightedMean(values: number[], weights: number[]): number {
  const total = weights.reduce((a, b) => a + b, 0);
  return values.reduce((acc, v, i) => acc + v * weights[i], 0) / total;
}

export default function OranArbiterVisualizer() {
  const [alpha, setAlpha] = useState(0.42);
  const [faultMode, setFaultMode] = useState<FaultMode>('high');
  const [pThroughput, setPThroughput] = useState(0.72);
  const [pEnergy, setPEnergy] = useState(0.44);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const pFaulty = faultMode === 'high' ? 1.0 : faultMode === 'low' ? 0.0 : 0.58;

  const result = useMemo(() => {
    const hMin = Math.min(pThroughput, pEnergy);
    const hMax = Math.max(pThroughput, pEnergy);
    const wHealthy = (1 - alpha) / 2;
    const vals = [pThroughput, pEnergy, pFaulty];
    const wts = [wHealthy, wHealthy, alpha];

    // Baseline clean arbiter with healthy nominal proposal (0.58)
    const cleanVals = [pThroughput, pEnergy, 0.58];
    const lpClean = weightedMedian(cleanVals, wts);
    const qpClean = weightedMean(cleanVals, wts);

    const lpAct = weightedMedian(vals, wts);
    const qpAct = weightedMean(vals, wts);

    const excursion = (x: number) => Math.max(0, hMin - x, x - hMax);

    return {
      hMin,
      hMax,
      lpAct,
      qpAct,
      lpDev: Math.abs(lpAct - lpClean),
      qpDev: Math.abs(qpAct - qpClean),
      lpExc: excursion(lpAct),
      qpExc: excursion(qpAct),
    };
  }, [alpha, pFaulty, pThroughput, pEnergy]);

  useEffect(() => {
    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 560;
      const h = canvas.clientHeight || 220;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.scale(dpr, dpr);
      const pal = getCanvasPalette();
      const bg = pal.surfaceSolid;
      const border = pal.border;
      const ink = pal.ink;
      const inkMuted = pal.inkMuted;
      const secondary = pal.secondary;
      const warn = pal.warn;

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const pad = { left: 48, right: 20, top: 20, bottom: 34 };
      const iw = w - pad.left - pad.right;
      const ih = h - pad.top - pad.bottom;

      const mapX = (a: number) => pad.left + ((a - 0.05) / 0.7) * iw;
      const mapY = (v: number) => pad.top + (1 - v) * ih;

      // Grid lines
      ctx.strokeStyle = border;
      ctx.lineWidth = 1;
      for (const yv of [0, 0.25, 0.5, 0.75, 1]) {
        const y = mapY(yv);
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(pad.left + iw, y);
        ctx.stroke();
      }

      // Shaded healthy hull band
      ctx.fillStyle = 'rgba(22, 130, 82, 0.13)';
      const yTop = mapY(result.hMax);
      const yBot = mapY(result.hMin);
      ctx.fillRect(pad.left, yTop, iw, yBot - yTop);

      // alpha = 0.5 breakdown vertical line
      ctx.strokeStyle = warn;
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.4;
      const xHalf = mapX(0.5);
      ctx.beginPath();
      ctx.moveTo(xHalf, pad.top);
      ctx.lineTo(xHalf, pad.top + ih);
      ctx.stroke();
      ctx.setLineDash([]);

      // Plot LP curve vs QP curve across alpha in [0.05, 0.75]
      const steps = 140;
      const plotSeries = (fn: (a: number) => number, color: string, dashed: boolean) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.3;
        ctx.setLineDash(dashed ? [6, 4] : []);
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const a = 0.05 + (i / steps) * 0.7;
          const wh = (1 - a) / 2;
          const yVal = fn(a);
          const x = mapX(a);
          const y = mapY(yVal);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          void wh;
        }
        ctx.stroke();
        ctx.setLineDash([]);
      };

      plotSeries((a) => weightedMean([pThroughput, pEnergy, pFaulty], [(1 - a) / 2, (1 - a) / 2, a]), warn, true);
      plotSeries((a) => weightedMedian([pThroughput, pEnergy, pFaulty], [(1 - a) / 2, (1 - a) / 2, a]), secondary, false);

      // Current alpha marker
      const curX = mapX(alpha);
      ctx.strokeStyle = ink;
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(curX, pad.top);
      ctx.lineTo(curX, pad.top + ih);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // LP dot
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.arc(curX, mapY(result.lpAct), 5, 0, Math.PI * 2);
      ctx.fill();

      // QP square
      ctx.fillStyle = warn;
      ctx.fillRect(curX - 4.5, mapY(result.qpAct) - 4.5, 9, 9);

      // Labels
      ctx.fillStyle = inkMuted;
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'right';
      ctx.fillText('1.0', pad.left - 8, mapY(1) + 4);
      ctx.fillText('0.5', pad.left - 8, mapY(0.5) + 4);
      ctx.fillText('0.0', pad.left - 8, mapY(0) + 4);

      ctx.textAlign = 'center';
      ctx.fillText('α = 0.5 cliff', xHalf, pad.top - 5);
      ctx.fillText('Faulty xApp Weight α (0.05 → 0.75)', pad.left + iw / 2, h - 8);
    };

    draw();
    const ro = new ResizeObserver(draw);
    if (canvasRef.current) ro.observe(canvasRef.current);
    const meta = document.querySelector('meta[name="color-scheme"]');
    const mo = new MutationObserver(draw);
    if (meta) mo.observe(meta, { attributes: true, attributeFilter: ['content'] });
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [alpha, pFaulty, pThroughput, pEnergy, result]);

  return (
    <section
      id="oran-arbiter"
      className="card-surface p-5 sm:p-7 space-y-5 scroll-mt-24"
      aria-labelledby="vis-oran-title"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <span
            className="inline-block text-xs font-mono px-2.5 py-0.5 rounded-full"
            style={{ backgroundColor: 'var(--secondary-soft)', color: 'var(--secondary)' }}
          >
            Open RAN · Near-RT RIC Convex Arbiter
          </span>
          <h2 id="vis-oran-title" className="text-xl sm:text-2xl font-bold">
            O-RAN xApp Conflict Resolution: LP (ℓ₁) vs. QP (ℓ₂²)
          </h2>
          <p className="text-sm max-w-2xl" style={{ color: 'var(--ink-muted)' }}>
            Sweep the faulty xApp&apos;s weight α across the 0.50 breakdown boundary: <strong>LP</strong> keeps zero
            excursion outside the green healthy proposal interval for all α &lt; 0.50, while <strong>QP</strong>{' '}
            responds smoothly everywhere.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 shrink-0" role="group" aria-label="Select xApp fault injection">
          {(
            [
              { id: 'high', label: 'Fault = 1.0 (Max)' },
              { id: 'low', label: 'Fault = 0.0 (Zero)' },
              { id: 'healthy', label: 'Healthy (0.58)' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFaultMode(f.id)}
              aria-pressed={faultMode === f.id}
              className="tap-target px-3 py-1.5 rounded-xl border text-xs font-mono font-medium cursor-pointer"
              style={{
                backgroundColor: faultMode === f.id ? 'var(--accent)' : 'var(--bg-subtle)',
                color: faultMode === f.id ? 'var(--accent-contrast)' : 'var(--ink-muted)',
                borderColor: faultMode === f.id ? 'var(--accent)' : 'var(--border)',
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl p-3.5 border space-y-2" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}>
          <div className="flex justify-between text-xs font-mono">
            <label htmlFor="oran-alpha" style={{ color: 'var(--ink)' }}>Faulty xApp Weight α</label>
            <span style={{ color: 'var(--secondary)' }}>{alpha.toFixed(2)}</span>
          </div>
          <input
            id="oran-alpha"
            type="range"
            min="0.10"
            max="0.70"
            step="0.01"
            value={alpha}
            onChange={(e) => setAlpha(parseFloat(e.target.value))}
            className="w-full cursor-pointer"
          />
        </div>

        <div className="rounded-xl p-3.5 border space-y-2" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}>
          <div className="flex justify-between text-xs font-mono">
            <label htmlFor="oran-tp" style={{ color: 'var(--ink)' }}>Throughput xApp Proposal</label>
            <span style={{ color: 'var(--secondary)' }}>{pThroughput.toFixed(2)}</span>
          </div>
          <input
            id="oran-tp"
            type="range"
            min="0.50"
            max="0.90"
            step="0.02"
            value={pThroughput}
            onChange={(e) => setPThroughput(parseFloat(e.target.value))}
            className="w-full cursor-pointer"
          />
        </div>

        <div className="rounded-xl p-3.5 border space-y-2" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}>
          <div className="flex justify-between text-xs font-mono">
            <label htmlFor="oran-en" style={{ color: 'var(--ink)' }}>Energy xApp Proposal</label>
            <span style={{ color: 'var(--secondary)' }}>{pEnergy.toFixed(2)}</span>
          </div>
          <input
            id="oran-en"
            type="range"
            min="0.15"
            max="0.55"
            step="0.02"
            value={pEnergy}
            onChange={(e) => setPEnergy(parseFloat(e.target.value))}
            className="w-full cursor-pointer"
          />
        </div>
      </div>

      {/* Chart */}
      <div className="rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
        <div
          className="px-3.5 py-2 text-xs font-mono flex flex-wrap items-center justify-between gap-2 border-b"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
        >
          <span>Executed Radio Action vs. Faulty xApp Weight α</span>
          <span>Solid ● = LP (ℓ₁) · Dashed ■ = QP (ℓ₂²) · Shaded = Healthy Hull</span>
        </div>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`O-RAN LP vs QP arbiter curve at faulty weight ${alpha.toFixed(2)}: LP healthy excursion ${result.lpExc.toFixed(3)}, QP healthy excursion ${result.qpExc.toFixed(3)}`}
          className="w-full h-56 block"
        />
      </div>

      {/* Telemetry */}
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3" aria-live="polite">
        <div className="rounded-xl px-3.5 py-2.5 border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}>
          <dt className="text-[0.68rem] font-mono uppercase" style={{ color: 'var(--ink-subtle)' }}>LP Executed Action</dt>
          <dd className="text-base sm:text-lg font-bold font-mono mt-0.5" style={{ color: 'var(--ink)' }}>{result.lpAct.toFixed(3)}</dd>
        </div>
        <div className="rounded-xl px-3.5 py-2.5 border" style={{ backgroundColor: result.lpExc === 0 ? 'var(--success-bg)' : 'var(--private-bg)', borderColor: result.lpExc === 0 ? 'var(--success-border)' : 'var(--private-border)' }}>
          <dt className="text-[0.68rem] font-mono uppercase" style={{ color: 'var(--ink-subtle)' }}>LP Healthy Excursion</dt>
          <dd className="text-base sm:text-lg font-bold font-mono mt-0.5" style={{ color: result.lpExc === 0 ? 'var(--success-ink)' : 'var(--private-ink)' }}>
            {result.lpExc.toFixed(3)}
          </dd>
        </div>
        <div className="rounded-xl px-3.5 py-2.5 border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}>
          <dt className="text-[0.68rem] font-mono uppercase" style={{ color: 'var(--ink-subtle)' }}>QP Executed Action</dt>
          <dd className="text-base sm:text-lg font-bold font-mono mt-0.5" style={{ color: 'var(--ink)' }}>{result.qpAct.toFixed(3)}</dd>
        </div>
        <div className="rounded-xl px-3.5 py-2.5 border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}>
          <dt className="text-[0.68rem] font-mono uppercase" style={{ color: 'var(--ink-subtle)' }}>QP Healthy Excursion</dt>
          <dd className="text-base sm:text-lg font-bold font-mono mt-0.5" style={{ color: result.qpExc > 0 ? 'var(--private-ink)' : 'var(--success-ink)' }}>
            {result.qpExc.toFixed(3)}
          </dd>
        </div>
      </dl>
    </section>
  );
}
