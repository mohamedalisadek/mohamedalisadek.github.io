import React, { useEffect, useMemo, useRef, useState } from 'react';

type BandKey = '2.4' | '5' | '6';
type RenderMode = 'smooth' | 'bands';

interface Wall {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  material: 'concrete' | 'drywall' | 'glass';
  interior?: boolean;
  softStart?: boolean;
  softEnd?: boolean;
}

interface ApNode {
  id: number;
  label: string;
  x: number; // meters (0..20)
  y: number; // meters (0..12)
}

const FLOOR_W = 20;
const FLOOR_H = 12;

// 0.05 m (5 cm) high-density simulation grid = 96,000 simulated points
const GRID_COLS = 400;
const GRID_ROWS = 240;
const DOOR_PENUMBRA_M = 0.18;   // Fresnel diffraction half-width at open doorway edges (m)
const CORNER_PENUMBRA_M = 0.09; // Grazing anti-alias taper at wall T-junction corners (m)

// ITU-R P.1238 / COST 231 indoor multi-wall propagation constants
const INDOOR_PATH_LOSS_EXP = 2.55; // Indoor cluttered distance exponent (25.5 * log10(d))
const UE_CLUTTER_LOSS_DB = 5.5;    // Client antenna / polarization / furniture clutter margin

const BANDS: Record<
  BandKey,
  { label: string; freqMHz: number; eirpDbm: number; loss: [number, number, number]; note: string }
> = {
  '2.4': {
    label: '2.4 GHz (NTRA 20 dBm)',
    freqMHz: 2437,
    eirpDbm: 20,
    loss: [16.2, 3.1, 2.1], // [concrete, drywall, glass]
    note: 'Longest reach through concrete; 20 MHz channels 1/6/11',
  },
  '5': {
    label: '5 GHz U-NII-1 (NTRA 23 dBm)',
    freqMHz: 5250,
    eirpDbm: 23,
    loss: [26.0, 4.8, 3.4],
    note: '~26 dB loss per 20 cm concrete slab (ITU-R P.2040-4)',
  },
  '6': {
    label: '6 GHz U-NII-5 (NTRA 24 dBm)',
    freqMHz: 6175,
    eirpDbm: 24,
    loss: [29.5, 5.5, 4.1],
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
  { x1: 0, y1: 4.6, x2: 2.6, y2: 4.6, material: 'concrete', interior: true, softStart: false, softEnd: true },
  { x1: 3.8, y1: 4.6, x2: 9.2, y2: 4.6, material: 'concrete', interior: true, softStart: true, softEnd: true },
  { x1: 10.5, y1: 4.6, x2: 15.8, y2: 4.6, material: 'drywall', interior: true, softStart: true, softEnd: true },
  { x1: 17.0, y1: 4.6, x2: 20, y2: 4.6, material: 'drywall', interior: true, softStart: true, softEnd: false },
  // Central corridor bottom wall (y = 7.4) with doorway gaps
  { x1: 0, y1: 7.4, x2: 4.8, y2: 7.4, material: 'drywall', interior: true, softStart: false, softEnd: true },
  { x1: 6.0, y1: 7.4, x2: 12.2, y2: 7.4, material: 'concrete', interior: true, softStart: true, softEnd: true },
  { x1: 13.5, y1: 7.4, x2: 20, y2: 7.4, material: 'concrete', interior: true, softStart: true, softEnd: false },
  // Top room dividers (concrete structural core + drywall)
  { x1: 6.6, y1: 0, x2: 6.6, y2: 4.6, material: 'concrete', interior: true, softStart: false, softEnd: false },
  { x1: 13.4, y1: 0, x2: 13.4, y2: 4.6, material: 'drywall', interior: true, softStart: false, softEnd: false },
  // Glass partition in reception/lab
  { x1: 6.6, y1: 4.6, x2: 6.6, y2: 7.4, material: 'glass', interior: true, softStart: false, softEnd: false },
  // Bottom room dividers
  { x1: 8.5, y1: 7.4, x2: 8.5, y2: 12, material: 'drywall', interior: true, softStart: false, softEnd: false },
  { x1: 14.5, y1: 7.4, x2: 14.5, y2: 12, material: 'concrete', interior: true, softStart: false, softEnd: false },
];

interface PackedWall {
  horiz: boolean;
  coord: number;
  minS: number;
  maxS: number;
  matIdx: 0 | 1 | 2;
  padLo: number;
  padHi: number;
}

const INTERIOR_WALLS: PackedWall[] = WALLS.filter((w) => w.interior).map((w) => {
  const horiz = Math.abs(w.y1 - w.y2) < 1e-6;
  const minS = horiz ? Math.min(w.x1, w.x2) : Math.min(w.y1, w.y2);
  const maxS = horiz ? Math.max(w.x1, w.x2) : Math.max(w.y1, w.y2);
  const touchesOuterLo = minS <= 0.01;
  const touchesOuterHi = maxS >= (horiz ? FLOOR_W : FLOOR_H) - 0.01;
  return {
    horiz,
    coord: horiz ? w.y1 : w.x1,
    minS,
    maxS,
    matIdx: w.material === 'concrete' ? 0 : w.material === 'drywall' ? 1 : 2,
    padLo: w.softStart ? DOOR_PENUMBRA_M : touchesOuterLo ? 0 : CORNER_PENUMBRA_M,
    padHi: w.softEnd ? DOOR_PENUMBRA_M : touchesOuterHi ? 0 : CORNER_PENUMBRA_M,
  };
});

const ROOM_LABELS = [
  { text: 'Lab A (Concrete)', x: 3.3, y: 2.2 },
  { text: 'Clinic Room', x: 10.0, y: 2.2 },
  { text: 'Office Suite', x: 16.7, y: 2.2 },
  { text: 'Corridor', x: 10.2, y: 6.0 },
  { text: 'Lecture Hall', x: 4.2, y: 9.7 },
  { text: 'Seminar', x: 11.5, y: 9.7 },
  { text: 'Shielded Core', x: 17.2, y: 9.7 },
];

// Precomputed 1024-entry perceptual smooth RGB LUT spanning -102 dBm .. -36 dBm
const LUT_MIN = -102;
const LUT_MAX = -36;
const LUT_SIZE = 1024;

const SMOOTH_STOPS: Array<{ dbm: number; rgb: [number, number, number] }> = [
  { dbm: -102, rgb: [98, 28, 52] },   // Deep dead-zone wine
  { dbm: -90, rgb: [184, 58, 66] },   // Weak crimson-coral
  { dbm: -83, rgb: [224, 114, 62] },  // Weak/Fair orange
  { dbm: -75, rgb: [232, 180, 72] },  // Fair amber-gold
  { dbm: -67, rgb: [52, 152, 148] },  // Good teal threshold
  { dbm: -57, rgb: [28, 158, 108] },  // Strong emerald
  { dbm: -46, rgb: [42, 198, 154] },  // Very strong mint
  { dbm: -36, rgb: [130, 238, 218] }, // Near-field peak
];

const SMOOTH_LUT = new Uint8Array(LUT_SIZE * 3);
const BANDS_LUT = new Uint8Array(LUT_SIZE * 3);

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

(() => {
  for (let i = 0; i < LUT_SIZE; i++) {
    const dbm = LUT_MIN + (i / (LUT_SIZE - 1)) * (LUT_MAX - LUT_MIN);

    let lo = SMOOTH_STOPS[0];
    let hi = SMOOTH_STOPS[SMOOTH_STOPS.length - 1];
    for (let s = 0; s < SMOOTH_STOPS.length - 1; s++) {
      if (dbm >= SMOOTH_STOPS[s].dbm && dbm <= SMOOTH_STOPS[s + 1].dbm) {
        lo = SMOOTH_STOPS[s];
        hi = SMOOTH_STOPS[s + 1];
        break;
      }
    }
    const f = hi.dbm === lo.dbm ? 0 : (dbm - lo.dbm) / (hi.dbm - lo.dbm);
    let r = lo.rgb[0] + (hi.rgb[0] - lo.rgb[0]) * f;
    let g = lo.rgb[1] + (hi.rgb[1] - lo.rgb[1]) * f;
    let b = lo.rgb[2] + (hi.rgb[2] - lo.rgb[2]) * f;

    // Delicate anti-aliased iso-dBm contour sheen at -67, -75, -85 dBm
    const dContour = Math.min(Math.abs(dbm + 67), Math.abs(dbm + 75), Math.abs(dbm + 85));
    if (dContour < 0.34) {
      const k = (1 - dContour / 0.34) * 0.25;
      r = r + (255 - r) * k;
      g = g + (255 - g) * k;
      b = b + (255 - b) * k;
    }

    SMOOTH_LUT[i * 3] = Math.round(r);
    SMOOTH_LUT[i * 3 + 1] = Math.round(g);
    SMOOTH_LUT[i * 3 + 2] = Math.round(b);

    // Anti-aliased 4-band MANAR threshold LUT (0.7 dB feather removes stair-stepping)
    const cWeak: [number, number, number] = [196, 70, 72];
    const cFair: [number, number, number] = [226, 172, 64];
    const cGood: [number, number, number] = [44, 138, 158];
    const cStrong: [number, number, number] = [30, 142, 94];

    const wFair = smoothstep(-85.35, -84.65, dbm);
    const wGood = smoothstep(-75.35, -74.65, dbm);
    const wStrong = smoothstep(-67.35, -66.65, dbm);

    let br = cWeak[0] + (cFair[0] - cWeak[0]) * wFair;
    let bg = cWeak[1] + (cFair[1] - cWeak[1]) * wFair;
    let bb = cWeak[2] + (cFair[2] - cWeak[2]) * wFair;

    br = br + (cGood[0] - br) * wGood;
    bg = bg + (cGood[1] - bg) * wGood;
    bb = bb + (cGood[2] - bb) * wGood;

    br = br + (cStrong[0] - br) * wStrong;
    bg = bg + (cStrong[1] - bg) * wStrong;
    bb = bb + (cStrong[2] - bb) * wStrong;

    BANDS_LUT[i * 3] = Math.round(br);
    BANDS_LUT[i * 3 + 1] = Math.round(bg);
    BANDS_LUT[i * 3 + 2] = Math.round(bb);
  }
})();

interface RaySegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
  bounced: boolean;
}

function traceRayHit(
  ox: number,
  oy: number,
  dx: number,
  dy: number
): { t: number; wall: Wall | null } {
  let bestT = Infinity;
  let hitWall: Wall | null = null;
  const EPS = 1e-4;

  for (let i = 0; i < WALLS.length; i++) {
    const w = WALLS[i];
    const isHoriz = Math.abs(w.y1 - w.y2) < 1e-6;
    if (isHoriz) {
      if (Math.abs(dy) < 1e-9) continue;
      const t = (w.y1 - oy) / dy;
      if (t <= EPS || t >= bestT) continue;
      const ix = ox + dx * t;
      const lo = Math.min(w.x1, w.x2);
      const hi = Math.max(w.x1, w.x2);
      if (ix >= lo - 1e-6 && ix <= hi + 1e-6) {
        bestT = t;
        hitWall = w;
      }
    } else {
      if (Math.abs(dx) < 1e-9) continue;
      const t = (w.x1 - ox) / dx;
      if (t <= EPS || t >= bestT) continue;
      const iy = oy + dy * t;
      const lo = Math.min(w.y1, w.y2);
      const hi = Math.max(w.y1, w.y2);
      if (iy >= lo - 1e-6 && iy <= hi + 1e-6) {
        bestT = t;
        hitWall = w;
      }
    }
  }

  return { t: bestT, wall: hitWall };
}

function traceApRays(ap: ApNode, numRays = 56): RaySegment[] {
  const segs: RaySegment[] = [];
  for (let i = 0; i < numRays; i++) {
    const angle = (i / numRays) * Math.PI * 2 + 0.028;
    let ox = ap.x;
    let oy = ap.y;
    let dx = Math.cos(angle);
    let dy = Math.sin(angle);
    let energy = 1.0;

    for (let bounce = 0; bounce < 2 && energy > 0.14; bounce++) {
      const hit = traceRayHit(ox, oy, dx, dy);
      if (!hit.wall || !Number.isFinite(hit.t)) break;
      const hx = ox + dx * hit.t;
      const hy = oy + dy * hit.t;

      segs.push({
        x1: ox,
        y1: oy,
        x2: hx,
        y2: hy,
        alpha: bounce === 0 ? 0.30 * energy : 0.19 * energy,
        bounced: bounce > 0,
      });

      const isOuter = !hit.wall.interior;
      const isHoriz = Math.abs(hit.wall.y1 - hit.wall.y2) < 1e-6;

      if (hit.wall.material === 'concrete') {
        if (isHoriz) dy = -dy;
        else dx = -dx;
        ox = hx;
        oy = hy;
        energy *= isOuter ? 0.34 : 0.52;
      } else {
        ox = hx + dx * 0.02;
        oy = hy + dy * 0.02;
        energy *= hit.wall.material === 'glass' ? 0.74 : 0.58;
      }
    }
  }
  return segs;
}

export default function ManarWifiVisualizer() {
  const [band, setBand] = useState<BandKey>('5');
  const [apCount, setApCount] = useState<1 | 2>(2);
  const [renderMode, setRenderMode] = useState<RenderMode>('smooth');
  const [showRays, setShowRays] = useState(false);
  const [showUncertainty, setShowUncertainty] = useState(false);
  const [aps, setAps] = useState<ApNode[]>([
    { id: 1, label: 'AP-1', x: 4.6, y: 6.0 },
    { id: 2, label: 'AP-2', x: 15.2, y: 6.0 },
  ]);
  const [stats, setStats] = useState({ strongPct: 0, weakPct: 0, medianRssi: -64, ms: 0 });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<{
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
    img: ImageData;
    uncCanvas: HTMLCanvasElement;
    uncCtx: CanvasRenderingContext2D;
    uncImg: ImageData;
  } | null>(null);
  const dragApIdRef = useRef<number | null>(null);
  const pendingDragRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const rafDragRef = useRef<number>(0);

  const activeAps = useMemo(() => (apCount === 1 ? aps.slice(0, 1) : aps), [aps, apCount]);
  const bandCfg = BANDS[band];

  const cancelPendingDrag = () => {
    dragApIdRef.current = null;
    pendingDragRef.current = null;
    if (rafDragRef.current) {
      cancelAnimationFrame(rafDragRef.current);
      rafDragRef.current = 0;
    }
  };

  useEffect(() => {
    return () => cancelPendingDrag();
  }, []);

  useEffect(() => {
    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const t0 = performance.now();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 640;
      const cssH = canvas.clientHeight || Math.round(cssW * (FLOOR_H / FLOOR_W));
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Reuse offscreen buffers to eliminate per-drag allocations
      if (!offscreenRef.current) {
        const off = document.createElement('canvas');
        off.width = GRID_COLS;
        off.height = GRID_ROWS;
        const offCtx = off.getContext('2d');
        const unc = document.createElement('canvas');
        unc.width = GRID_COLS;
        unc.height = GRID_ROWS;
        const uncCtx = unc.getContext('2d');
        if (!offCtx || !uncCtx) return;
        offscreenRef.current = {
          canvas: off,
          ctx: offCtx,
          img: offCtx.createImageData(GRID_COLS, GRID_ROWS),
          uncCanvas: unc,
          uncCtx,
          uncImg: uncCtx.createImageData(GRID_COLS, GRID_ROWS),
        };
      }

      const { canvas: off, ctx: offCtx, img, uncCanvas, uncCtx, uncImg } = offscreenRef.current;
      const data = img.data;
      const uncData = uncImg.data;
      const lut = renderMode === 'smooth' ? SMOOTH_LUT : BANDS_LUT;

      const freqTerm = 20 * Math.log10(bandCfg.freqMHz) - 27.55 + UE_CLUTTER_LOSS_DB;
      const distCoeff = 10 * INDOOR_PATH_LOSS_EXP;
      const eirp = bandCfg.eirpDbm;
      const losses = bandCfg.loss;

      const nAps = activeAps.length;
      const apX0 = activeAps[0].x;
      const apY0 = activeAps[0].y;
      const apX1 = nAps > 1 ? activeAps[1].x : 0;
      const apY1 = nAps > 1 ? activeAps[1].y : 0;

      const nWalls = INTERIOR_WALLS.length;
      const lutScale = (LUT_SIZE - 1) / (LUT_MAX - LUT_MIN);

      // O(N) 256-bin histogram for median RSSI without sorting 96k floats
      const hist = new Uint32Array(256);
      const histMin = -130;
      const histStep = 0.5;
      let strong = 0;
      let weak = 0;

      const invCols = FLOOR_W / GRID_COLS;
      const invRows = FLOOR_H / GRID_ROWS;

      for (let r = 0; r < GRID_ROWS; r++) {
        const py = (r + 0.5) * invRows;
        const rowOffset = r * GRID_COLS;

        for (let c = 0; c < GRID_COLS; c++) {
          const px = (c + 0.5) * invCols;

          let rx0 = -130;
          let rx1 = -130;
          let walls0 = 0;
          let walls1 = 0;

          for (let a = 0; a < nAps; a++) {
            const ax = a === 0 ? apX0 : apX1;
            const ay = a === 0 ? apY0 : apY1;
            const dx = px - ax;
            const dy = py - ay;
            const distSq = dx * dx + dy * dy + 3.24; // 1.8m ceiling-to-UE offset
            const dist3d = distSq > 1.0 ? Math.sqrt(distSq) : 1.0;

            let wallLoss = 0;
            let wallHits = 0;

            for (let wIdx = 0; wIdx < nWalls; wIdx++) {
              const w = INTERIOR_WALLS[wIdx];
              if (w.horiz) {
                const wy = w.coord;
                const dA = ay - wy;
                const dP = py - wy;
                if ((dA < 0 && dP > 0) || (dA > 0 && dP < 0)) {
                  const ix = ax + ((wy - ay) / dy) * dx;
                  const lo = w.minS;
                  const hi = w.maxS;
                  const padLo = w.padLo;
                  const padHi = w.padHi;
                  if (ix > lo - padLo && ix < hi + padHi) {
                    let frac = 1.0;
                    if (padLo > 0 && ix < lo + padLo) {
                      const t = (ix - (lo - padLo)) / (2 * padLo);
                      frac = t * t * (3 - 2 * t);
                    } else if (padHi > 0 && ix > hi - padHi) {
                      const t = (hi + padHi - ix) / (2 * padHi);
                      frac = t * t * (3 - 2 * t);
                    }
                    wallLoss += losses[w.matIdx] * frac;
                    if (frac > 0.5) wallHits++;
                  }
                }
              } else {
                const wx = w.coord;
                const dA = ax - wx;
                const dP = px - wx;
                if ((dA < 0 && dP > 0) || (dA > 0 && dP < 0)) {
                  const iy = ay + ((wx - ax) / dx) * dy;
                  const lo = w.minS;
                  const hi = w.maxS;
                  const padLo = w.padLo;
                  const padHi = w.padHi;
                  if (iy > lo - padLo && iy < hi + padHi) {
                    let frac = 1.0;
                    if (padLo > 0 && iy < lo + padLo) {
                      const t = (iy - (lo - padLo)) / (2 * padLo);
                      frac = t * t * (3 - 2 * t);
                    } else if (padHi > 0 && iy > hi - padHi) {
                      const t = (hi + padHi - iy) / (2 * padHi);
                      frac = t * t * (3 - 2 * t);
                    }
                    wallLoss += losses[w.matIdx] * frac;
                    if (frac > 0.5) wallHits++;
                  }
                }
              }
            }

            const rx = eirp - (distCoeff * Math.log10(dist3d) + freqTerm + wallLoss);
            if (a === 0) {
              rx0 = rx;
              walls0 = wallHits;
            } else {
              rx1 = rx;
              walls1 = wallHits;
            }
          }

          // Smooth handover blend across AP-1 / AP-2 boundary to avoid sharp seam artifacts
          let bestRssi = rx0;
          let bestWalls = walls0;
          if (nAps > 1) {
            const hi = rx0 >= rx1 ? rx0 : rx1;
            const diff = Math.abs(rx0 - rx1);
            bestRssi = diff < 8 ? hi + 1.15 * Math.log(1 + Math.exp(-diff / 1.15)) : hi;
            bestWalls = rx0 >= rx1 ? walls0 : walls1;
          }

          if (bestRssi >= -67) strong++;
          if (bestRssi <= -85) weak++;

          const bin = Math.max(0, Math.min(255, Math.floor((bestRssi - histMin) / histStep)));
          hist[bin]++;

          const lutIdx = Math.max(0, Math.min(LUT_SIZE - 1, Math.round((bestRssi - LUT_MIN) * lutScale))) * 3;
          const idx = (rowOffset + c) * 4;
          data[idx] = lut[lutIdx];
          data[idx + 1] = lut[lutIdx + 1];
          data[idx + 2] = lut[lutIdx + 2];
          data[idx + 3] = 244;

          if (showUncertainty) {
            if (bestWalls >= 2) {
              const stripe = ((c + r) % 9) < 2;
              uncData[idx] = stripe ? 165 : 102;
              uncData[idx + 1] = stripe ? 243 : 92;
              uncData[idx + 2] = 252;
              uncData[idx + 3] = stripe ? 132 : 42;
            } else {
              uncData[idx + 3] = 0;
            }
          }
        }
      }

      offCtx.putImageData(img, 0, 0);

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cssW, cssH);

      // Silky-smooth high-quality upsampling of the 400x240 (96k-point) radio map
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(off, 0, 0, cssW, cssH);

      if (showUncertainty) {
        uncCtx.putImageData(uncImg, 0, 0);
        ctx.drawImage(uncCanvas, 0, 0, cssW, cssH);
      }

      const sx = cssW / FLOOR_W;
      const sy = cssH / FLOOR_H;

      // Smooth high-DPI vector direct + 1-bounce specular propagation rays
      if (showRays) {
        ctx.save();
        ctx.lineCap = 'round';
        for (const ap of activeAps) {
          const segs = traceApRays(ap, 56);
          for (let i = 0; i < segs.length; i++) {
            const s = segs[i];
            const grad = ctx.createLinearGradient(s.x1 * sx, s.y1 * sy, s.x2 * sx, s.y2 * sy);
            grad.addColorStop(
              0,
              s.bounced ? `rgba(186, 244, 255, ${s.alpha.toFixed(3)})` : `rgba(255, 255, 255, ${s.alpha.toFixed(3)})`
            );
            grad.addColorStop(1, `rgba(186, 244, 255, ${(s.alpha * 0.22).toFixed(3)})`);
            ctx.strokeStyle = grad;
            ctx.lineWidth = s.bounced ? 0.95 : 1.15;
            ctx.beginPath();
            ctx.moveTo(s.x1 * sx, s.y1 * sy);
            ctx.lineTo(s.x2 * sx, s.y2 * sy);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Draw crisp architectural walls
      ctx.lineCap = 'round';
      for (const w of WALLS) {
        ctx.beginPath();
        ctx.moveTo(w.x1 * sx, w.y1 * sy);
        ctx.lineTo(w.x2 * sx, w.y2 * sy);
        if (w.material === 'concrete') {
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 4.2;
          ctx.setLineDash([]);
        } else if (w.material === 'drywall') {
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 2.3;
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
        ctx.fillStyle = 'rgba(15, 23, 42, 0.74)';
        const tw = ctx.measureText(rl.text).width + 11;
        ctx.beginPath();
        ctx.roundRect(lx - tw / 2, ly - 9, tw, 17, 6);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(rl.text, lx, ly + 3);
      }

      // Draw draggable AP handles with subtle glow halo
      for (const ap of activeAps) {
        const ax = ap.x * sx;
        const ay = ap.y * sy;

        const halo = ctx.createRadialGradient(ax, ay, 8, ax, ay, 24);
        halo.addColorStop(0, 'rgba(255, 255, 255, 0.48)');
        halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(ax, ay, 24, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.beginPath();
        ctx.arc(ax, ay, 13.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#12141c';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.fillStyle = '#12141c';
        ctx.font = '700 9.5px ui-monospace, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(ap.label, ax, ay + 3.5);
      }

      ctx.restore();

      const total = GRID_COLS * GRID_ROWS;
      const half = total >> 1;
      let acc = 0;
      let medianRssi = -64;
      for (let b = 0; b < 256; b++) {
        acc += hist[b];
        if (acc >= half) {
          medianRssi = histMin + (b + 0.5) * histStep;
          break;
        }
      }

      const elapsed = performance.now() - t0;
      setStats({
        strongPct: (strong / total) * 100,
        weakPct: (weak / total) * 100,
        medianRssi,
        ms: elapsed,
      });
    };

    draw();
    const ro = new ResizeObserver(() => requestAnimationFrame(draw));
    if (canvasRef.current) ro.observe(canvasRef.current);
    return () => ro.disconnect();
  }, [activeAps, bandCfg, renderMode, showRays, showUncertainty]);

  const toFloorCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 10, y: 6 };
    const rect = canvas.getBoundingClientRect();
    const x = Math.min(FLOOR_W - 0.5, Math.max(0.5, ((clientX - rect.left) / rect.width) * FLOOR_W));
    const y = Math.min(FLOOR_H - 0.5, Math.max(0.5, ((clientY - rect.top) / rect.height) * FLOOR_H));
    return { x, y };
  };

  const commitDragPosition = (id: number, x: number, y: number) => {
    pendingDragRef.current = { id, x, y };
    if (rafDragRef.current) return;
    rafDragRef.current = requestAnimationFrame(() => {
      rafDragRef.current = 0;
      const next = pendingDragRef.current;
      if (!next) return;
      pendingDragRef.current = null;
      setAps((prev) => prev.map((a) => (a.id === next.id ? { ...a, x: next.x, y: next.y } : a)));
    });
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
    commitDragPosition(nearestId, pt.x, pt.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragApIdRef.current === null) return;
    const pt = toFloorCoords(e.clientX, e.clientY);
    commitDragPosition(dragApIdRef.current, pt.x, pt.y);
  };

  const handlePointerUp = () => {
    cancelPendingDrag();
  };

  const applyPreset = (nextAps: ApNode[]) => {
    cancelPendingDrag();
    setApCount(2);
    setAps(nextAps);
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
            AI + Wireless · MANAR Lite (96k-Point COST 231 + Fresnel Edge + Specular Rays)
          </span>
          <h2 id="vis-manar-title" className="text-xl sm:text-2xl font-bold">
            Interactive Indoor Wi-Fi Coverage Playground
          </h2>
          <p className="text-sm max-w-2xl" style={{ color: 'var(--ink-muted)' }}>
            Drag <strong>AP-1</strong> and <strong>AP-2</strong> across concrete, drywall, and glass rooms to test
            live 5 cm-resolution propagation, doorway diffraction smoothing, and 1-bounce specular rays under Egypt
            NTRA v1.3 caps — from my{' '}
            <a href="/projects/wifi-planner" className="underline underline-offset-4" style={{ color: 'var(--secondary)' }}>
              MANAR graduation project
            </a>
            .
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              applyPreset([
                { id: 1, label: 'AP-1', x: 4.8, y: 6.0 },
                { id: 2, label: 'AP-2', x: 15.6, y: 5.8 },
              ])
            }
            className="tap-target px-3.5 py-1.5 rounded-full border text-xs font-mono font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--surface-solid)', borderColor: 'var(--border)', color: 'var(--ink)' }}
          >
            Corridor Preset
          </button>
          <button
            type="button"
            onClick={() =>
              applyPreset([
                { id: 1, label: 'AP-1', x: 1.8, y: 1.8 },
                { id: 2, label: 'AP-2', x: 2.5, y: 10.2 },
              ])
            }
            className="tap-target px-3.5 py-1.5 rounded-full border text-xs font-mono font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--private-bg)', borderColor: 'var(--private-border)', color: 'var(--private-ink)' }}
          >
            Poor Corner Preset
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex flex-wrap gap-1.5" role="group" aria-label="Select frequency band">
          {(Object.keys(BANDS) as BandKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setBand(key)}
              aria-pressed={band === key}
              className="tap-target px-3.5 py-1.5 rounded-full border text-xs font-mono font-medium cursor-pointer"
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
          className="tap-target px-3.5 py-1.5 rounded-full border text-xs font-mono font-medium cursor-pointer"
          style={{ backgroundColor: 'var(--surface-solid)', borderColor: 'var(--border)', color: 'var(--ink)' }}
        >
          Active APs: {apCount}
        </button>

        <div
          className="inline-flex rounded-full p-0.5 border text-xs font-mono"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)' }}
          role="group"
          aria-label="Heatmap shading mode"
        >
          <button
            type="button"
            onClick={() => setRenderMode('smooth')}
            aria-pressed={renderMode === 'smooth'}
            className="px-3 py-1 rounded-full cursor-pointer transition-colors"
            style={{
              backgroundColor: renderMode === 'smooth' ? 'var(--accent)' : 'transparent',
              color: renderMode === 'smooth' ? 'var(--accent-contrast)' : 'var(--ink-muted)',
            }}
          >
            Smooth Field
          </button>
          <button
            type="button"
            onClick={() => setRenderMode('bands')}
            aria-pressed={renderMode === 'bands'}
            className="px-3 py-1 rounded-full cursor-pointer transition-colors"
            style={{
              backgroundColor: renderMode === 'bands' ? 'var(--accent)' : 'transparent',
              color: renderMode === 'bands' ? 'var(--accent-contrast)' : 'var(--ink-muted)',
            }}
          >
            4-Band Zones
          </button>
        </div>

        <label
          className="tap-target inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-mono cursor-pointer"
          style={{
            backgroundColor: showRays ? 'var(--secondary-soft)' : 'var(--surface-solid)',
            borderColor: showRays ? 'var(--secondary)' : 'var(--border)',
            color: 'var(--ink)',
          }}
        >
          <input
            type="checkbox"
            checked={showRays}
            onChange={(e) => setShowRays(e.target.checked)}
          />
          <span>Specular Rays</span>
        </label>

        <label
          className="tap-target inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-mono cursor-pointer"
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
          <span>Phase 2 Uncertainty (≥2 walls)</span>
        </label>
      </div>

      {/* Interactive Floorplan Canvas */}
      <div className="rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
        <div
          className="px-3.5 py-2 text-xs font-mono flex flex-wrap items-center justify-between gap-2 border-b"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
        >
          <span>20 m × 12 m · 0.05 m grid (96,000 pts) · Click or drag AP nodes</span>
          <span>{bandCfg.note}</span>
        </div>

        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`High-resolution smooth indoor Wi-Fi RSSI coverage heatmap at ${band} GHz with ${stats.strongPct.toFixed(0)}% area above -67 dBm`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full block cursor-grab active:cursor-grabbing"
          style={{ aspectRatio: '20 / 12', touchAction: 'none' }}
        />

        <div
          className="px-3.5 py-2 text-[0.72rem] font-mono flex flex-wrap items-center gap-x-4 gap-y-1 border-t"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)', color: 'var(--ink-subtle)' }}
        >
          {renderMode === 'smooth' ? (
            <span className="inline-flex items-center gap-2">
              <span>−100 dBm</span>
              <span
                className="inline-block w-28 h-2.5 rounded-full border"
                style={{
                  borderColor: 'var(--border)',
                  background:
                    'linear-gradient(90deg, #621c34 0%, #b83a42 22%, #e8b448 48%, #349894 68%, #1c9e6c 84%, #82eeda 100%)',
                }}
              />
              <span>−36 dBm</span>
              <span className="opacity-75">· Iso-contours at −67 / −75 / −85</span>
            </span>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: '#1e8e5e' }} /> &gt; −67 dBm</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: '#2c8a9e' }} /> −75 to −67</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: '#e2ac40' }} /> −85 to −75</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: '#c44648' }} /> ≤ −85 dBm</span>
            </>
          )}
          <span className="ml-auto">Thick = Concrete · Thin = Drywall · Dashed = Glass</span>
        </div>
      </div>

      {/* Live Telemetry */}
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3" aria-live="polite">
        {[
          { label: 'Area > −67 dBm', value: `${stats.strongPct.toFixed(1)}%` },
          { label: 'Weak ≤ −85 dBm', value: `${stats.weakPct.toFixed(1)}%` },
          { label: 'Median RSSI', value: `${stats.medianRssi.toFixed(1)} dBm` },
          { label: 'Grid Compute (96k pts)', value: `${stats.ms.toFixed(1)} ms` },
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
