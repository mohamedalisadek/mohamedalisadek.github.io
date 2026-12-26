import React, { useEffect, useMemo, useRef, useState } from 'react';

type BandKey = '2.4' | '5' | '6';

interface Wall {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  material: 'concrete' | 'drywall' | 'glass';
}

interface ApNode {
  id: number;
  label: string;
  x: number; // meters (0..20)
  y: number; // meters (0..12)
}

const FLOOR_W = 20;
const FLOOR_H = 12;

const BANDS: Record<
  BandKey,
  { label: string; freqMHz: number; eirpDbm: number; loss: Record<Wall['material'], number>; note: string }
> = {
  '2.4': {
    label: '2.4 GHz (NTRA 20 dBm)',
    freqMHz: 2437,
    eirpDbm: 20,
    loss: { concrete: 16.2, drywall: 3.1, glass: 2.1 },
    note: 'Longest reach through concrete; 20 MHz channels 1/6/11',
  },
  '5': {
    label: '5 GHz U-NII-1 (NTRA 23 dBm)',
    freqMHz: 5250,
    eirpDbm: 23,
    loss: { concrete: 26.0, drywall: 4.8, glass: 3.4 },
    note: '~26 dB loss per 20 cm concrete slab (ITU-R P.2040-4)',
  },
  '6': {
    label: '6 GHz U-NII-5 (NTRA 24 dBm)',
    freqMHz: 6175,
    eirpDbm: 24,
    loss: { concrete: 29.5, drywall: 5.5, glass: 4.1 },
    note: 'Indoor LPI 5925–6425 MHz; steepest wall shadowing',
  },
};

// Realistic 20m x 12m multi-room building floor (corridor + 6 rooms + doorways)
const WALLS: Wall[] = [
  // Outer concrete envelope
  { x1: 0, y1: 0, x2: 20, y2: 0, material: 'concrete' },
  { x1: 20, y1: 0, x2: 20, y2: 12, material: 'concrete' },
  { x1: 20, y1: 12, x2: 0, y2: 12, material: 'concrete' },
  { x1: 0, y1: 12, x2: 0, y2: 0, material: 'concrete' },
  // Central corridor top wall (y = 4.6) with doorway gaps
  { x1: 0, y1: 4.6, x2: 2.6, y2: 4.6, material: 'concrete' },
  { x1: 3.8, y1: 4.6, x2: 9.2, y2: 4.6, material: 'concrete' },
  { x1: 10.5, y1: 4.6, x2: 15.8, y2: 4.6, material: 'drywall' },
  { x1: 17.0, y1: 4.6, x2: 20, y2: 4.6, material: 'drywall' },
  // Central corridor bottom wall (y = 7.4) with doorway gaps
  { x1: 0, y1: 7.4, x2: 4.8, y2: 7.4, material: 'drywall' },
  { x1: 6.0, y1: 7.4, x2: 12.2, y2: 7.4, material: 'concrete' },
  { x1: 13.5, y1: 7.4, x2: 20, y2: 7.4, material: 'concrete' },
  // Top room dividers (concrete structural core + drywall)
  { x1: 6.6, y1: 0, x2: 6.6, y2: 4.6, material: 'concrete' },
  { x1: 13.4, y1: 0, x2: 13.4, y2: 4.6, material: 'drywall' },
  // Glass partition in reception/lab
  { x1: 6.6, y1: 4.6, x2: 6.6, y2: 7.4, material: 'glass' },
  // Bottom room dividers
  { x1: 8.5, y1: 7.4, x2: 8.5, y2: 12, material: 'drywall' },
  { x1: 14.5, y1: 7.4, x2: 14.5, y2: 12, material: 'concrete' },
];

const ROOM_LABELS = [
  { text: 'Lab A (Concrete)', x: 3.3, y: 2.2 },
  { text: 'Clinic Room', x: 10.0, y: 2.2 },
  { text: 'Office Suite', x: 16.7, y: 2.2 },
  { text: 'Corridor', x: 10.2, y: 6.0 },
  { text: 'Lecture Hall', x: 4.2, y: 9.7 },
  { text: 'Seminar', x: 11.5, y: 9.7 },
  { text: 'Shielded Core', x: 17.2, y: 9.7 },
];

function segmentsIntersect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number
): boolean {
  const denom = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
  if (Math.abs(denom) < 1e-9) return false;
  const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / denom;
  const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / denom;
  return t > 0 && t < 1 && u > 0 && u < 1;
}

function rssiColor(rssi: number): [number, number, number] {
  // Matches MANAR Deliverable 3 coverage bands
  if (rssi >= -67) return [31, 138, 91]; // Strong (> -67 dBm)
  if (rssi >= -75) return [43, 134, 158]; // Good (-75 to -67)
  if (rssi >= -85) return [224, 169, 62]; // Fair (-85 to -75)
  return [199, 73, 73]; // Weak (<= -85 dBm)
}

export default function ManarWifiVisualizer() {
  const [band, setBand] = useState<BandKey>('5');
  const [apCount, setApCount] = useState<1 | 2>(2);
  const [showUncertainty, setShowUncertainty] = useState(false);
  const [aps, setAps] = useState<ApNode[]>([
    { id: 1, label: 'AP-1', x: 4.6, y: 6.0 },
    { id: 2, label: 'AP-2', x: 15.2, y: 6.0 },
  ]);
  const [stats, setStats] = useState({ strongPct: 0, weakPct: 0, medianRssi: -70, ms: 0 });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragApIdRef = useRef<number | null>(null);

  const activeAps = useMemo(() => (apCount === 1 ? aps.slice(0, 1) : aps), [aps, apCount]);
  const bandCfg = BANDS[band];

  useEffect(() => {
    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const t0 = performance.now();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 640;
      const cssH = Math.round(cssW * (FLOOR_H / FLOOR_W));
      canvas.style.height = `${cssH}px`;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Grid simulation at 0.20 m resolution (100 x 60 = 6,000 cells)
      const cols = 100;
      const rows = 60;
      const off = document.createElement('canvas');
      off.width = cols;
      off.height = rows;
      const offCtx = off.getContext('2d');
      if (!offCtx) return;
      const img = offCtx.createImageData(cols, rows);
      const data = img.data;

      const freqTerm = 20 * Math.log10(bandCfg.freqMHz) - 27.55;
      const rssiList: number[] = [];
      let strong = 0;
      let weak = 0;

      for (let r = 0; r < rows; r++) {
        const py = ((r + 0.5) / rows) * FLOOR_H;
        for (let c = 0; c < cols; c++) {
          const px = ((c + 0.5) / cols) * FLOOR_W;
          let bestRssi = -130;
          let minWallsHit = 99;

          for (const ap of activeAps) {
            const dist3d = Math.max(1.0, Math.hypot(px - ap.x, py - ap.y, 1.8));
            let wallLoss = 0;
            let hits = 0;
            for (const w of WALLS) {
              if (segmentsIntersect(ap.x, ap.y, px, py, w.x1, w.y1, w.x2, w.y2)) {
                wallLoss += bandCfg.loss[w.material];
                hits++;
              }
            }
            const pathLoss = 20 * Math.log10(dist3d) + freqTerm + wallLoss;
            const rx = bandCfg.eirpDbm - pathLoss;
            if (rx > bestRssi) {
              bestRssi = rx;
              minWallsHit = hits;
            }
          }

          rssiList.push(bestRssi);
          if (bestRssi >= -67) strong++;
          if (bestRssi <= -85) weak++;

          const [cr, cg, cb] = rssiColor(bestRssi);
          // Optional Phase 2 surrogate uncertainty highlight behind >= 2 walls
          const highUnc = showUncertainty && minWallsHit >= 2;
          const checker = highUnc && (c + r) % 2 === 0;
          const idx = (r * cols + c) * 4;
          data[idx] = checker ? Math.min(255, cr + 55) : cr;
          data[idx + 1] = checker ? Math.min(255, cg + 35) : cg;
          data[idx + 2] = checker ? Math.min(255, cb + 70) : cb;
          data[idx + 3] = 228;
        }
      }

      offCtx.putImageData(img, 0, 0);

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(off, 0, 0, cssW, cssH);
      ctx.imageSmoothingEnabled = true;

      const sx = cssW / FLOOR_W;
      const sy = cssH / FLOOR_H;

      // Draw walls
      for (const w of WALLS) {
        ctx.beginPath();
        ctx.moveTo(w.x1 * sx, w.y1 * sy);
        ctx.lineTo(w.x2 * sx, w.y2 * sy);
        if (w.material === 'concrete') {
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 4;
          ctx.setLineDash([]);
        } else if (w.material === 'drywall') {
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 2.2;
          ctx.setLineDash([]);
        } else {
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([5, 3]);
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Room labels
      ctx.font = '600 11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      for (const rl of ROOM_LABELS) {
        const lx = rl.x * sx;
        const ly = rl.y * sy;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        const tw = ctx.measureText(rl.text).width + 10;
        ctx.beginPath();
        ctx.roundRect(lx - tw / 2, ly - 9, tw, 17, 5);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(rl.text, lx, ly + 3);
      }

      // Draw draggable AP handles
      for (const ap of activeAps) {
        const ax = ap.x * sx;
        const ay = ap.y * sy;

        ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.beginPath();
        ctx.arc(ax, ay, 13, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#14192c';
        ctx.lineWidth = 2.6;
        ctx.stroke();

        ctx.fillStyle = '#14192c';
        ctx.font = '700 9.5px ui-monospace, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(ap.label, ax, ay + 3.5);
      }

      ctx.restore();

      rssiList.sort((a, b) => a - b);
      const medianRssi = rssiList[Math.floor(rssiList.length / 2)] ?? -70;
      const total = cols * rows;
      const elapsed = performance.now() - t0;
      setStats({
        strongPct: (strong / total) * 100,
        weakPct: (weak / total) * 100,
        medianRssi,
        ms: elapsed,
      });
    };

    draw();
    const ro = new ResizeObserver(draw);
    if (canvasRef.current) ro.observe(canvasRef.current);
    return () => ro.disconnect();
  }, [activeAps, bandCfg, showUncertainty]);

  const toFloorCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 10, y: 6 };
    const rect = canvas.getBoundingClientRect();
    const x = Math.min(FLOOR_W - 0.6, Math.max(0.6, ((clientX - rect.left) / rect.width) * FLOOR_W));
    const y = Math.min(FLOOR_H - 0.6, Math.max(0.6, ((clientY - rect.top) / rect.height) * FLOOR_H));
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = toFloorCoords(e.clientX, e.clientY);
    let nearestId = activeAps[0].id;
    let bestDist = Infinity;
    for (const ap of activeAps) {
      const d = Math.hypot(ap.x - pt.x, ap.y - pt.y);
      if (d < bestDist) {
        bestDist = d;
        nearestId = ap.id;
      }
    }
    dragApIdRef.current = nearestId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setAps((prev) => prev.map((a) => (a.id === nearestId ? { ...a, x: pt.x, y: pt.y } : a)));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragApIdRef.current === null) return;
    const pt = toFloorCoords(e.clientX, e.clientY);
    const id = dragApIdRef.current;
    setAps((prev) => prev.map((a) => (a.id === id ? { ...a, x: pt.x, y: pt.y } : a)));
  };

  const handlePointerUp = () => {
    dragApIdRef.current = null;
  };

  return (
    <section
      id="manar-wifi"
      className="card-surface p-5 sm:p-7 space-y-5 scroll-mt-24"
      aria-labelledby="vis-manar-title"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <span
            className="inline-block text-xs font-mono px-2.5 py-0.5 rounded-full"
            style={{ backgroundColor: 'var(--secondary-soft)', color: 'var(--secondary)' }}
          >
            AI + Wireless · MANAR Lite (COST 231 + ITU-R P.2040-4)
          </span>
          <h2 id="vis-manar-title" className="text-xl sm:text-2xl font-bold">
            Interactive Indoor Wi-Fi Coverage Playground
          </h2>
          <p className="text-sm max-w-2xl" style={{ color: 'var(--ink-muted)' }}>
            Drag <strong>AP-1</strong> and <strong>AP-2</strong> across concrete, drywall, and glass rooms to test
            live wall-aware propagation under Egypt NTRA v1.3 indoor EIRP caps — the same live-drag physics driving my{' '}
            <a href="/projects/wifi-planner" className="underline underline-offset-4" style={{ color: 'var(--secondary)' }}>
              MANAR graduation project
            </a>
            .
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setApCount(2);
              setAps([
                { id: 1, label: 'AP-1', x: 4.8, y: 6.0 },
                { id: 2, label: 'AP-2', x: 15.6, y: 5.8 },
              ]);
            }}
            className="tap-target px-3 py-1.5 rounded-xl border text-xs font-mono font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--surface-solid)', borderColor: 'var(--border)', color: 'var(--ink)' }}
          >
            Corridor Preset
          </button>
          <button
            type="button"
            onClick={() => {
              setApCount(2);
              setAps([
                { id: 1, label: 'AP-1', x: 1.8, y: 1.8 },
                { id: 2, label: 'AP-2', x: 2.5, y: 10.2 },
              ]);
            }}
            className="tap-target px-3 py-1.5 rounded-xl border text-xs font-mono font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--private-bg)', borderColor: 'var(--private-border)', color: 'var(--private-ink)' }}
          >
            Poor Corner Preset
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="inline-flex flex-wrap gap-1.5" role="group" aria-label="Select frequency band">
          {(Object.keys(BANDS) as BandKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setBand(key)}
              aria-pressed={band === key}
              className="tap-target px-3 py-1.5 rounded-xl border text-xs font-mono font-medium cursor-pointer"
              style={{
                backgroundColor: band === key ? 'var(--accent)' : 'var(--bg-subtle)',
                color: band === key ? 'var(--accent-contrast)' : 'var(--ink-muted)',
                borderColor: band === key ? 'var(--accent)' : 'var(--border)',
              }}
            >
              {BANDS[key].label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setApCount((c) => (c === 2 ? 1 : 2))}
          className="tap-target px-3 py-1.5 rounded-xl border text-xs font-mono font-medium cursor-pointer"
          style={{ backgroundColor: 'var(--surface-solid)', borderColor: 'var(--border)', color: 'var(--ink)' }}
        >
          Active APs: {apCount}
        </button>

        <label
          className="tap-target inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-mono cursor-pointer"
          style={{
            backgroundColor: showUncertainty ? 'var(--secondary-soft)' : 'var(--surface-solid)',
            borderColor: showUncertainty ? 'var(--secondary)' : 'var(--border)',
            color: 'var(--ink)',
          }}
        >
          <input
            type="checkbox"
            checked={showUncertainty}
            onChange={(e) => setShowUncertainty(e.target.checked)}
          />
          <span>Phase 2 High-Uncertainty Zone (≥2 walls → Sionna RT fallback)</span>
        </label>
      </div>

      {/* Interactive Floorplan Canvas */}
      <div className="rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
        <div
          className="px-3.5 py-2 text-xs font-mono flex flex-wrap items-center justify-between gap-2 border-b"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
        >
          <span>20 m × 12 m Floorplan · Click or drag AP nodes directly</span>
          <span>{bandCfg.note}</span>
        </div>

        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Interactive indoor Wi-Fi RSSI coverage heatmap at ${band} GHz with ${stats.strongPct.toFixed(0)}% area above -67 dBm`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="w-full block cursor-grab active:cursor-grabbing"
          style={{ touchAction: 'none' }}
        />

        <div
          className="px-3.5 py-2 text-[0.72rem] font-mono flex flex-wrap items-center gap-x-4 gap-y-1 border-t"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)', color: 'var(--ink-subtle)' }}
        >
          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: '#1f8a5b' }} /> &gt; −67 dBm</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: '#2b869e' }} /> −75 to −67</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: '#e0a93e' }} /> −85 to −75</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: '#c74949' }} /> ≤ −85 dBm</span>
          <span className="ml-auto">Thick = Concrete · Thin = Drywall · Dashed = Glass</span>
        </div>
      </div>

      {/* Live Telemetry */}
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3" aria-live="polite">
        {[
          { label: 'Area > −67 dBm', value: `${stats.strongPct.toFixed(1)}%` },
          { label: 'Weak ≤ −85 dBm', value: `${stats.weakPct.toFixed(1)}%` },
          { label: 'Median RSSI', value: `${stats.medianRssi.toFixed(1)} dBm` },
          { label: 'Grid Compute (6k cells)', value: `${stats.ms.toFixed(1)} ms` },
        ].map((m) => (
          <div
            key={m.label}
            className="rounded-xl px-3.5 py-2.5 border"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}
          >
            <dt className="text-[0.68rem] font-mono uppercase tracking-wider" style={{ color: 'var(--ink-subtle)' }}>
              {m.label}
            </dt>
            <dd className="text-base sm:text-lg font-bold font-mono mt-0.5" style={{ color: 'var(--ink)' }}>
              {m.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
