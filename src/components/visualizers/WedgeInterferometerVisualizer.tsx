import React, { useEffect, useMemo, useRef, useState } from 'react';

const D_UM = 4220;
const SLOPE_S = 0.003547;
const PIXEL_PITCH = 2.2;
const LAMBDA_UM = 0.532;
const NW = 1.333;
const DN_DC = 0.0014;
const ROI_W = 240; // px window around beam center

function airy(phi: number, r: number): number {
  const num = (1 - r) * (1 - r);
  const den = 1 + r * r - 2 * r * Math.cos(phi);
  return num / den;
}

export default function WedgeInterferometerVisualizer() {
  const [glucosePct, setGlucosePct] = useState(0.15);
  const [rEff, setREff] = useState(0.28);
  const [visibility, setVisibility] = useState(0.49);
  const [showRefOverlay, setShowRefOverlay] = useState(true);
  const [showParasite, setShowParasite] = useState(false);

  const ccdCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const plotCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const physics = useMemo(() => {
    const ns = NW + DN_DC * glucosePct;
    const hUm = LAMBDA_UM / (2 * ns * SLOPE_S);
    const hPx = hUm / PIXEL_PITCH;
    const finesseCoeff = (4 * rEff) / Math.pow(1 - rEff, 2);
    const finesse = (Math.PI * Math.sqrt(rEff)) / (1 - rEff);
    const fwhmRad = 4 * Math.asin(Math.min(1, 1 / Math.sqrt(finesseCoeff)));
    const fwhmPx = (hPx * fwhmRad) / (2 * Math.PI);
    const xCenterUm = 1280 * PIXEL_PITCH;
    const ellCenter = D_UM + SLOPE_S * xCenterUm;
    const dxShiftPx = ((ns - NW) * ellCenter) / (ns * SLOPE_S * PIXEL_PITCH);

    return { ns, hPx, finesse, fwhmPx, dxShiftPx };
  }, [glucosePct, rEff]);

  useEffect(() => {
    const drawAll = () => {
      const ccd = ccdCanvasRef.current;
      const plot = plotCanvasRef.current;
      if (!ccd || !plot) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const ccdW = ccd.clientWidth || 560;
      const ccdH = ccd.clientHeight || 136;
      ccd.width = Math.round(ccdW * dpr);
      ccd.height = Math.round(ccdH * dpr);

      const ccdCtx = ccd.getContext('2d');
      if (ccdCtx) {
        const img = ccdCtx.createImageData(ccd.width, ccd.height);
        const data = img.data;
        const w = ccd.width;
        const h = ccd.height;
        const cx = w / 2;
        const cy = h / 2;
        const sigX = w * 0.31;
        const sigY = h * 0.42;
        const pxScale = ROI_W / w;
        const pCx = w * 0.62;
        const pCy = h * 0.48;

        for (let py = 0; py < h; py++) {
          const dy = (py - cy) / sigY;
          const gy = Math.exp(-0.5 * dy * dy);
          const tiltPhase = 0.0025 * (py - cy) * pxScale;
          for (let px = 0; px < w; px++) {
            const dx = (px - cx) / sigX;
            const g = Math.exp(-0.5 * dx * dx) * gy;
            const colPx = 1280 + (px - cx) * pxScale;
            const xUm = colPx * PIXEL_PITCH;
            const phi = ((4 * Math.PI * physics.ns) / LAMBDA_UM) * (D_UM + SLOPE_S * xUm) + tiltPhase;
            const t = airy(phi, rEff);
            let f0 = 1 - visibility + visibility * t;

            if (showParasite) {
              const dist = Math.hypot((px - pCx) * pxScale, (py - pCy) * pxScale);
              const ring = 0.24 * Math.exp(-dist / 36) * Math.cos(dist * 0.58);
              const core = dist < 11 ? 0.58 : 1;
              f0 = Math.max(0.05, f0 * core + ring);
            }

            const greenVal = Math.min(255, Math.max(0, Math.round(32 + 178 * g * f0)));
            const redVal = Math.min(255, Math.max(0, Math.round(44 + 28 * g * f0)));
            const blueVal = Math.min(255, Math.max(0, Math.round(38 + 20 * g * f0)));
            const idx = (py * w + px) * 4;
            data[idx] = redVal;
            data[idx + 1] = greenVal;
            data[idx + 2] = blueVal;
            data[idx + 3] = 255;
          }
        }
        ccdCtx.putImageData(img, 0, 0);

        // Draw center reference line
        ccdCtx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
        ccdCtx.setLineDash([5 * dpr, 4 * dpr]);
        ccdCtx.lineWidth = 1.4 * dpr;
        ccdCtx.beginPath();
        ccdCtx.moveTo(cx, 0);
        ccdCtx.lineTo(cx, h);
        ccdCtx.stroke();
        ccdCtx.setLineDash([]);
      }

      // Draw 1D Intensity Profile
      const plotW = plot.clientWidth || 560;
      const plotH = plot.clientHeight || 190;
      plot.width = Math.round(plotW * dpr);
      plot.height = Math.round(plotH * dpr);
      const ctx = plot.getContext('2d');
      if (!ctx) return;

      ctx.scale(dpr, dpr);
      const styles = getComputedStyle(document.documentElement);
      const bg = styles.getPropertyValue('--bg-subtle').trim() || '#f0eee9';
      const border = styles.getPropertyValue('--border').trim() || '#dcd8ce';
      const inkMuted = styles.getPropertyValue('--ink-muted').trim() || '#444c5c';
      const accent = styles.getPropertyValue('--accent').trim() || '#0d4fa8';
      const secondary = styles.getPropertyValue('--secondary').trim() || '#0b6e78';

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, plotW, plotH);

      const pad = { left: 42, right: 16, top: 18, bottom: 30 };
      const innerW = plotW - pad.left - pad.right;
      const innerH = plotH - pad.top - pad.bottom;

      // Grid lines
      ctx.strokeStyle = border;
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const y = pad.top + (innerH * i) / 4;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(pad.left + innerW, y);
        ctx.stroke();
      }

      const sampleCurve = (nVal: number, color: string, dashed: boolean) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = dashed ? 1.5 : 2.2;
        ctx.setLineDash(dashed ? [5, 4] : []);
        ctx.beginPath();
        const steps = 320;
        for (let i = 0; i <= steps; i++) {
          const frac = i / steps;
          const relPx = (frac - 0.5) * ROI_W;
          const colPx = 1280 + relPx;
          const xUm = colPx * PIXEL_PITCH;
          const g = Math.exp(-0.5 * Math.pow(relPx / (ROI_W * 0.31), 2));
          const phi = ((4 * Math.PI * nVal) / LAMBDA_UM) * (D_UM + SLOPE_S * xUm);
          const f0 = 1 - visibility + visibility * airy(phi, rEff);
          const normI = 0.14 + 0.82 * g * f0;
          const x = pad.left + frac * innerW;
          const y = pad.top + (1 - normI) * innerH;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      };

      if (showRefOverlay) {
        sampleCurve(NW, inkMuted, true);
      }
      sampleCurve(physics.ns, secondary || accent, false);

      // Axis labels
      ctx.fillStyle = inkMuted;
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'left';
      ctx.fillText('1.0', 10, pad.top + 4);
      ctx.fillText('0.0', 10, pad.top + innerH + 4);
      ctx.textAlign = 'center';
      ctx.fillText('Sensor Position x around Beam Center (1280 ± 120 px)', pad.left + innerW / 2, plotH - 8);
    };

    drawAll();
    const ro = new ResizeObserver(drawAll);
    if (ccdCanvasRef.current) ro.observe(ccdCanvasRef.current);
    if (plotCanvasRef.current) ro.observe(plotCanvasRef.current);

    const observer = new MutationObserver(drawAll);
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) observer.observe(meta, { attributes: true, attributeFilter: ['content'] });

    return () => {
      ro.disconnect();
      observer.disconnect();
    };
  }, [physics, rEff, visibility, showRefOverlay, showParasite]);

  return (
    <section
      id="wedge-interferometer"
      className="card-surface p-5 sm:p-7 space-y-6 scroll-mt-24"
      aria-labelledby="vis-wedge-title"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <span
            className="inline-block text-xs font-mono px-2.5 py-0.5 rounded-full"
            style={{ backgroundColor: 'var(--secondary-soft)', color: 'var(--secondary)' }}
          >
            Optical Physics · Fabry–Pérot Wedge
          </span>
          <h2 id="vis-wedge-title" className="text-xl sm:text-2xl font-bold">
            Wedge-Interferometer Fringe &amp; Sensitivity Explorer
          </h2>
          <p className="text-sm max-w-2xl" style={{ color: 'var(--ink-muted)' }}>
            Interactive implementation of the calibrated Fabry–Pérot cavity model (λ = 532 nm, d = 4220 μm,
            S = 0.003547, p = 2.2 μm/px). Increase glucose concentration to observe fringes shifting leftward toward the
            thinner end of the cavity.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setREff(0.28);
              setVisibility(0.49);
            }}
            className="tap-target px-3 py-1.5 rounded-lg border text-xs font-mono font-medium cursor-pointer"
            style={{
              backgroundColor: Math.abs(rEff - 0.28) < 0.02 ? 'var(--accent-soft)' : 'var(--bg-subtle)',
              borderColor: Math.abs(rEff - 0.28) < 0.02 ? 'var(--accent)' : 'var(--border)',
              color: 'var(--ink)',
            }}
          >
            Calibrated v2 (r=0.28)
          </button>
          <button
            type="button"
            onClick={() => {
              setREff(0.85);
              setVisibility(1.0);
            }}
            className="tap-target px-3 py-1.5 rounded-lg border text-xs font-mono font-medium cursor-pointer"
            style={{
              backgroundColor: Math.abs(rEff - 0.85) < 0.02 ? 'var(--accent-soft)' : 'var(--bg-subtle)',
              borderColor: Math.abs(rEff - 0.85) < 0.02 ? 'var(--accent)' : 'var(--border)',
              color: 'var(--ink)',
            }}
          >
            Ideal Al (r=0.85)
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="rounded-xl p-3.5 border space-y-2" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}>
          <div className="flex justify-between text-xs font-mono">
            <label htmlFor="wedge-glucose" style={{ color: 'var(--ink)' }}>
              Glucose Conc. C (% w/v)
            </label>
            <span style={{ color: 'var(--accent)' }}>{glucosePct.toFixed(2)}%</span>
          </div>
          <input
            id="wedge-glucose"
            type="range"
            min="0"
            max="0.75"
            step="0.01"
            value={glucosePct}
            onChange={(e) => setGlucosePct(parseFloat(e.target.value))}
            className="w-full cursor-pointer"
          />
          <p className="text-[0.72rem] font-mono" style={{ color: 'var(--ink-subtle)' }}>
            n_s = {physics.ns.toFixed(5)} RIU (DI-water = 1.33300)
          </p>
        </div>

        <div className="rounded-xl p-3.5 border space-y-2" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}>
          <div className="flex justify-between text-xs font-mono">
            <label htmlFor="wedge-reff" style={{ color: 'var(--ink)' }}>
              Effective Reflectance r_eff
            </label>
            <span style={{ color: 'var(--accent)' }}>{rEff.toFixed(2)}</span>
          </div>
          <input
            id="wedge-reff"
            type="range"
            min="0.15"
            max="0.85"
            step="0.01"
            value={rEff}
            onChange={(e) => setREff(parseFloat(e.target.value))}
            className="w-full cursor-pointer"
          />
          <p className="text-[0.72rem] font-mono" style={{ color: 'var(--ink-subtle)' }}>
            Walk-off reduces finesse from 19.3 → {physics.finesse.toFixed(2)}
          </p>
        </div>

        <div className="rounded-xl p-3.5 border space-y-2 sm:col-span-2 lg:col-span-1" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}>
          <div className="flex justify-between text-xs font-mono">
            <label htmlFor="wedge-vis" style={{ color: 'var(--ink)' }}>
              Fringe Visibility η
            </label>
            <span style={{ color: 'var(--accent)' }}>{visibility.toFixed(2)}</span>
          </div>
          <input
            id="wedge-vis"
            type="range"
            min="0.2"
            max="1"
            step="0.01"
            value={visibility}
            onChange={(e) => setVisibility(parseFloat(e.target.value))}
            className="w-full cursor-pointer"
          />
          <div className="flex flex-wrap gap-3 pt-0.5 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer" style={{ color: 'var(--ink-muted)' }}>
              <input
                type="checkbox"
                checked={showRefOverlay}
                onChange={(e) => setShowRefOverlay(e.target.checked)}
              />
              <span>Ref overlay</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer" style={{ color: 'var(--ink-muted)' }}>
              <input
                type="checkbox"
                checked={showParasite}
                onChange={(e) => setShowParasite(e.target.checked)}
              />
              <span>Dust diffraction</span>
            </label>
          </div>
        </div>
      </div>

      {/* Live Visual Output */}
      <div className="space-y-3">
        <div className="rounded-xl overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
          <div className="px-3.5 py-2 text-xs font-mono flex items-center justify-between border-b" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)', color: 'var(--ink-muted)' }}>
            <span>Simulated 2D Green-Channel CCD Spot (532 nm)</span>
            <span>Dashed yellow = beam center</span>
          </div>
          <canvas
            ref={ccdCanvasRef}
            role="img"
            aria-label={`Simulated 2D CCD wedge interferogram for refractive index ${physics.ns.toFixed(5)} RIU showing parallel vertical green interference fringes`}
            className="w-full h-32 sm:h-36 block"
          />
        </div>

        <div className="rounded-xl overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
          <div className="px-3.5 py-2 text-xs font-mono flex flex-wrap items-center justify-between gap-2 border-b" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)', color: 'var(--ink-muted)' }}>
            <span>1D Horizontal Intensity Cut I(x)</span>
            <span>Solid = Sample ({glucosePct.toFixed(2)}% glucose) · Dashed = DI-Water Ref</span>
          </div>
          <canvas
            ref={plotCanvasRef}
            role="img"
            aria-label={`1D intensity profile comparing sample and DI-water reference fringes with leftward shift of ${physics.dxShiftPx.toFixed(2)} pixels`}
            className="w-full h-44 sm:h-48 block"
          />
        </div>
      </div>

      {/* Live Telemetry */}
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3" aria-live="polite">
        {[
          { label: 'Fringe Period h_px', value: `${physics.hPx.toFixed(2)} px` },
          { label: 'Leftward Shift Δx', value: `${physics.dxShiftPx.toFixed(2)} px` },
          { label: 'Cavity Finesse ℱ', value: physics.finesse.toFixed(2) },
          { label: 'Fringe FWHM', value: `${physics.fwhmPx.toFixed(2)} px` },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-lg px-3.5 py-2.5 border"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}
          >
            <dt className="text-[0.7rem] font-mono uppercase tracking-wider" style={{ color: 'var(--ink-subtle)' }}>
              {item.label}
            </dt>
            <dd className="text-base sm:text-lg font-bold font-mono mt-0.5" style={{ color: 'var(--ink)' }}>
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
